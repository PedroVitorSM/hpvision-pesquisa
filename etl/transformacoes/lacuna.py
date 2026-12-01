"""
`lacuna_vacinal` — quantas pessoas ainda faltam vacinar, com margem declarada.

Esta é a tabela que o produto existe para produzir. As outras respondem "qual é
a cobertura"; esta responde **"quantas pessoas"**, que é a forma que vira plano
de campanha.

## A decisão de projeto que muda tudo: a faixa vem antes da coorte

A base tem duas granularidades, e elas NÃO têm a mesma confiabilidade.

A cobertura por coorte depende do passo de **alocação**: a dose municipal é
repartida entre as idades 9 a 14 usando a proporção etária do ESTADO. Assumir
que um município de 3 mil habitantes reparte doses como a capital é a maior
fonte de incerteza da base — e ela cai inteira sobre a coorte.

Somando as seis idades, **esse erro se cancela**: a soma das proporções é 0,96
a 0,99, então o que a alocação decide é apenas como repartir dentro da faixa,
não quanto entra nela. O resíduo (1 − Σproporção) é a fração das doses do
estado aplicada fora de 9–14, e é conhecida ano a ano.

Por isso a linha de faixa (`faixa='9_14'`, `coorte_nascimento IS NULL`) é o
número que o produto deve mostrar, e a linha por coorte existe para quem for
planejar por série escolar — carregando a imputação, que a `confiabilidade`
declara.

## Separar as duas causas de cobertura acima de 100%

É a única coisa que este projeto faz e nenhum painel oficial faz.

- **Entrada de fora**: o município registrou dose de quem mora em outro lugar.
  Não falta ninguém ali; o denominador é que não conta quem se vacinou sem
  morar no município. `qualidade_registro` já identifica esses casos.
- **Denominador errado**: a projeção populacional subestima o município. Aí a
  cobertura real é menor que a publicada, e pode faltar gente.

Onde a classificação é `ENTRADA_DE_FORA`, o excedente vai para
`excesso_registro` e **não** é descontado de `faltam_est` como se fossem
pessoas vacinadas. E `faltam_est` fica `NULL`: separar as duas causas exige o
município de residência do vacinado, que a base de 2014–2022 não tem — ela vem
do TabNet, que é agregado. O microdado da RNDS tem
(`co_municipio_paciente` × `co_municipio_estabelecimento`), e é por isso que a
série de 2023 em diante muda o que este cálculo consegue afirmar.

## A margem é convenção declarada, não intervalo estimado

`faltam_min` e `faltam_max` NÃO saem de um modelo estatístico — não há amostra
de onde estimá-los. Eles saem do próprio classificador: o limiar de 1,1 encoda
a afirmação de que **10% de erro de denominador é tolerável**. A margem usa
exatamente essa tolerância, e nada além dela.

Isto está escrito aqui porque a alternativa — um intervalo de aparência
estatística sem amostra atrás — seria número inventado com cara de rigor, que é
o defeito que este projeto existe para combater.

**Confirmado com o responsável pelo produto em 26/08/2026**, depois de a
alternativa (adotar uma referência do PNI, se houvesse outra) ser colocada.
Registrado aqui para que a próxima pessoa saiba que os 10% foram revistos e
mantidos, e não um valor provisório que ninguém olhou. Trocar exige trocar
junto o limiar de `qualidade.LIMIAR_ENTRADA_DE_FORA`: os dois são a mesma
afirmação sobre erro de denominador, dita em dois lugares.
"""

from __future__ import annotations

from datetime import datetime, timezone

METODO = "LACUNA_FAIXA_COM_SEPARACAO_DE_REGISTRO_1.0.0"

FAIXA_9_14 = "9_14"
FAIXA_15_19 = "15_19"

# A mesma tolerância que `qualidade.LIMIAR_ENTRADA_DE_FORA` encoda. Ver o
# cabeçalho: a margem é essa convenção, não um intervalo de confiança.
TOLERANCIA_DENOMINADOR = 0.10

ALTA = "ALTA"
MEDIA = "MEDIA"
BAIXA = "BAIXA"
INDETERMINADA = "INDETERMINADA"

# Ano de censo: o denominador não é interpolado, então não carrega o erro da
# interpolação. Ver `fontes/ibge.py` — o método da interpolação original nem
# sequer está registrado na base.
ANOS_DE_CENSO = {2022}


