"""
O cálculo de cobertura por coorte de nascimento.

Este módulo é a parte do ETL que foi **reconstruída e provada**: aplicada às
tabelas brutas do snapshot atual, ela reproduz as 58.050 linhas de `cobertura`
com erro máximo de 0,0 — não aproximadamente, exatamente.

## O método, que o próprio snapshot nomeia

A coluna `metodo_calculo` diz `ALOCACAO_PROPORCAO_ESTADUAL_1A_DOSE` em 100% das
linhas. Desdobrado, ele tem três passos:

**1. Alocar.** O TabNet publica doses por município e ano, sem idade. A idade
vem de outro recorte — `doses_uf_ano_idade`, a distribuição etária das doses no
estado. Cada município recebe a distribuição do estado:

    alocado(mun, ano, sexo, idade) = quantidade(mun, ano) × proporcao(SP, ano, idade)

É uma imputação, e ela é a maior fonte de incerteza da base: assume que um
município do interior distribui doses entre 9 e 14 anos na mesma proporção que
a capital. Onde isso for falso, o erro aparece na coorte, não no total.

**2. Acumular por coorte.** A cobertura de uma coorte no ano de referência R
não é a dose daquele ano — é tudo que aquela coorte recebeu desde que entrou no
programa. A coorte nascida em N tinha idade `y − N` no ano `y`:

    doses(mun, R, N, sexo) = Σ  alocado(mun, y, sexo, y−N)
                             y de inicio(sexo) até R, com 9 ≤ y−N ≤ 14

Foi este passo que a engenharia reversa revelou: a razão entre a soma alocada e
a quantidade municipal é **constante** apenas em 2014-F e 2017-M — os primeiros
anos de cada programa, quando ainda não há o que acumular. Em todo ano
posterior ela varia por município, porque cada um acumulou uma história
diferente.

**3. Dividir pelo denominador do ano de referência.** `pop_alvo` é a população
daquela idade naquele ano, não a população da coorte quando nasceu.

## Por que os inícios são diferentes

O programa feminino começa em 2014 e o masculino em 2017. Não é dado faltando —
é política pública que não existia. A base bruta tem 223 linhas de `HPV4_M`
anteriores a 2017, somando 12.062 doses, e a pipeline original **as descarta**:
confirmado porque `qualidade_registro.doses_registradas` só bate quando a soma
masculina começa em 2017. Registro anterior ao programa é ruído de digitação,
não vacinação de rotina.
"""

from __future__ import annotations

# Primeiro ano de programa de cada sexo. Ver o cabeçalho: descartar o que vem
# antes é decisão da pipeline original, reproduzida aqui de propósito.
INICIO_DO_PROGRAMA = {"F": 2014, "M": 2017}

# A faixa que a base cobre. O denominador do IBGE no snapshot só existe para
# estas idades, então estender a faixa exige estender a população primeiro.
IDADE_MINIMA = 9
IDADE_MAXIMA = 14


def idades_da_faixa() -> range:
    return range(IDADE_MINIMA, IDADE_MAXIMA + 1)


def coortes_avaliadas(sexo: str, ano_final: int) -> list[int]:
    """Anos de nascimento que passaram pela faixa etária durante o programa.

    Para F (2014–2022) são 14 coortes, de 2000 a 2013; para M (2017–2022) são
    11, de 2003 a 2013. Os dois números batem com `qualidade_registro`.
    """
    anos = set()
    for ano in range(INICIO_DO_PROGRAMA[sexo], ano_final + 1):
        for idade in idades_da_faixa():
            anos.add(ano - idade)
    return sorted(anos)


def por_estado(
    proporcoes: dict[tuple, float],
) -> dict[str | None, dict[tuple[int, str, int], float]]:
    """As proporções por idade, separadas por UF.

    Até 18/09/2026 a série era de um estado só, e a proporção vinha com chave
    `(ano, imunobiológico, idade)`. Com a série nacional, cada município aloca a
    dose pela distribuição etária do PRÓPRIO estado, e a chave ganha a UF na
    frente. Os dois formatos continuam valendo: o antigo vira o estado `None`,
    que serve a qualquer município — é assim que a reconstrução a partir do
    snapshot paulista segue reproduzindo São Paulo sem mudar uma linha.
    """
    if not proporcoes:
        return {}
    if len(next(iter(proporcoes))) == 3:
        return {None: proporcoes}
    estados: dict[str | None, dict[tuple[int, str, int], float]] = {}
    for (uf, ano, imuno, idade), valor in proporcoes.items():
        estados.setdefault(uf, {})[(ano, imuno, idade)] = valor
    return estados


def alocar(
    doses_municipais: dict[tuple[int, int, str], float],
    proporcoes_estaduais: dict[tuple[int, str, int], float],
    cod_ibge: int,
    ano: int,
    sexo: str,
    idade: int,
) -> float:
    """Passo 1: a dose municipal do ano, repartida pela idade segundo o estado."""
    quantidade = doses_municipais.get((cod_ibge, ano, f"HPV4_{sexo}"))
    proporcao = proporcoes_estaduais.get((ano, f"HPV4_{sexo}", idade))
    if quantidade is None or proporcao is None:
        # Ausência é zero DOSE, não zero cobertura: a linha de cobertura só
        # existe se o denominador existir, e isso é decidido em `cobertura.py`.
        return 0.0
    return quantidade * proporcao


def doses_acumuladas(
    doses_municipais: dict[tuple[int, int, str], float],
    proporcoes_estaduais: dict[tuple[int, str, int], float],
    cod_ibge: int,
    ano_referencia: int,
    ano_nascimento: int,
    sexo: str,
) -> float:
    """Passo 2: tudo que a coorte recebeu enquanto esteve na faixa etária."""
    total = 0.0
    for ano in range(INICIO_DO_PROGRAMA[sexo], ano_referencia + 1):
        idade = ano - ano_nascimento
        if IDADE_MINIMA <= idade <= IDADE_MAXIMA:
            total += alocar(
                doses_municipais, proporcoes_estaduais, cod_ibge, ano, sexo, idade
            )
    return total


def regime_do_ano(ano: int) -> str:
    """`INTRODUCAO` até 2016, `DUAS_DOSES` de 2017 em diante.

    Reproduz o que está no snapshot: as 11.610 linhas de `INTRODUCAO` são
    exatamente as de sexo F entre 2014 e 2016 — os anos em que o programa era
    só feminino. O rótulo descreve o REGIME VACINAL vigente, e é por isso que
    ele muda em 2017, quando o esquema de duas doses se consolida para os dois
    sexos.

    Nota para quem for estender: o regime de DOSE ÚNICA, vigente desde 2024,
    ainda não tem linha nesta base. A coluna já existe para recebê-lo.
    """
    return "INTRODUCAO" if ano <= 2016 else "DUAS_DOSES"
