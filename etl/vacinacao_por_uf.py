"""
Intensidade de vacinação contra HPV por unidade da federação.

    python etl/vacinacao_por_uf.py --ano 2025

Produz o insumo do mapa da landing: quantas pessoas de 9 a 14 anos cada estado
vacinou no ano, por mil adolescentes dessa idade.

## O que este número é, e o que ele NÃO é

**Não é cobertura vacinal.** Cobertura é cumulativa — quem tomou a dose em 2024
continua protegido em 2025 —, e este mapa conta só o que foi aplicado NO ano.
Chamar isto de cobertura seria publicar um número subestimado com o nome do
número certo.

Até 18/09/2026 este texto dizia que a cobertura fora de São Paulo "exigiria a
série 2014-2022 do TabNet, que está fora do ar". As duas coisas deixaram de ser
verdade naquele dia: o TabNet estava no ar por outro endereço, e a série
histórica passou a ser nacional. A cobertura por coorte existe hoje para o país,
nas telas da plataforma — este mapa continua sendo de intensidade por escolha,
não por falta de dado.

É **intensidade anual**: a fração do público-alvo que aquele estado alcançou
naquele ano. Responde "quem está vacinando mais agora", que é uma pergunta
legítima e diferente.

## Três decisões que mudam o resultado

1. **Pessoas, não doses.** `co_paciente` é hash estável. Sem deduplicar, quem
   tomou duas doses viraria duas pessoas vacinadas e o estado subiria de posto
   por repetição de registro.

2. **Residência, não aplicação.** O recorte é `sg_uf_paciente`, e não a UF do
   estabelecimento. As duas divergem, e usar a de aplicação premiaria o estado
   que vacina morador de fora — que é o inverso do que o mapa quer mostrar.

3. **Normalizado pelo público-alvo.** A contagem crua faria São Paulo verde e
   Roraima vermelho por tamanho de população, não por vacinação. Seria um mapa
   demográfico pintado de mapa epidemiológico.
"""

from __future__ import annotations

import argparse
import csv
import gzip
import json
import sqlite3
import sys
from collections import Counter
from pathlib import Path

BASE = Path("data/processed/hpvision.sqlite")
EXTRATOS = Path("data/bruto/pni")
# O destino é dentro do frontend porque este JSON é insumo de BUILD: quem o lê é
# `frontend/scripts/build-mesh.mjs`, na geração do asset da landing. São 27
# linhas — cabe versionado, e versionado é o que torna a landing reproduzível.
DESTINO = Path("frontend/src/assets/geo/vacinacao-uf.json")

IDADE_MINIMA, IDADE_MAXIMA = 9, 14


def agregar(ano: int) -> tuple[dict[str, set], int, int, Counter]:
    """Pessoas distintas de 9 a 14 vacinadas no ano, por UF de RESIDÊNCIA.

    Devolve também o que ficou de fora, contado e separado por motivo.

    ## Por que contar o descarte, e não só descartar

    A página que este arquivo alimenta afirma que ausência de dado é
    informação, e que município sem medida aparece com hachura em vez de virar
    zero. Um ETL que joga registro fora em silêncio contradiz isso no ponto
    onde ninguém olha — e é justamente onde a contradição sobrevive.

    Sem contador, "3,8 milhões de registros lidos" e "2,8 milhões de pessoas"
    tinham uma diferença que ninguém sabia explicar: quanto é deduplicação de
    quem tomou duas doses, quanto é gente fora da faixa etária, e quanto é
    registro quebrado. São três coisas diferentes, e só a terceira é problema.

    ## O que é filtro e o que é defeito

    `fora da faixa` NÃO é defeito: o extrato traz todas as idades, e reduzir
    para 9-14 é o recorte da medida. Está contado junto porque fecha o funil.

    Os outros três são o dado chegando quebrado — idade que não é número, UF do
    paciente ausente, registro sem identificador. Se algum deles crescer entre
    um ano e o outro, isso é notícia sobre a fonte, e agora dá para ver.
    """
    arquivos = sorted(EXTRATOS.glob(f"hpv_br_{ano}_*.csv.gz"))
    if not arquivos:
        raise SystemExit(
            f"nenhum extrato nacional de {ano} em {EXTRATOS}.\n"
            f"rode: python etl/fontes/pni_microdado.py --ano {ano}"
        )

    por_uf: dict[str, set] = {}
    descartes: Counter = Counter()
    linhas = 0
    for caminho in arquivos:
        with gzip.open(caminho, "rt", encoding="utf-8") as f:
            for linha in csv.DictReader(f, delimiter=";"):
                linhas += 1
                try:
                    idade = int(linha["nu_idade_paciente"])
                except (ValueError, TypeError):
                    descartes["idade ilegível"] += 1
                    continue
                if not IDADE_MINIMA <= idade <= IDADE_MAXIMA:
                    descartes["fora da faixa de 9 a 14"] += 1
                    continue
                uf = (linha["sg_uf_paciente"] or "").strip().upper()
                if len(uf) != 2:
                    descartes["UF do paciente ausente ou inválida"] += 1
                    continue
                paciente = (linha["co_paciente"] or "").strip()
                if not paciente:
                    descartes["registro sem identificador de paciente"] += 1
                    continue
                por_uf.setdefault(uf, set()).add(paciente)
    return por_uf, len(arquivos), linhas, descartes


