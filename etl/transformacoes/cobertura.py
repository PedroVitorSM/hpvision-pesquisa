"""
A tabela `cobertura` e as duas visões que o resto do sistema consome.

`cobertura_9_14` e `ranking_vacinacao` **não são tabelas** — são `VIEW`s. Vale
registrar porque a especificação as lista junto das tabelas, com contagem de
linhas, e alguém que leia aquela lista vai tentar materializá-las. Elas se
definem, não se calculam, e é isso que garante que a soma por município nunca
divirja da linha por coorte: não há duas cópias do número.
"""

from __future__ import annotations

from datetime import datetime, timezone

from etl.transformacoes.coorte import (
    por_estado,
    IDADE_MAXIMA,
    IDADE_MINIMA,
    INICIO_DO_PROGRAMA,
    doses_acumuladas,
    regime_do_ano,
)

METODO = "ALOCACAO_PROPORCAO_ESTADUAL_1A_DOSE"
FONTE = "TABNET"

# A view que agrega as coortes num número por município/ano/sexo. O
# `100.0 * SUM / SUM` é deliberado: a razão das SOMAS, não a média das razões.
SQL_VIEW_COBERTURA_9_14 = """
CREATE VIEW cobertura_9_14 AS
SELECT c.cod_ibge, m.nome AS municipio, c.ano_referencia, c.sexo,
       SUM(c.doses_estimadas)                          AS doses_estimadas,
       SUM(c.pop_alvo)                                 AS pop_alvo,
       100.0 * SUM(c.doses_estimadas) / SUM(c.pop_alvo) AS cobertura_pct,
       c.fonte, c.regime, c.metodo_calculo, c.porte
FROM cobertura c JOIN municipio m ON m.cod_ibge = c.cod_ibge
GROUP BY c.cod_ibge, c.ano_referencia, c.sexo
"""

# O ranking EXCLUI quem registra dose de não residente. Não é limpeza
# cosmética: comparar um município que infla o numerador com um que não infla
# produziria um ranking que mede qualidade de cadastro, não vacinação.
SQL_VIEW_RANKING = """
CREATE VIEW ranking_vacinacao AS
SELECT c.*, q.razao_registro
FROM cobertura_9_14 c
JOIN qualidade_registro q ON q.cod_ibge = c.cod_ibge AND q.sexo = c.sexo
WHERE q.classificacao = 'SEM_EVIDENCIA'
"""


def calcular(
    municipios: dict[int, dict],
    doses_municipais: dict[tuple[int, int, str], float],
    proporcoes_estaduais: dict[tuple[int, str, int], float],
    populacao: dict[tuple[int, int, str, int], float],
    ano_final: int,
) -> list[dict]:
    """Uma linha por (município, ano, coorte, sexo)."""
    calculado_em = datetime.now(timezone.utc).isoformat(timespec="seconds")
    linhas = []
    estados = por_estado(proporcoes_estaduais)

    for cod_ibge, municipio in municipios.items():
        # A dose do município é alocada na coorte pela distribuição etária do
        # ESTADO dele. Formato antigo (um estado só) cai no `None`.
        do_estado = estados.get(municipio["uf"], estados.get(None, {}))
        for sexo in ("F", "M"):
            for ano in range(INICIO_DO_PROGRAMA[sexo], ano_final + 1):
                for idade in range(IDADE_MINIMA, IDADE_MAXIMA + 1):
                    pop_alvo = populacao.get((cod_ibge, ano, sexo, idade))
                    if pop_alvo is None:
                        # Sem denominador não há cobertura. A linha não nasce —
                        # e NÃO nasce com zero, que é a forma silenciosa de
                        # inventar um município sem adolescentes.
                        continue

                    doses = doses_acumuladas(
                        doses_municipais,
                        do_estado,
                        cod_ibge,
                        ano,
                        ano - idade,
                        sexo,
                    )
                    pct = 100.0 * doses / pop_alvo if pop_alvo > 0 else None

                    linhas.append(
                        {
                            "cod_ibge": cod_ibge,
                            "ano_referencia": ano,
                            "ano_nascimento": ano - idade,
                            "idade_em_referencia": idade,
                            "sexo": sexo,
                            "doses_estimadas": doses,
                            "pop_alvo": pop_alvo,
                            "cobertura_pct": pct,
                            # Sinalizado, nunca truncado: o valor acima de 100 é
                            # o achado, não o defeito a esconder.
                            "acima_de_100": int(pct is not None and pct > 100),
                            "fonte": FONTE,
                            "regime": regime_do_ano(ano),
                            "metodo_calculo": METODO,
                            "porte": municipio["porte"],
                            "calculado_em": calculado_em,
                        }
                    )
    return linhas
