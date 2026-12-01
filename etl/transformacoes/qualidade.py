"""
A razão de registro — o que separa erro de cadastro de pessoa não vacinada.

Esta é a medida que sustenta o produto. Cobertura acima de 100% é fisicamente
impossível, e os painéis oficiais publicam esses percentuais sem dizer por quê.
Há duas causas, e elas pedem respostas opostas:

- **Registro de dose aplicada em não residente.** O município aplicou e
  registrou a dose de alguém que mora em outro lugar. Não falta ninguém ali; o
  denominador é que não conta quem se vacinou sem morar no município.
- **Denominador errado.** A projeção populacional subestima o município. Aí a
  cobertura real é menor do que a publicada, e pode faltar gente.

`qualidade_registro` responde a primeira. Reconstruída aqui, ela reproduz as
1.290 linhas do snapshot exatamente — 132 `ENTRADA_DE_FORA` e 1.158
`SEM_EVIDENCIA`.

## A fórmula, reconstruída

    elegiveis_estimados = pop_9_14(municipio, 2022, sexo) × coortes_avaliadas / 6
    razao_registro      = doses_registradas / elegiveis_estimados

O `/6` é o que o `.333` dos valores denunciava: `pop_9_14 / 6` é a população
média de **uma** idade simples, e multiplicar pelo número de coortes estima
quantas pessoas passaram pelo programa inteiro. É um denominador de estoque,
não de fluxo — por isso usa um único ano (2022) e não a média da série.

`doses_registradas` soma as doses do município desde o início do programa
daquele sexo. Para M isso significa 2017: as 12.062 doses masculinas anteriores
ficam de fora, e é justamente essa exclusão que faz a conta fechar.

## O limiar, e o que não dá para saber

`ENTRADA_DE_FORA` quando a razão passa de 1,1 — mais doses registradas do que
pessoas que jamais foram elegíveis. A margem de 10% absorve erro de projeção
populacional sem acusar o município.

**O snapshot não permite distinguir `> 1.1` de `>= 1.1`:** a maior razão
classificada como `SEM_EVIDENCIA` é 1,0995 e a menor como `ENTRADA_DE_FORA` é
1,1002, e nenhuma linha vale exatamente 1,1. Adotamos `> 1.1`. Se a pipeline
original usava `>=`, nenhuma linha desta base muda — mas uma base futura pode
mudar, e quem estiver lendo precisa saber que este ponto é convenção nossa, não
fato recuperado.
"""

from __future__ import annotations

from etl.transformacoes.coorte import IDADE_MAXIMA, IDADE_MINIMA, INICIO_DO_PROGRAMA, coortes_avaliadas

# Acima disto, o município registra mais dose do que jamais teve gente elegível.
LIMIAR_ENTRADA_DE_FORA = 1.1

# O ano em que o denominador de estoque é medido. É o Censo 2022 — o dado
# populacional mais firme da série, e o único que não é interpolação.
ANO_DO_DENOMINADOR = 2022

# Quantas idades simples cabem na faixa. Divisor que converte a população da
# faixa inteira na população de UMA idade.
IDADES_NA_FAIXA = IDADE_MAXIMA - IDADE_MINIMA + 1


def calcular(
    municipios: list[int],
    doses_municipais: dict[tuple[int, int, str], float],
    populacao: dict[tuple[int, int, str, int], float],
    ano_final: int,
) -> list[dict]:
    """Uma linha por (município, sexo) — 645 × 2 em São Paulo, 5.570 × 2 no país.

    As doses são somadas UMA vez, por (município, sexo). A versão anterior
    varria a tabela inteira de doses para cada município: com 645 municípios
    passava despercebido; com 5.570 eram mais de um bilhão de passos. O
    resultado é o mesmo, conta por conta.
    """
    registradas_por: dict[tuple[int, str], float] = {}
    for (mun, ano, imuno), quantidade in doses_municipais.items():
        sexo_da_dose = imuno[-1]
        if ano >= INICIO_DO_PROGRAMA.get(sexo_da_dose, 10**9):
            chave = (mun, sexo_da_dose)
            registradas_por[chave] = registradas_por.get(chave, 0.0) + quantidade

    linhas = []
    for cod_ibge in municipios:
        for sexo in ("F", "M"):
            registradas = registradas_por.get((cod_ibge, sexo), 0.0)
            coortes = len(coortes_avaliadas(sexo, ano_final))
            pop_faixa = sum(
                populacao.get((cod_ibge, ANO_DO_DENOMINADOR, sexo, idade), 0.0)
                for idade in range(IDADE_MINIMA, IDADE_MAXIMA + 1)
            )
            elegiveis = pop_faixa * coortes / IDADES_NA_FAIXA

            # Denominador zero não vira razão infinita nem zero: sem população
            # elegível não há o que classificar, e a linha NÃO nasce.
            #
            # A intenção antiga era gravar a linha com razão vazia, e a tabela
            # proíbe vazio (`razao_registro REAL NOT NULL`) — com São Paulo o
            # caso nunca apareceu, e o conflito nunca foi exercitado. Na série
            # nacional ele aparece. Ausência de linha é como o resto da base
            # declara falta de medida.
            if elegiveis <= 0:
                continue
            razao = registradas / elegiveis
            classificacao = (
                "ENTRADA_DE_FORA"
                if razao > LIMIAR_ENTRADA_DE_FORA
                else "SEM_EVIDENCIA"
            )

            linhas.append(
                {
                    "cod_ibge": cod_ibge,
                    "sexo": sexo,
                    "doses_registradas": int(registradas),
                    "coortes_avaliadas": coortes,
                    "elegiveis_estimados": elegiveis,
                    "razao_registro": razao,
                    "classificacao": classificacao,
                }
            )
    return linhas