def main() -> int:
    p = argparse.ArgumentParser(description="Intensidade de vacinação por UF.")
    p.add_argument("--ano", type=int, default=2025)
    args = p.parse_args()

    por_uf, n_arquivos, linhas, descartes = agregar(args.ano)
    print(f"{n_arquivos} meses, {linhas:,} registros de HPV lidos")

    # O funil, sempre impresso — inclusive quando nao ha descarte nenhum, porque
    # "zero registro quebrado" tambem e um resultado, e um que so vale se
    # alguem tiver olhado.
    FILTRO = "fora da faixa de 9 a 14"
    aproveitados = linhas - sum(descartes.values())
    print(f"  {aproveitados:>12,}  registros aproveitados")
    for motivo, quantidade in descartes.most_common():
        rotulo = "filtrado" if motivo == FILTRO else "DESCARTE"
        print(f"  {quantidade:>12,}  {rotulo}: {motivo}")
    quebrados = sum(q for m, q in descartes.items() if m != FILTRO)
    if quebrados:
        print(f"  {quebrados:>12,}  registros quebrados no total ({quebrados / linhas:.4%})")

    conexao = sqlite3.connect(BASE)
    # O código de dois dígitos sai do próprio `cod_ibge`, cujos dois primeiros
    # dígitos SÃO a unidade da federação. Emitir daqui evita que o build do
    # frontend carregue uma segunda tabela de-para para casar com a malha do
    # IBGE, que é chaveada por esse código e não pela sigla.
    populacao = {}
    codigos = {}
    for uf, codigo, pop in conexao.execute(
        """SELECT m.uf, SUBSTR(CAST(m.cod_ibge AS TEXT), 1, 2), SUM(p.quantidade)
             FROM populacao p JOIN municipio m USING (cod_ibge)
            WHERE p.ano = ? AND p.idade BETWEEN ? AND ?
            GROUP BY m.uf""",
        (args.ano, IDADE_MINIMA, IDADE_MAXIMA),
    ):
        populacao[uf] = pop
        codigos[uf] = codigo
    conexao.close()

    unidades = []
    for uf, pop in sorted(populacao.items()):
        pessoas = len(por_uf.get(uf, ()))
        unidades.append(
            {
                "uf": uf,
                "codigo": codigos[uf],
                "pessoas": pessoas,
                "populacao": round(pop),
                # Uma casa: a terceira dígito seria precisão que o dado não tem.
                "porMil": round(1000 * pessoas / pop, 1) if pop else None,
            }
        )

    taxas = sorted(u["porMil"] for u in unidades if u["porMil"] is not None)
    saida = {
        "_": "Gerado por etl/vacinacao_por_uf.py — não editar à mão.",
        "ano": args.ano,
        "medida": "pessoas de 9 a 14 anos vacinadas contra HPV, por mil habitantes dessa idade",
        "naoEhCobertura": (
            "Intensidade do ano, não cobertura acumulada: conta só o que foi aplicado "
            "naquele ano. A cobertura por coorte é outra medida, e está nas telas da "
            "plataforma."
        ),
        "fonte": "Microdado do PNI (RNDS) · denominador Censo 2022 projetado",
        "meses": n_arquivos,
        # O funil viaja junto do numero: quem ler o JSON consegue reconstruir a
        # distancia entre "registros lidos" e "pessoas contadas" sem rodar nada.
        "registrosLidos": linhas,
        "descartes": dict(descartes.most_common()),
        "minimo": taxas[0] if taxas else None,
        "maximo": taxas[-1] if taxas else None,
        "mediana": taxas[len(taxas) // 2] if taxas else None,
        "unidades": unidades,
    }

    DESTINO.parent.mkdir(parents=True, exist_ok=True)
    DESTINO.write_text(json.dumps(saida, ensure_ascii=False, indent=1), encoding="utf-8")

    print(f"\n{'UF':<4}{'pessoas':>10}{'pop 9-14':>12}{'por mil':>9}")
    for u in sorted(unidades, key=lambda x: -(x["porMil"] or 0)):
        print(f"{u['uf']:<4}{u['pessoas']:>10,}{u['populacao']:>12,}{u['porMil']:>9.1f}")
    print(f"\n→ {DESTINO}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
