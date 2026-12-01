"""
Fonte: o próprio snapshot, lido pelas suas tabelas BRUTAS.

## Por que esta fonte existe

Ela não substitui o download. Ela isola uma pergunta da outra.

O ETL tem duas metades: **buscar** o dado bruto e **transformá-lo**. Quando a
pipeline se perdeu, as duas se perderam juntas, e sem separá-las não há como
saber qual delas foi reconstruída certo. Esta fonte lê apenas o que é insumo —
`municipio`, `populacao`, `doses_municipio_ano`, `doses_uf_ano_idade` — e
**nunca** lê `cobertura` nem `qualidade_registro`, que são a saída.

Com ela, `validacao.py` responde: *dada a mesma entrada, a transformação
reconstruída produz a mesma saída?* A resposta hoje é sim, exatamente.

## O que ela NÃO prova

Que o download foi reconstruído. Reproduzir a base a partir das tabelas brutas
do próprio snapshot **não é "a partir do zero"** no sentido que a especificação
exige, e este módulo não deve ser apresentado como se fosse. Ele prova metade —
a metade que hoje é possível provar, porque o TabNet de imunizações está fora
do ar (ver `fontes/tabnet.py`).
"""

from __future__ import annotations

import sqlite3
from pathlib import Path

# As únicas tabelas que esta fonte pode tocar. Ler `cobertura` daqui tornaria a
# validação circular — ela compararia a saída com ela mesma e passaria sempre.
TABELAS_DE_INSUMO = ("municipio", "populacao", "doses_municipio_ano", "doses_uf_ano_idade")


def _conectar(caminho: Path) -> sqlite3.Connection:
    conexao = sqlite3.connect(f"file:{caminho}?mode=ro", uri=True)
    conexao.row_factory = sqlite3.Row
    return conexao


def carregar(caminho: Path) -> dict:
    """Devolve os quatro insumos nas formas que as transformações esperam."""
    with _conectar(caminho) as conexao:
        municipios = {
            linha["cod_ibge"]: {
                "cod_ibge": linha["cod_ibge"],
                "nome": linha["nome"],
                "uf": linha["uf"],
                "pop_total": linha["pop_total"],
                "porte": linha["porte"],
                "regiao_imediata": linha["regiao_imediata"],
                "regiao_intermediaria": linha["regiao_intermediaria"],
                "geometria": linha["geometria"],
            }
            # So os municipios COM DOSE levantada.
            #
            # A base virou nacional, mas a serie do TabNet e de Sao Paulo: os
            # outros 4.926 tem denominador e nao tem numerador. Alimentar a
            # transformacao com eles produziria 11.142 linhas de
            # `qualidade_registro` sobre municipios que nao tem uma dose sequer
            # — razao de registro sobre zero doses nao e zero, e pergunta sem
            # numerador.
            for linha in conexao.execute(
                "SELECT * FROM municipio WHERE COALESCE(tem_doses, 0) = 1"
            )
        }

        populacao = {
            (l["cod_ibge"], l["ano"], l["sexo"], l["idade"]): l["quantidade"]
            for l in conexao.execute(
                "SELECT cod_ibge, ano, sexo, idade, quantidade FROM populacao"
            )
        }
        # A PROCEDENCIA de cada linha de populacao, carregada a parte.
        #
        # `CENSO_2022` e `ESTIMATIVA_INTERPOLADA_CENSO2010_2022` nao sao
        # decoracao: a primeira e medida e a segunda e derivada (estimativa
        # anual do municipio x fatia por sexo e idade interpolada entre os
        # Censos 2010 e 2022; ver o cabecalho de `fontes/ibge.py`).
        # Colapsar as duas num rotulo generico na reconstrucao apagaria
        # justamente a distincao que decide o quanto se pode afirmar.
        fonte_populacao = {
            (l["cod_ibge"], l["ano"], l["sexo"], l["idade"]): l["fonte"]
            for l in conexao.execute(
                "SELECT cod_ibge, ano, sexo, idade, fonte FROM populacao"
            )
        }

        doses_municipais = {
            (l["cod_ibge"], l["ano"], l["imunobiologico"]): l["quantidade"]
            for l in conexao.execute(
                "SELECT cod_ibge, ano, imunobiologico, quantidade FROM doses_municipio_ano"
            )
        }
        # 93 e 94 sao os codigos do imunobiologico na origem (TabNet). Sao a
        # unica ponte entre esta base e a consulta que a produziu.
        origem_doses = {
            (l["cod_ibge"], l["ano"], l["imunobiologico"]): (l["codigo_origem"], l["filtro_dose"])
            for l in conexao.execute(
                "SELECT cod_ibge, ano, imunobiologico, codigo_origem, filtro_dose FROM doses_municipio_ano"
            )
        }

        # Por ESTADO, com a UF na chave: desde 18/09/2026 a série 2014–2022 é
        # nacional, e cada município aloca a dose pela distribuição etária do
        # próprio estado. Ler só `uf = 'SP'` aplicaria a proporção paulista ao
        # país inteiro — sem erro, e com cada coorte fora de SP no lugar errado.
        proporcoes = {
            (l["uf"], l["ano"], l["imunobiologico"], l["idade"]): l["proporcao"]
            for l in conexao.execute(
                "SELECT uf, ano, imunobiologico, idade, proporcao FROM doses_uf_ano_idade"
            )
        }

    return {
        "municipios": municipios,
        "populacao": populacao,
        "fonte_populacao": fonte_populacao,
        "doses_municipais": doses_municipais,
        "origem_doses": origem_doses,
        "proporcoes_estaduais": proporcoes,
    }
