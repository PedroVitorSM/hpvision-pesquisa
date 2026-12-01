"""
As asserções de aceite do ETL. Sai com código diferente de zero se qualquer uma falhar.

Uso:
    python etl/validacao.py [caminho-do-sqlite]

## O que este arquivo afirma, e o que ele NÃO afirma

Ele afirma que **a transformação** reconstruída, alimentada com as tabelas
brutas do snapshot, reproduz a saída do snapshot. Não afirma que o download foi
reconstruído — o TabNet de imunizações está fora do ar (ver `fontes/tabnet.py`),
e enquanto estiver, "a partir do zero" não é executável.

A distinção importa porque as duas metades falham de formas diferentes: uma
transformação errada produz números plausíveis e errados; um download ausente
produz erro barulhento. Só a primeira é perigosa, e é a que está coberta aqui.

## Por que o alvo é literal

Os números abaixo estão escritos à mão de propósito. Se um dia divergirem, o
conserto é achar o que mudou na regra — nunca reescrever o alvo para caber no
resultado. Alvo que se ajusta ao resultado não é validação, é decoração.
"""

from __future__ import annotations

import sqlite3
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from etl.fontes import snapshot  # noqa: E402
from etl.transformacoes import cobertura as tr_cobertura  # noqa: E402
from etl.transformacoes import qualidade as tr_qualidade  # noqa: E402

CAMINHO_PADRAO = Path("data/processed/hpvision.sqlite")
ANO_FINAL = 2022

# Contagens do recorte 2014–2022, verificadas em 26/08/2026.
# São Paulo — os números da série de agosto, que NÃO podem mudar.
#
# Até 18/09/2026 eles eram o total das tabelas, porque a série era só paulista.
# Com a série nacional passaram a ser o recorte de SP — e continuam literais de
# propósito: são a prova de que acrescentar o país não mexeu em São Paulo.
ALVO_MUNICIPIO = 645
ALVO_COBERTURA = 58_050
ALVO_COBERTURA_9_14 = 9_675
ALVO_ENTRADA_DE_FORA = 132
ALVO_SEM_EVIDENCIA = 1_158

# O país — da construção de 18/09/2026, a partir do bruto primário gravado
# (TabNet + IBGE). Só mudam se o bruto mudar, e aí a mudança tem de ser vista.
ALVO_COBERTURA_NACIONAL = 500_907
ALVO_QUALIDADE_NACIONAL = 11_140
ALVO_DOSES_NACIONAL = 100_260
SP = "cod_ibge BETWEEN 3500000 AND 3599999"

# Tolerância da especificação: menos de 0,1 ponto percentual por chave.
TOLERANCIA_PP = 0.1

falhas: list[str] = []


def conferir(condicao: bool, descricao: str, detalhe: str = "") -> None:
    if condicao:
        print(f"  OK    {descricao}")
    else:
        print(f"  FALHA {descricao}{(' — ' + detalhe) if detalhe else ''}")
        falhas.append(descricao)


