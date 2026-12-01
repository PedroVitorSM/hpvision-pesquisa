"""
Estende a base para os 5.571 municípios e as 27 UFs do Brasil.

    python etl/expandir_nacional.py

## O que este script traz, e o que ele deliberadamente NÃO traz

Traz o que o IBGE serve **sem download pesado**: a lista completa de municípios,
a UF de cada um, as regiões, e a **população-alvo por idade simples** do Censo
2022. São ~370 chamadas ao SIDRA, não gigabytes.

NÃO traz dose. Dose vem do microdado do PNI, e a partir de 13/09/2026 ela
existe: o extrato NACIONAL de 2025 está no disco (`data/bruto/pni/hpv_br_2025_*`,
12 meses, 3,8 milhões de linhas) e `etl/estender_serie.py` o ingere.

> A versão anterior deste texto dizia que isso custaria "cerca de 195 GB". Era
> verdade quando foi escrita — todos os extratos no disco tinham sido filtrados
> para SP na ingestão — e deixou de ser quando o nacional de 2025 foi baixado.
> Para 2025 o custo de rede é zero.

Onde ainda não há extrato nacional (2023, 2024, 2026), município fora de SP
continua com **denominador sem numerador**, e é isso que `tem_doses` declara.

## Por que isso não é "encher a base de linha vazia"

Porque não é vazio: é uma medida real e a ausência da outra, declarada.

"Serra Talhada tem 3.412 adolescentes de 9 a 14 anos; doses não levantadas para
este território" é informação útil — diz o tamanho do problema potencial e diz
exatamente o que falta para fechá-lo. O que seria inútil é a mesma linha com
zero no lugar do que não se sabe, ou com o município simplesmente ausente da
lista como se não existisse.

A coluna `tem_doses` marca quem tinha numerador no dia da nacionalização, e é
lida por `fontes/snapshot.py` para reconstruir a série 2014–2022 — que é, e
segue sendo, de São Paulo.

> Ela NÃO é o que o produto consulta para saber até onde o numerador chega.
> Seria um retrato fixo de um fato que mudou de forma: desde 14/09/2026 o
> alcance varia por ANO — 2025 é nacional, 2023, 2024 e 2026 são de São Paulo.
> Um booleano por município não sabe dizer isso, e responderia "sim" para
> Salvador em 2024, onde não há dose ingerida.
>
> Quem responde é `api/src/dados.ts:alcanceDoNumerador`, contando na hora, por
> ano. Derivar em vez de declarar é o que impede a base de afirmar hoje o que
> era verdade ontem.
"""

from __future__ import annotations

import argparse
import json
import sqlite3
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from etl.fontes import ibge  # noqa: E402

BASE = Path("data/processed/hpvision.sqlite")
CACHE = Path("data/bruto/censo_2022_nacional.json")
CACHE_POP_TOTAL = Path("data/bruto/pop_total_2022.json")

URL_MUNICIPIOS_BR = "https://servicodados.ibge.gov.br/api/v1/localidades/municipios"
URL_UFS = "https://servicodados.ibge.gov.br/api/v1/localidades/estados"
# SIDRA 4714, variavel 93: populacao residente do Censo 2022, o municipio
# inteiro. Nao e o mesmo agregado do 9514 usado abaixo, que e por idade.
URL_POP_TOTAL = "https://apisidra.ibge.gov.br/values/t/4714/n6/all/v/93/p/2022"

IDADES = range(ibge.IDADE_CENSO_MINIMA, ibge.IDADE_CENSO_MAXIMA + 1)


def _buscar(url: str):
    pedido = urllib.request.Request(url, headers={"User-Agent": "hpvision-etl/1.0"})
    with urllib.request.urlopen(pedido, timeout=120) as r:
        return json.loads(ibge._ler(r))


def municipios_do_brasil() -> list[dict]:
    """Os 5.571, com UF e regiões, numa chamada só."""
    brutos = _buscar(URL_MUNICIPIOS_BR)
    saida = []
    for m in brutos:
        imediata = m.get("regiao-imediata") or {}
        intermediaria = imediata.get("regiao-intermediaria") or {}
        # A UF vem por dois caminhos conforme o município; o da região imediata
        # é o novo, o da microrregião é o legado. Um dos dois sempre existe.
        uf = (
            (intermediaria.get("UF") or {}).get("sigla")
            or ((m.get("microrregiao") or {}).get("mesorregiao") or {}).get("UF", {}).get("sigla")
        )
        saida.append(
            {
                "cod_ibge": int(m["id"]),
                "nome": m["nome"],
                "uf": uf,
                "regiao_imediata": imediata.get("nome"),
                "regiao_intermediaria": intermediaria.get("nome"),
            }
        )
    return saida


