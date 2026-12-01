"""
Consulta ao vivo das fontes oficiais, e o que fazer com o que voltar.

    python etl/consulta_ao_vivo.py            # so verifica
    python etl/consulta_ao_vivo.py --aplicar  # verifica e ingere o que houver de novo

## O que este script é

Um verificador de fontes que **não quebra quando a fonte quebra**. Cada fonte é
consultada de forma isolada: uma indisponível vira uma linha de relatório, não
uma exceção que derruba o resto. É a diferença entre "o TabNet saiu do ar" e "o
ETL não roda".

Ele nasceu de um caso concreto: o TabNet de imunizações foi retirado do ar no
meio deste projeto, e o `build_cobertura.py` passou a falhar inteiro. Isso está
certo para uma reconstrução — mas errado para uma verificação de rotina, que
precisa dizer o que está de pé.

## O que ele NÃO faz

Não inventa dado quando a fonte não responde. Uma fonte fora do ar sai como
`INDISPONIVEL` com o motivo, e a base fica como está. O produto inteiro existe
para não apresentar ausência como número.

Também não substitui o `estender_serie.py`: baixar 44 meses de microdado é
outra ordem de grandeza e tem script próprio. Aqui só se checa o que mudou e se
ingere mês novo, que é o caso do dia a dia.
"""

from __future__ import annotations

import argparse
import json
import sqlite3
import sys
import urllib.error
import urllib.request
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from etl.fontes import pni_microdado  # noqa: E402

BASE = Path("data/processed/hpvision.sqlite")
EXTRATOS = Path("data/bruto/pni")
TEMPO_LIMITE = 30

MESES = pni_microdado.MESES


@dataclass
class Resultado:
    fonte: str
    estado: str  # NO_AR | INDISPONIVEL | NOVIDADE
    detalhe: str


def _cabecalho(url: str) -> dict | None:
    """HEAD sem baixar o corpo. `None` quando a fonte não responde."""
    pedido = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "hpvision-etl/1.0"})
    try:
        with urllib.request.urlopen(pedido, timeout=TEMPO_LIMITE) as r:
            return dict(r.headers)
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, OSError):
        return None


def _json(url: str):
    """Busca JSON, descomprimindo quando a fonte responde gzip.

    O IBGE responde gzip **sem que se peca**, e `urllib` nao descomprime
    sozinho. Sem esta guarda o corpo estourava um `UnicodeDecodeError` no byte
    0x8b, o `except` capturava, e a fonte NO AR era reportada como fora. Um
    verificador que acusa fonte sadia manda depurar a camada errada.
    """
    pedido = urllib.request.Request(url, headers={"User-Agent": "hpvision-etl/1.0"})
    try:
        with urllib.request.urlopen(pedido, timeout=TEMPO_LIMITE) as r:
            bruto = r.read()
            if (r.headers.get("Content-Encoding") or "").lower() == "gzip" or bruto.startswith(bytes([0x1F, 0x8B])):
                import gzip as _gzip

                bruto = _gzip.decompress(bruto)
            return json.loads(bruto.decode("utf-8"))
    except Exception:  # noqa: BLE001 — qualquer falha aqui é "fonte indisponível"
        return None


def verificar_ibge() -> Resultado:
    """Municípios e denominador. A fonte que continuou de pé o tempo todo."""
    dados = _json("https://servicodados.ibge.gov.br/api/v1/localidades/estados/35/municipios")
    if dados is None:
        return Resultado("IBGE — municípios", "INDISPONIVEL", "a API de localidades não respondeu")
    if len(dados) != 645:
        # Município criado ou extinto muda o denominador de tudo. Não é detalhe.
        return Resultado(
            "IBGE — municípios",
            "NOVIDADE",
            f"a UF 35 tem {len(dados)} municípios; a base tem 645. O recorte mudou.",
        )
    return Resultado("IBGE — municípios", "NO_AR", "645 municípios, igual à base")


def verificar_sidra() -> Resultado:
    """Censo 2022 por idade simples — o ancoradouro do denominador."""
    url = (
        "https://apisidra.ibge.gov.br/values/t/9514/n6/3550308/v/93/p/2022"
        "/c2/4/c287/6566/c286/113635"
    )
    dados = _json(url)
    if not dados or len(dados) < 2:
        return Resultado("IBGE — SIDRA 9514", "INDISPONIVEL", "o agregado do Censo não respondeu")
    return Resultado("IBGE — SIDRA 9514", "NO_AR", "Censo 2022 por idade simples respondendo")


def verificar_tabnet() -> Resultado:
    """
    TabNet de imunizações.

    Fora do ar desde antes deste projeto começar a medir. A página oficial não
    publica link nenhum e exibe aviso de revisão. Continua sendo verificado a
    cada rodada porque, quando voltar, a série de 2014–2022 poderá ser
    reconstruída da fonte primária em vez de repassada do snapshot.
    """
    for definicao in ("pni/cnv/dpnibr.def", "pni/cnv/cpnibr.def", "pni/cnv/DPniuf.def"):
        pedido = urllib.request.Request(
            f"http://tabnet.datasus.gov.br/cgi/tabcgi.exe?{definicao}",
            headers={"User-Agent": "hpvision-etl/1.0"},
        )
        try:
            with urllib.request.urlopen(pedido, timeout=TEMPO_LIMITE) as r:
                corpo = r.read().decode("iso-8859-1", "replace")
            if "não encontrado" not in corpo and "ERRO" not in corpo[:200]:
                return Resultado("TabNet — PNI", "NOVIDADE", f"{definicao} voltou a responder")
        except Exception:  # noqa: BLE001
            continue
    return Resultado(
        "TabNet — PNI",
        "INDISPONIVEL",
        "nenhum .def de PNI responde; a base de imunização segue retirada",
    )


