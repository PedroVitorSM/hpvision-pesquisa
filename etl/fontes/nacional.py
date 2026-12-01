"""
Fonte: a série 2014–2022 para o BRASIL, a partir do insumo primário gravado.

Entrega os mesmos cinco insumos que `fontes/snapshot.py`, no mesmo formato, com
uma diferença: as proporções por idade vêm por ESTADO — chave
`(uf, ano, imunobiológico, idade)` —, porque cada município aloca a sua dose na
coorte pela distribuição etária do próprio estado.

## De onde vem cada peça

    doses por município × ano   TabNet, `data/bruto/tabnet/nacional-2026-09-18/`
    proporções por idade (UF)    TabNet, idem
    população 2014–2021          IBGE, calculada por `nosso/etl/build_populacao_nacional.py`
                                 e copiada para `data/bruto/ibge/`
    população 2022               CENSO_2022, já na base
    municípios                   a tabela `municipio` da base (malha e porte)

Tudo foi conferido contra São Paulo antes de existir aqui, em 18/09/2026: as
11.610 doses, as 108 proporções e as 61.920 populações da série paulista saíram
IDÊNTICAS às da base — zero de diferença. São Paulo não muda; o resto do país
entra sob a mesma régua.

## Quem entra

Município com dose no TabNet. Os cinco criados em 2013 entram com dose e SEM
população de 2014–2021 (faltava o Censo 2010), e a transformação não gera linha
de cobertura onde não há denominador — ausência declarada pela ausência da
linha, nunca por zero.
"""

from __future__ import annotations

import csv
import sqlite3
from pathlib import Path

from etl.fontes import tabnet

PASTA_TABNET = Path("data/bruto/tabnet/nacional-2026-09-18")
CSV_POPULACAO = Path("data/bruto/ibge/populacao_9_14_nacional_2014_2021.csv")
CODIGO_ORIGEM = {"HPV4_F": "93", "HPV4_M": "94"}


def carregar(
    base: Path,
    pasta_tabnet: Path = PASTA_TABNET,
    csv_populacao: Path = CSV_POPULACAO,
) -> dict:
    """Os insumos da série 2014–2022, no formato de `snapshot.carregar`."""
    conexao = sqlite3.connect(f"file:{base}?mode=ro", uri=True)
    conexao.row_factory = sqlite3.Row

    todos = {
        l["cod_ibge"]: {
            "cod_ibge": l["cod_ibge"], "nome": l["nome"], "uf": l["uf"],
            "pop_total": l["pop_total"], "porte": l["porte"],
            "regiao_imediata": l["regiao_imediata"],
            "regiao_intermediaria": l["regiao_intermediaria"],
            "geometria": l["geometria"],
        }
        for l in conexao.execute("SELECT * FROM municipio")
    }
    cod_de_seis = {cod // 10: cod for cod in todos}
    sigla_de_uf = {cod // 100000: m["uf"] for cod, m in todos.items()}

    doses, fora = tabnet.ler_doses_municipais(pasta_tabnet, cod_de_seis)
    if any(fora.values()):
        # Não é erro — é dose que existe e não tem município. Contada, e dita.
        print(f"  doses em linhas que não são município: {fora}")
    com_dose = {cod for (cod, _, _) in doses}
    municipios = {cod: m for cod, m in todos.items() if cod in com_dose}

    populacao: dict[tuple[int, int, str, int], float] = {}
    fonte_populacao: dict[tuple[int, int, str, int], str] = {}
    with csv_populacao.open(encoding="utf-8") as f:
        for l in csv.DictReader(f):
            chave = (int(l["cod_ibge"]), int(l["ano"]), l["sexo"], int(l["idade"]))
            populacao[chave] = float(l["populacao_estimada"])
            fonte_populacao[chave] = l["fonte"]
    for l in conexao.execute(
        "SELECT cod_ibge, ano, sexo, idade, quantidade, fonte FROM populacao WHERE ano = 2022"
    ):
        chave = (l["cod_ibge"], l["ano"], l["sexo"], l["idade"])
        populacao[chave] = l["quantidade"]
        fonte_populacao[chave] = l["fonte"]
    conexao.close()

    origem_doses = {k: (CODIGO_ORIGEM[k[2]], "1a_dose") for k in doses}
    proporcoes = tabnet.ler_proporcoes_estaduais(pasta_tabnet, sigla_de_uf)

    return {
        "municipios": municipios,
        "populacao": populacao,
        "fonte_populacao": fonte_populacao,
        "doses_municipais": doses,
        "origem_doses": origem_doses,
        "proporcoes_estaduais": proporcoes,
    }