CORTES_DE_PORTE: tuple[tuple[int, str], ...] = (
    (5_000, "MUITO_PEQUENO"),
    (20_000, "PEQUENO"),
    (100_000, "MEDIO"),
    (500_000, "GRANDE"),
)


def porte_de(pop_total: int) -> str:
    """A faixa de tamanho do municipio.

    A regra nao estava em lugar nenhum. `porte` chegou pronto no snapshot e a
    pipeline que o produziu nao esta no repositorio — o mesmo buraco que o
    README do ETL descreve. Foi recuperada por engenharia reversa dos 645 de
    Sao Paulo, onde os cortes aparecem limpos: entre o maior PEQUENO (19.977) e
    o menor MEDIO (20.061) nao existe municipio, e o mesmo vale nos outros tres
    limites.

    Conferida antes de ser usada: classifica os 645 exatamente como o snapshot,
    com zero divergencia. Se um dia divergir, e a regra que esta errada.
    """
    for limite, nome in CORTES_DE_PORTE:
        if pop_total < limite:
            return nome
    return "MUITO_GRANDE"


def populacao_total() -> dict[int, int]:
    """Populacao residente de 2022 por municipio, sem recorte de idade.

    Agregado diferente do `censo_nacional` de proposito. Aquele e por idade
    simples e nao publica o total; `pop_total` no banco e a populacao inteira do
    municipio — a capital paulista aparece com 11.451.999. Somar as idades de 5
    a 19 daria outro numero, e um que nenhuma coluna do banco quer.

    Conferido antes de ser adotado: reproduz os 645 valores de `pop_total` que o
    snapshot ja tinha, com zero divergencia. E a mesma fonte da pipeline
    original.
    """
    if CACHE_POP_TOTAL.exists():
        return {int(k): v for k, v in json.loads(CACHE_POP_TOTAL.read_text("utf-8")).items()}

    # A primeira linha do SIDRA e o cabecalho descritivo, nao um municipio.
    bruto = _buscar(URL_POP_TOTAL)[1:]
    # Municipio sem valor publicado vira ausencia, nao zero: o Censo 2022 nao
    # cobre quem foi instalado depois dele.
    total = {int(r["D1C"]): int(r["V"]) for r in bruto if str(r.get("V", "")).isdigit()}

    CACHE_POP_TOTAL.parent.mkdir(parents=True, exist_ok=True)
    CACHE_POP_TOTAL.write_text(json.dumps({str(k): v for k, v in total.items()}), encoding="utf-8")
    return total


def _baixar_lotes(codigos: list[int], sexo: str) -> tuple[dict, list[int]]:
    """Baixa o Censo por lotes e devolve o que veio E os códigos que não vieram."""
    resultado: dict = {}
    for inicio in range(0, len(codigos), ibge.MUNICIPIOS_POR_LOTE):
        lote = codigos[inicio : inicio + ibge.MUNICIPIOS_POR_LOTE]
        for tentativa in range(1, 4):
            try:
                resultado.update(ibge.baixar_populacao_censo(lote, 2022, IDADES, sexo))
                break
            except Exception as erro:  # noqa: BLE001 — rede; tenta de novo
                print(f"    lote {inicio}-{inicio + len(lote)} ({sexo}) tentativa {tentativa}: {erro}", flush=True)
    vieram = {c for (c, _a, s, _i) in resultado if s == sexo}
    return resultado, [c for c in codigos if c not in vieram]