def _confiabilidade(
    classificacao: str, cobertura_pct: float | None, ano: int, por_coorte: bool
) -> str:
    """O quanto se pode afirmar sobre esta linha.

    ## A regra que a primeira versão errou

    A tentação é: `ENTRADA_DE_FORA` ⇒ `INDETERMINADA`, ponto. Aplicada aos
    números de 2022, ela marcou **a capital como "não dá para afirmar" com
    71,9% de cobertura**, e Areias com 11,1%. Isso é absurdo na tela e absurdo
    no território: um município a 11% obviamente tem gente faltando.

    O erro é de escopo. `qualidade_registro` classifica o município pela série
    **inteira de 2014 a 2022**, acumulada. Quem registrou dose de não residente
    em 2015 não está necessariamente registrando em 2022 — e, acima de tudo,
    entrada de fora **infla o numerador**. Numerador inflado com cobertura
    ainda abaixo de 100% significa que a lacuna real é MAIOR que a medida, não
    desconhecida. `faltam_est` vira piso, e o piso é afirmável.

    A indeterminação verdadeira é outra: cobertura **acima de 100%** com
    entrada de fora. Aí não se sabe sequer o sinal do erro, porque as duas
    causas empurram para lados opostos.
    """
    acima_de_100 = cobertura_pct is not None and cobertura_pct > 100

    if acima_de_100 and classificacao == "ENTRADA_DE_FORA":
        # As duas causas se sobrepõem e nenhuma domina. Único caso sem resposta.
        return INDETERMINADA
    if acima_de_100:
        # Sem entrada de fora detectada e ainda assim acima de 100: sobra o
        # denominador como explicação, e ele é justamente o que se usaria para
        # calcular a lacuna.
        return BAIXA
    if classificacao == "ENTRADA_DE_FORA":
        # Afirmável como PISO: parte das doses contadas foi em não residente,
        # então falta pelo menos o que a conta mostra.
        return BAIXA
    if por_coorte:
        # Carrega a imputação da alocação etária inteira. Ver o cabeçalho.
        return MEDIA
    return ALTA if ano in ANOS_DE_CENSO else MEDIA


def calcular(
    cobertura: list[dict],
    qualidade: dict[tuple[int, str], dict],
    residuo_fora_da_faixa: dict[tuple, float],
    incluir_coortes: bool = True,
    uf_de: dict[int, str] | None = None,
) -> list[dict]:
    """Uma linha por (município, ano, sexo, faixa) e, opcionalmente, por coorte.

    `cobertura` são as linhas por coorte já calculadas.
    `qualidade` é `qualidade_registro` indexada por (cod_ibge, sexo).
    `residuo_fora_da_faixa` é `1 − Σproporção(9..14)` por (ano, sexo): a fração
    das doses do estado aplicada fora da faixa naquele ano.
    """
    calculado_em = datetime.now(timezone.utc).isoformat(timespec="seconds")
    linhas: list[dict] = []

    def residuo(cod_ibge: int, ano: int, sexo: str) -> float:
        # Com `uf_de`, o resíduo é do estado do município — a série nacional.
        # Sem ele, é o de um estado só, com chave (ano, sexo), como sempre foi.
        if uf_de is None:
            return residuo_fora_da_faixa.get((ano, sexo), 0.0)
        return residuo_fora_da_faixa.get((uf_de.get(cod_ibge), ano, sexo), 0.0)

    # Agrega as coortes numa linha por faixa. É esta a linha que o produto usa.
    faixas: dict[tuple[int, int, str], dict] = {}
    for c in cobertura:
        chave = (c["cod_ibge"], c["ano_referencia"], c["sexo"])
        alvo = faixas.setdefault(chave, {"pop": 0.0, "vac": 0.0})
        alvo["pop"] += c["pop_alvo"]
        alvo["vac"] += c["doses_estimadas"]

    for (cod_ibge, ano, sexo), soma in sorted(faixas.items()):
        linhas.append(
            _montar(
                cod_ibge, ano, None, sexo, FAIXA_9_14,
                soma["pop"], soma["vac"],
                qualidade.get((cod_ibge, sexo), {}),
                residuo(cod_ibge, ano, sexo),
                calculado_em, por_coorte=False,
            )
        )

    if incluir_coortes:
        for c in cobertura:
            linhas.append(
                _montar(
                    c["cod_ibge"], c["ano_referencia"], c["ano_nascimento"], c["sexo"],
                    FAIXA_9_14, c["pop_alvo"], c["doses_estimadas"],
                    qualidade.get((c["cod_ibge"], c["sexo"]), {}),
                    residuo(c["cod_ibge"], c["ano_referencia"], c["sexo"]),
                    calculado_em, por_coorte=True,
                )
            )

    return linhas