def verificar_microdado(aplicar: bool) -> list[Resultado]:
    """
    Microdado do PNI (RNDS): quais meses existem lá e não existem aqui.

    É a única fonte que anda: publica mês novo periodicamente. O que este
    verificador faz é comparar a prateleira com o disco.
    """
    presentes = {p.name.removesuffix(".csv.gz") for p in EXTRATOS.glob("hpv_sp_*.csv.gz")}
    agora = datetime.now(timezone.utc)
    resultados: list[Resultado] = []
    faltando: list[tuple[int, str]] = []

    for ano in range(2023, agora.year + 1):
        for indice, mes in enumerate(MESES, start=1):
            if ano == agora.year and indice > agora.month:
                break
            if f"hpv_sp_{ano}_{mes}" in presentes:
                continue
            url = pni_microdado.URL_MENSAL.format(mes=mes, ano=ano)
            cabecalhos = _cabecalho(url)
            if cabecalhos is None:
                continue  # ainda não publicado — não é falha
            tamanho = int(cabecalhos.get("Content-Length", 0))
            faltando.append((ano, mes))
            resultados.append(
                Resultado(
                    f"PNI microdado {mes}/{ano}",
                    "NOVIDADE",
                    f"publicado ({tamanho >> 20} MiB) e ausente do disco",
                )
            )

    if not resultados:
        resultados.append(
            Resultado(
                "PNI microdado",
                "NO_AR",
                f"{len(presentes)} meses no disco; nenhum mês novo publicado",
            )
        )

    if aplicar and faltando:
        for ano, mes in faltando:
            print(f"  ingerindo {mes}/{ano}…", flush=True)
            try:
                r = pni_microdado.baixar_mes(ano, mes, EXTRATOS, silencioso=True)
                resultados.append(
                    Resultado(
                        f"PNI microdado {mes}/{ano}",
                        "NO_AR",
                        f"ingerido: {r.get('linhas_guardadas', 0):,} linhas de SP",
                    )
                )
            except Exception as erro:  # noqa: BLE001
                # Uma falha de rede num mês não pode derrubar a verificação dos
                # outros. Ela vira linha do relatório, como qualquer indisponibilidade.
                resultados.append(
                    Resultado(f"PNI microdado {mes}/{ano}", "INDISPONIVEL", str(erro)[:90])
                )

    return resultados


def verificar_base() -> list[Resultado]:
    """A base local responde, e com o que se espera dela?"""
    if not BASE.exists():
        return [Resultado("Base local", "INDISPONIVEL", f"{BASE} não existe")]

    esperado = {
        "municipio": 645,
        "cobertura": 58_050,
        "qualidade_registro": 1_290,
    }
    resultados = []
    with sqlite3.connect(f"file:{BASE}?mode=ro", uri=True) as conexao:
        for tabela, alvo in esperado.items():
            n = conexao.execute(f"SELECT COUNT(*) FROM {tabela}").fetchone()[0]
            resultados.append(
                Resultado(
                    f"Base — {tabela}",
                    "NO_AR" if n == alvo else "NOVIDADE",
                    f"{n:,} linhas" + ("" if n == alvo else f" (esperado {alvo:,})"),
                )
            )
        for tabela in ("lacuna_vacinal", "anomalia", "entrada_de_fora", "doses_por_estrategia"):
            existe = conexao.execute(
                "SELECT COUNT(*) FROM sqlite_master WHERE name = ?", (tabela,)
            ).fetchone()[0]
            if not existe:
                resultados.append(
                    Resultado(f"Base — {tabela}", "INDISPONIVEL", "tabela ausente; rode estender_serie.py")
                )
                continue
            n = conexao.execute(f"SELECT COUNT(*) FROM {tabela}").fetchone()[0]
            resultados.append(Resultado(f"Base — {tabela}", "NO_AR", f"{n:,} linhas"))
    return resultados


MARCA = {"NO_AR": "  ok  ", "NOVIDADE": " NOVO ", "INDISPONIVEL": " FORA "}


def main() -> int:
    p = argparse.ArgumentParser(description="Verifica as fontes oficiais, sem quebrar quando uma cai.")
    p.add_argument("--aplicar", action="store_true", help="ingere os meses novos que encontrar")
    args = p.parse_args()

    print(f"Consulta ao vivo — {datetime.now(timezone.utc).isoformat(timespec='seconds')}\n")

    resultados: list[Resultado] = [verificar_ibge(), verificar_sidra(), verificar_tabnet()]
    resultados += verificar_microdado(args.aplicar)
    resultados += verificar_base()

    for r in resultados:
        print(f"[{MARCA[r.estado]}] {r.fonte:<32} {r.detalhe}")

    fora = [r for r in resultados if r.estado == "INDISPONIVEL"]
    novo = [r for r in resultados if r.estado == "NOVIDADE"]
    print(f"\n{len(resultados)} verificações · {len(novo)} novidade(s) · {len(fora)} indisponível(is)")

    if fora:
        print("\nFonte indisponível NÃO é erro deste script: a base fica como está,")
        print("e nada é inventado no lugar do que não veio.")

    # Codigo 0 mesmo com fonte fora do ar: o script cumpriu o trabalho de
    # verificar. Sair com erro faria um agendador tratar "o TabNet caiu" como
    # "o verificador quebrou", e sao coisas diferentes.
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