def censo_nacional(codigos: list[int], ao_progredir=None) -> dict:
    """Censo 2022 por município, sexo e idade simples — com cache em disco.

    O cache existe porque o Censo 2022 não muda e são centenas de chamadas.
    Refazer a cada execução seria castigar o servidor público por nada.

    ## O cache não pode congelar uma falha

    Até 18/09/2026 um lote que falhava era engolido, e o cache era gravado com o
    buraco. As execuções seguintes liam o cache e nunca tentavam de novo: três
    lotes da consulta FEMININA falharam em 14/09, e 90 municípios (30 do RN, 30
    de MG, 30 do PR) ficaram sem população feminina de 2022 a 2026 — sem erro na
    tela. O mapa somava só a lacuna dos meninos nesses municípios.

    Agora o cache é COMPLETADO: o que falta por (município, sexo) é pedido de
    novo a cada execução, e o que continua faltando é dito em voz alta. Faltar
    ainda é possível — Boa Esperança do Norte (MT) não existia no Censo 2022 —,
    mas nunca mais em silêncio.
    """
    resultado: dict = {}
    if CACHE.exists():
        cru = json.loads(CACHE.read_text(encoding="utf-8"))
        resultado = {tuple(json.loads(k)): v for k, v in cru.items()}

    alterou = False
    for sexo in ("F", "M"):
        tem = {c for (c, _a, s, _i) in resultado if s == sexo}
        faltam = [c for c in codigos if c not in tem]
        if not faltam:
            continue
        print(f"  censo 2022: {len(faltam)} municípios sem dado de sexo {sexo}; pedindo de novo", flush=True)
        novo, ainda = _baixar_lotes(faltam, sexo)
        if novo:
            resultado.update(novo)
            alterou = True
        if ainda:
            print(f"  censo 2022: continuam sem dado ({sexo}): {ainda}", flush=True)
        if ao_progredir:
            ao_progredir(len(faltam) - len(ainda), len(faltam))

    if alterou or not CACHE.exists():
        CACHE.parent.mkdir(parents=True, exist_ok=True)
        CACHE.write_text(
            json.dumps({json.dumps(list(k)): v for k, v in resultado.items()}), encoding="utf-8"
        )
    return resultado