def _montar(
    cod_ibge: int, ano: int, coorte: int | None, sexo: str, faixa: str,
    pop_alvo: float | None, vacinados: float | None,
    qualidade_linha: dict, residuo: float, calculado_em: str, por_coorte: bool,
) -> dict:
    classificacao = qualidade_linha.get("classificacao", "SEM_EVIDENCIA")

    # INVARIANTE: termo ausente propaga ausência. Nunca zero, nunca um valor
    # plausível preenchido por conveniência.
    if pop_alvo is None or vacinados is None or pop_alvo <= 0:
        return {
            "cod_ibge": cod_ibge, "ano_referencia": ano, "coorte_nascimento": coorte,
            "sexo": sexo, "faixa": faixa,
            "pop_alvo": None if pop_alvo is None else int(round(pop_alvo)),
            "vacinados_est": None if vacinados is None else int(round(vacinados)),
            "faltam_est": None, "faltam_min": None, "faltam_max": None,
            "excesso_registro": None, "confiabilidade": INDETERMINADA,
            "metodo_calculo": METODO, "calculado_em": calculado_em,
        }

    cobertura_pct = 100.0 * vacinados / pop_alvo
    confiabilidade = _confiabilidade(classificacao, cobertura_pct, ano, por_coorte)
    excedente = max(0.0, vacinados - pop_alvo)

    excesso_registro = int(round(excedente))

    # Quanto do numerador é morador daqui.
    #
    # `razao_registro` mede doses contra elegíveis ao longo de toda a série.
    # Acima de 1, o excedente é dose que o município registrou e não tinha
    # população para receber — na leitura de `ENTRADA_DE_FORA`, dose de não
    # residente. Então `1/razao` é a fração do numerador que se pode atribuir a
    # morador, e ela dá o PISO de residentes vacinados.
    #
    # Não é estimativa de quantos vieram de fora: é o limite inferior que a
    # própria medida de qualidade já sustenta.
    razao = qualidade_linha.get("razao_registro")
    fracao_residente = 1.0
    if classificacao == "ENTRADA_DE_FORA" and razao and razao > 1:
        fracao_residente = 1.0 / razao
    vacinados_piso = vacinados * fracao_residente

    if confiabilidade == INDETERMINADA:
        # Acima de 100% E com entrada de fora: as duas causas empurram para
        # lados opostos e nenhuma domina. Um ponto central aqui seria escolher
        # uma das hipóteses e apresentá-la como fato.
        faltam_est = None
        faltam_min = 0
        faltam_max = int(round(max(0.0, pop_alvo * (1 + TOLERANCIA_DENOMINADOR) - vacinados_piso)))
    else:
        faltam = max(0.0, pop_alvo - vacinados)
        faltam_est = int(round(faltam))
        # Piso: se o denominador estiver superestimado na tolerância, faltam menos.
        faltam_min = int(round(max(0.0, pop_alvo * (1 - TOLERANCIA_DENOMINADOR) - vacinados)))
        # Teto: denominador subestimado na tolerância, contra o piso de
        # residentes vacinados — e descontando as doses do estado aplicadas
        # fora da faixa, que podem pertencer a ela.
        teto = pop_alvo * (1 + TOLERANCIA_DENOMINADOR) - vacinados_piso * (1 - residuo)
        faltam_max = int(round(max(float(faltam_est), teto)))

    return {
        "cod_ibge": cod_ibge, "ano_referencia": ano, "coorte_nascimento": coorte,
        "sexo": sexo, "faixa": faixa,
        "pop_alvo": int(round(pop_alvo)),
        "vacinados_est": int(round(vacinados)),
        "faltam_est": faltam_est,
        "faltam_min": faltam_min,
        "faltam_max": faltam_max,
        "excesso_registro": excesso_registro,
        "confiabilidade": confiabilidade,
        "metodo_calculo": METODO,
        "calculado_em": calculado_em,
    }