def main(caminho: Path) -> int:
    if not caminho.exists():
        print(f"SQLite não encontrado: {caminho}")
        return 2

    conexao = sqlite3.connect(f"file:{caminho}?mode=ro", uri=True)
    conexao.row_factory = sqlite3.Row
    contar = lambda sql: conexao.execute(sql).fetchone()[0]  # noqa: E731

    print("\n[1] Contagens do recorte 2014–2022")
    # Conta SAO PAULO, nao a tabela.
    #
    # A base ganhou os 5.571 municipios do Brasil, e a asserção "a tabela tem
    # 645 linhas" deixou de valer no dia em que a premissa "a tabela e SP"
    # deixou de valer. O que continua valendo: SP tem 645, e e de la que vem a
    # serie inteira.
    conferir(contar("SELECT COUNT(*) FROM municipio WHERE uf = 'SP'") == ALVO_MUNICIPIO,
             f"municipio tem {ALVO_MUNICIPIO} linhas em SP")
    conferir(contar(f"SELECT COUNT(*) FROM cobertura WHERE {SP}") == ALVO_COBERTURA,
             f"cobertura tem {ALVO_COBERTURA} linhas em SP")
    conferir(contar(f"SELECT COUNT(*) FROM cobertura_9_14 WHERE {SP}") == ALVO_COBERTURA_9_14,
             f"cobertura_9_14 tem {ALVO_COBERTURA_9_14} linhas em SP")
    conferir(
        contar(f"SELECT COUNT(*) FROM qualidade_registro WHERE classificacao='ENTRADA_DE_FORA' AND {SP}")
        == ALVO_ENTRADA_DE_FORA,
        f"qualidade_registro tem {ALVO_ENTRADA_DE_FORA} ENTRADA_DE_FORA em SP",
    )
    conferir(
        contar(f"SELECT COUNT(*) FROM qualidade_registro WHERE classificacao='SEM_EVIDENCIA' AND {SP}")
        == ALVO_SEM_EVIDENCIA,
        f"qualidade_registro tem {ALVO_SEM_EVIDENCIA} SEM_EVIDENCIA em SP",
    )
    # O país
    conferir(contar("SELECT COUNT(*) FROM doses_municipio_ano") == ALVO_DOSES_NACIONAL,
             f"doses_municipio_ano tem {ALVO_DOSES_NACIONAL} linhas no país")
    conferir(contar("SELECT COUNT(*) FROM cobertura") == ALVO_COBERTURA_NACIONAL,
             f"cobertura tem {ALVO_COBERTURA_NACIONAL} linhas no país")
    conferir(contar("SELECT COUNT(*) FROM qualidade_registro") == ALVO_QUALIDADE_NACIONAL,
             f"qualidade_registro tem {ALVO_QUALIDADE_NACIONAL} linhas no país")
    conferir(contar("SELECT COUNT(DISTINCT uf) FROM doses_uf_ano_idade") == 27,
             "proporções por idade para as 27 UFs")

    print("\n[2] Invariantes do produto")
    conferir(
        contar("SELECT COUNT(*) FROM cobertura WHERE cobertura_pct IS NOT NULL AND pop_alvo IS NULL") == 0,
        "nenhuma cobertura calculada sobre denominador ausente",
    )
    conferir(
        contar("SELECT COUNT(*) FROM cobertura WHERE acima_de_100 <> (cobertura_pct > 100)") == 0,
        "acima_de_100 concorda com cobertura_pct em toda linha",
    )
    conferir(
        contar("SELECT COUNT(*) FROM cobertura WHERE cobertura_pct > 100") > 0,
        "cobertura acima de 100% é preservada, não truncada",
    )

    print("\n[3] A transformação reconstruída reproduz a saída")
    print("    (entrada: tabelas brutas do próprio snapshot; NÃO é download novo)")
    insumos = snapshot.carregar(caminho)

    calculada = tr_cobertura.calcular(
        insumos["municipios"],
        insumos["doses_municipais"],
        insumos["proporcoes_estaduais"],
        insumos["populacao"],
        ANO_FINAL,
    )
    conferir(len(calculada) == ALVO_COBERTURA_NACIONAL,
             f"a transformação produz {ALVO_COBERTURA_NACIONAL} linhas",
             f"produziu {len(calculada)}")

    observada = {
        (l["cod_ibge"], l["ano_referencia"], l["ano_nascimento"], l["sexo"]): l["cobertura_pct"]
        for l in conexao.execute(
            "SELECT cod_ibge, ano_referencia, ano_nascimento, sexo, cobertura_pct FROM cobertura"
        )
    }
    pior_pp, pior_chave, ausentes = 0.0, None, 0
    for linha in calculada:
        chave = (linha["cod_ibge"], linha["ano_referencia"], linha["ano_nascimento"], linha["sexo"])
        esperado = observada.get(chave)
        if esperado is None:
            ausentes += 1
            continue
        diferenca = abs((linha["cobertura_pct"] or 0.0) - esperado)
        if diferenca > pior_pp:
            pior_pp, pior_chave = diferenca, chave
    conferir(ausentes == 0, "toda chave calculada existe no snapshot", f"{ausentes} sem par")
    conferir(pior_pp < TOLERANCIA_PP,
             f"cobertura_pct diverge menos de {TOLERANCIA_PP} p.p. em toda chave",
             f"pior divergência {pior_pp:.6f} p.p. em {pior_chave}")

    qualidade = tr_qualidade.calcular(
        sorted(insumos["municipios"]), insumos["doses_municipais"], insumos["populacao"], ANO_FINAL
    )
    obs_q = {
        (l["cod_ibge"], l["sexo"]): (l["razao_registro"], l["classificacao"])
        for l in conexao.execute("SELECT cod_ibge, sexo, razao_registro, classificacao FROM qualidade_registro")
    }
    divergentes = sum(
        1
        for l in qualidade
        if obs_q.get((l["cod_ibge"], l["sexo"]), (None, None))[1] != l["classificacao"]
    )
    conferir(len(qualidade) == len(obs_q), f"qualidade_registro tem {len(obs_q)} linhas")
    conferir(divergentes == 0, "toda classificação de registro coincide", f"{divergentes} divergem")

    print("\n[4] Invariantes de lacuna_vacinal")
    tem_lacuna = conexao.execute(
        "SELECT COUNT(*) FROM sqlite_master WHERE name='lacuna_vacinal'"
    ).fetchone()[0]
    if not tem_lacuna:
        print("  ---   base sem lacuna_vacinal (snapshot antigo); asserções puladas")
    else:
        conferir(
            contar(
                "SELECT COUNT(*) FROM lacuna_vacinal WHERE faltam_est IS NOT NULL "
                "AND (pop_alvo IS NULL OR vacinados_est IS NULL)"
            ) == 0,
            "nenhum faltam_est preenchido sobre termo ausente",
        )
        # Cada grão contra o SEU par.
        #
        # A primeira versão desta asserção juntava toda linha de lacuna à
        # tabela `cobertura`, que é por coorte — e falhava. Não por defeito do
        # cálculo: uma faixa pode estar abaixo de 100% com uma coorte de dentro
        # dela acima. Comparar a linha de faixa com a coorte é comparar coisas
        # que não são a mesma medida.
        conferir(
            contar(
                "SELECT COUNT(*) FROM lacuna_vacinal l JOIN cobertura c"
                "  ON c.cod_ibge=l.cod_ibge AND c.ano_referencia=l.ano_referencia"
                " AND c.sexo=l.sexo AND c.ano_nascimento=l.coorte_nascimento"
                " WHERE l.coorte_nascimento IS NOT NULL"
                "   AND c.cobertura_pct > 100 AND l.confiabilidade='ALTA'"
            ) == 0,
            "nenhuma coorte acima de 100% recebe confiabilidade ALTA",
        )
        conferir(
            contar(
                "SELECT COUNT(*) FROM lacuna_vacinal l JOIN cobertura_9_14 f"
                "  ON f.cod_ibge=l.cod_ibge AND f.ano_referencia=l.ano_referencia"
                " AND f.sexo=l.sexo"
                " WHERE l.coorte_nascimento IS NULL"
                "   AND f.cobertura_pct > 100 AND l.confiabilidade='ALTA'"
            ) == 0,
            "nenhuma faixa acima de 100% recebe confiabilidade ALTA",
        )
        conferir(
            contar(
                "SELECT COUNT(*) FROM lacuna_vacinal WHERE faltam_est IS NOT NULL "
                "AND (faltam_est < faltam_min OR faltam_est > faltam_max)"
            ) == 0,
            "faltam_est cai sempre dentro de faltam_min..faltam_max",
        )
        conferir(
            contar(
                "SELECT COUNT(*) FROM lacuna_vacinal WHERE confiabilidade='INDETERMINADA' "
                "AND faltam_est IS NOT NULL"
            ) == 0,
            "INDETERMINADA nunca traz um ponto central",
        )

    conexao.close()

    print()
    if falhas:
        print(f"VALIDAÇÃO FALHOU — {len(falhas)} asserção(ões):")
        for f in falhas:
            print(f"  - {f}")
        return 1
    print("VALIDAÇÃO PASSOU — todas as asserções.")
    return 0


if __name__ == "__main__":
    alvo = Path(sys.argv[1]) if len(sys.argv) > 1 else CAMINHO_PADRAO
    raise SystemExit(main(alvo))