def main() -> int:
    p = argparse.ArgumentParser(description="Estende a base para o Brasil inteiro.")
    p.add_argument(
        "--so-municipios",
        action="store_true",
        help="pula só a população por idade; a lista, o total e o porte continuam",
    )
    args = p.parse_args()

    if not BASE.exists():
        print(f"base não encontrada: {BASE}")
        return 2

    conexao = sqlite3.connect(BASE)
    conexao.row_factory = sqlite3.Row

    # A coluna que separa "sem dado" de "sem medida". Toda agregação a respeita.
    colunas = {l["name"] for l in conexao.execute("PRAGMA table_info(municipio)")}
    if "tem_doses" not in colunas:
        conexao.execute("ALTER TABLE municipio ADD COLUMN tem_doses INTEGER NOT NULL DEFAULT 0")
        conexao.execute(
            "UPDATE municipio SET tem_doses = 1 WHERE cod_ibge IN "
            "(SELECT DISTINCT cod_ibge FROM doses_municipio_ano)"
        )
        conexao.commit()
        print("coluna tem_doses criada e marcada para quem já tinha dose")

    print("baixando a lista nacional do IBGE…", flush=True)
    municipios = municipios_do_brasil()
    ufs = sorted({m["uf"] for m in municipios if m["uf"]})
    print(f"  {len(municipios)} municípios em {len(ufs)} UFs")

    ja_existem = {l[0] for l in conexao.execute("SELECT cod_ibge FROM municipio")}
    novos = [m for m in municipios if m["cod_ibge"] not in ja_existem]
    print(f"  {len(novos)} novos; {len(ja_existem)} já estavam na base")

    conexao.executemany(
        "INSERT INTO municipio (cod_ibge, nome, uf, pop_total, porte, regiao_imediata,"
        " regiao_intermediaria, geometria, tem_doses)"
        " VALUES (:cod_ibge, :nome, :uf, NULL, NULL, :regiao_imediata,"
        " :regiao_intermediaria, NULL, 0)",
        novos,
    )
    conexao.commit()

    # ── população total e porte ───────────────────────────────────────────────
    print("\nbaixando a população residente de 2022 (SIDRA 4714)…", flush=True)
    totais = populacao_total()
    classificados = [
        (totais[cod], porte_de(totais[cod]), cod)
        for (cod,) in conexao.execute(
            "SELECT cod_ibge FROM municipio WHERE pop_total IS NULL OR porte IS NULL"
        )
        if cod in totais
    ]
    conexao.executemany(
        "UPDATE municipio SET pop_total = ?, porte = ? WHERE cod_ibge = ?", classificados
    )
    conexao.commit()
    print(f"  {len(classificados):,} municípios com população e porte preenchidos")

    orfaos = conexao.execute(
        "SELECT cod_ibge, nome, uf FROM municipio WHERE pop_total IS NULL"
    ).fetchall()
    for o in orfaos:
        # Instalado depois do Censo 2022. Existe, e nao tem medida — que e uma
        # informacao, e por isso a linha fica.
        print(f"  sem população no Censo 2022: {o['nome']} ({o['uf']}, {o['cod_ibge']})")

    if args.so_municipios:
        print("\nCenso por idade pulado (--so-municipios). Denominador fica ausente.")
        conexao.close()
        return 0

    print("\nbaixando o Censo 2022 por idade simples (SIDRA)…", flush=True)
    codigos = sorted(m["cod_ibge"] for m in municipios)
    bruto = censo_nacional(
        codigos,
        ao_progredir=lambda feito, total: print(f"  {feito}/{total} municípios", flush=True),
    )
    print(f"  {len(bruto):,} valores de população")

    # A população dos anos 2023+ sai do mesmo envelhecimento de coorte que já
    # roda para São Paulo. O método está em `fontes/ibge.py` e é o mesmo — não
    # existe um para SP e outro para o resto.
    projetada = ibge.envelhecer_coortes(bruto, 2022, range(2023, 2027), range(9, 20))

    linhas = [
        (c, a, s, i, q, "CENSO_2022" if a == 2022 else "ESTIMATIVA_COORTE_CENSO2022")
        for (c, a, s, i), q in {**bruto, **projetada}.items()
        # Idades 5 a 8 vêm do Censo só para alimentar o envelhecimento; elas não
        # são público-alvo e não entram na tabela.
        if 9 <= i <= 19
    ]
    # O predicado e "nao tem populacao", e nao "acabou de ser inserido".
    #
    # A primeira versao filtrava por `novos`, e foi assim que esta base ficou
    # meio pronta: a lista dos 5.571 entrou, a execucao parou antes do Censo, e na
    # segunda tentativa `novos` veio vazio — porque os municipios ja estavam la.
    # O script relatava sucesso tendo escrito zero linha, sobre 4.926 municipios
    # sem denominador nenhum.
    #
    # Perguntar pelo que falta, em vez de pelo que acabou de chegar, torna a
    # execucao idempotente: rodar de novo converge para a base completa em vez de
    # depender de nunca ter sido interrompido.
    #
    # Tambem e o predicado que protege Sao Paulo. O denominador de 2014 a 2022 la
    # e `ESTIMATIVA_INTERPOLADA_CENSO2010_2022`, da pipeline original, e o README
    # do ETL e explicito: refaze-lo mudaria numeros historicos ja publicados.
    # Quem ja tem populacao nao e tocado.
    # O predicado é a CHAVE da linha, e não o município.
    #
    # Filtrar por "município sem população nenhuma" deixava passar o buraco que
    # custou caro: 90 municípios tinham a população masculina e não a feminina,
    # e por isso nunca eram completados. `INSERT OR IGNORE` sobre a chave
    # primária (município, ano, sexo, idade) só escreve o que falta — e nunca
    # toca linha existente, que é o que protege o denominador histórico de São
    # Paulo (ver o comentário acima).
    antes = conexao.execute("SELECT COUNT(*) FROM populacao").fetchone()[0]
    conexao.executemany(
        "INSERT OR IGNORE INTO populacao (cod_ibge, ano, sexo, idade, quantidade, fonte)"
        " VALUES (?,?,?,?,?,?)",
        linhas,
    )
    conexao.commit()
    depois = conexao.execute("SELECT COUNT(*) FROM populacao").fetchone()[0]
    print(f"  população: {depois - antes:,} linhas novas (as existentes não foram tocadas)")

    resumo = conexao.execute(
        "SELECT COUNT(*) total, SUM(tem_doses) com_dose FROM municipio"
    ).fetchone()
    print(
        f"\nbase: {resumo['total']:,} municípios, {resumo['com_dose']:,} com dose levantada"
        f" ({resumo['total'] - resumo['com_dose']:,} com denominador e sem numerador)"
    )
    conexao.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
