"""
Fonte: IBGE — municípios e denominador populacional.

Estado em 26/08/2026: **no ar e verificado**. Ao contrário do TabNet, as duas
chamadas abaixo foram executadas contra o servidor real e devolveram o que a
base precisa.

## O que foi confirmado por execução

- `localidades/estados/35/municipios` devolve **exatamente 645** municípios,
  com código de 7 dígitos, nome e região imediata — as três colunas que
  `municipio` guarda além da geometria.
- O agregado SIDRA **9514** (Censo 2022) serve população por município, sexo e
  **idade simples**. A classificação 287 tem categoria própria para cada ano de
  idade: `9 anos` = 6566 … `14 anos` = 6571, e segue por `15 anos` = 6572 até
  `19 anos` = 6576.

O segundo ponto é o que destrava a faixa de 15 a 19: o denominador da campanha
de resgate existe na fonte pública e não precisa ser estimado.

## O denominador de 2014 a 2021 (`ESTIMATIVA_INTERPOLADA_CENSO2010_2022`)

Só 2022 é contagem direta (`CENSO_2022`). De 2014 a 2021 a população é uma
**estimativa dupla**, a mesma que `api/src/fontes.ts` declara:

    pop(mun, ano, sexo, idade) = total(mun, ano) × fatia(mun, ano, sexo, idade)

- `total(mun, ano)`: a estimativa anual de população do IBGE para o município
  inteiro (SIDRA, tabela 6579). Já é projeção do IBGE, não contagem.
- `fatia(...)`: a proporção daquele sexo e idade na população do município,
  **interpolada em linha reta** entre o Censo 2010 e o Censo 2022, ano a ano.

Exemplo conferido em 16/11/2026, meninos de 9 anos em Adamantina (3500105),
2017: total de 35.139 × fatia de 0,557% = 195,69, que é o valor da base. Nos
anos de 2014 a 2021 a fatia gravada cai em linha reta e termina exatamente na
do Censo 2022 (175 de 34.687 = 0,5045%).

O método foi reconstruído antes de a série virar nacional: em 18/09/2026 o
cálculo do Brasil (`nosso/etl/build_populacao_nacional.py`, ver
`fontes/nacional.py`) reproduziu as 61.920 populações paulistas com diferença
zero. Esse script ficou fora do repositório; por isso o denominador histórico
continua vindo da base gravada, e não de um recálculo aqui.
"""

from __future__ import annotations

import json
import urllib.request

TEMPO_LIMITE = 120

URL_MUNICIPIOS = "https://servicodados.ibge.gov.br/api/v1/localidades/estados/{uf}/municipios"
URL_SIDRA = (
    "https://apisidra.ibge.gov.br/values/t/9514/n6/{municipios}/v/93/p/{ano}"
    "/c2/{sexo}/c287/{idades}/c286/113635"
)

# Códigos de idade simples na classificação 287 do SIDRA. 9 anos = 6566, e
# cada ano seguinte é o código seguinte — confirmado até 19 anos.
CODIGO_IDADE_9_ANOS = 6566
IDADE_DO_CODIGO_BASE = 9

# Classificação 2 (Sexo): 4 = Homens, 5 = Mulheres, 6794 = Total.
SEXO_SIDRA = {"M": 4, "F": 5}


def codigo_da_idade(idade: int) -> int:
    return CODIGO_IDADE_9_ANOS + (idade - IDADE_DO_CODIGO_BASE)


def _ler(resposta) -> str:
    """Le o corpo, descomprimindo quando vier comprimido.

    O `servicodados.ibge.gov.br` responde **gzip mesmo sem `Accept-Encoding`
    pedindo**, e `urllib` nao descomprime sozinho. O sintoma era um
    `UnicodeDecodeError` no byte 0x8b — a assinatura do gzip — que o chamador
    interpretava como "fonte fora do ar". Fonte no ar reportada como fora e o
    pior tipo de falso: manda depurar a rede quando o defeito e do leitor.
    """
    bruto = resposta.read()
    codificacao = (resposta.headers.get("Content-Encoding") or "").lower()
    if codificacao == "gzip" or bruto.startswith(bytes([0x1F, 0x8B])):
        import gzip as _gzip

        bruto = _gzip.decompress(bruto)
    elif codificacao == "deflate":
        import zlib as _zlib

        bruto = _zlib.decompress(bruto)
    return bruto.decode("utf-8")


def _buscar(url: str):
    requisicao = urllib.request.Request(url, headers={"User-Agent": "hpvision-etl/1.0"})
    with urllib.request.urlopen(requisicao, timeout=TEMPO_LIMITE) as resposta:
        return json.loads(_ler(resposta))


def baixar_municipios(uf: int = 35) -> list[dict]:
    """Os municípios da UF, com código de 7 dígitos e região imediata.

    `uf=35` é São Paulo. O retorno traz `regiao-imediata` aninhada; o nome da
    região intermediária vem dentro dela.
    """
    brutos = _buscar(URL_MUNICIPIOS.format(uf=uf))
    municipios = []
    for m in brutos:
        imediata = m.get("regiao-imediata") or {}
        intermediaria = imediata.get("regiao-intermediaria") or {}
        municipios.append(
            {
                "cod_ibge": int(m["id"]),
                "nome": m["nome"],
                "uf": "SP" if uf == 35 else str(uf),
                "regiao_imediata": imediata.get("nome"),
                "regiao_intermediaria": intermediaria.get("nome"),
            }
        )
    return municipios


def baixar_populacao_censo(
    codigos_ibge: list[int], ano: int, idades: range, sexo: str
) -> dict[tuple[int, int, str, int], float]:
    """População do Censo por município, idade simples e sexo.

    O SIDRA aceita muitos municípios por chamada, mas não os 645 de uma vez com
    seis idades — quem for usar em produção precisa lotear. A função não faz
    isso sozinha de propósito: lotear escondido transforma um erro de limite em
    lentidão inexplicada.
    """
    url = URL_SIDRA.format(
        municipios=",".join(str(c) for c in codigos_ibge),
        ano=ano,
        sexo=SEXO_SIDRA[sexo],
        idades=",".join(str(codigo_da_idade(i)) for i in idades),
    )
    linhas = _buscar(url)
    resultado: dict[tuple[int, int, str, int], float] = {}
    # A primeira linha do SIDRA é o cabeçalho descritivo, não dado.
    for linha in linhas[1:]:
        valor = linha.get("V")
        if valor in (None, "-", "..", "...", "X"):
            # Valor suprimido pelo IBGE é ausência declarada, não zero.
            continue
        idade = IDADE_DO_CODIGO_BASE + (int(linha["D5C"]) - CODIGO_IDADE_9_ANOS)
        resultado[(int(linha["D1C"]), ano, sexo, idade)] = float(valor)
    return resultado


def interpolar_entre_censos(
    censo_inicial: dict[tuple[int, int, str, int], float],
    censo_final: dict[tuple[int, int, str, int], float],
    ano_inicial: int,
    ano_final: int,
) -> dict[tuple[int, int, str, int], float]:
    """Interpolação LINEAR da CONTAGEM entre dois censos, ano a ano.

    ⚠️ Isto NÃO é o método da base. A `ESTIMATIVA_INTERPOLADA_CENSO2010_2022`
    interpola a FATIA de cada sexo e idade e a multiplica pela estimativa anual
    do município inteiro (ver o cabeçalho deste módulo). Interpolar a contagem
    direto ignora o crescimento que a estimativa anual do IBGE registra, e dá
    números diferentes (Adamantina, meninos de 9 anos, 2014: 203,8 contra 205,9).

    Fica como auxiliar; o denominador de 2014 a 2021 vem da base gravada.
    """
    passos = ano_final - ano_inicial
    if passos <= 0:
        raise ValueError("ano_final precisa ser maior que ano_inicial")

    interpolado: dict[tuple[int, int, str, int], float] = {}
    for (cod, _, sexo, idade), valor_final in censo_final.items():
        valor_inicial = censo_inicial.get((cod, ano_inicial, sexo, idade))
        if valor_inicial is None:
            continue
        for passo in range(1, passos):
            fracao = passo / passos
            interpolado[(cod, ano_inicial + passo, sexo, idade)] = (
                valor_inicial + (valor_final - valor_inicial) * fracao
            )
    return interpolado


# Idades que precisam vir do Censo para sustentar 9 a 19 anos entre 2023 e 2026.
#
# Quem tem 9 anos em 2026 tinha 5 em 2022; quem tem 19 em 2023 tinha 18. Então
# a janela do censo é 5 a 19, e dela sai todo o resto por envelhecimento.
IDADE_CENSO_MINIMA = 5
IDADE_CENSO_MAXIMA = 19

# O SIDRA aceita muitos municípios por chamada, mas não os 645 com 15 idades e
# 2 sexos de uma vez. 30 por lote mantém a URL e a resposta em tamanho sadio.
MUNICIPIOS_POR_LOTE = 30


def baixar_censo_2022_por_idade(
    codigos_ibge: list[int], ao_progredir=None
) -> dict[tuple[int, int, str, int], float]:
    """Censo 2022 por município, sexo e idade simples de 5 a 19 anos.

    É o ancoradouro do denominador novo: a última medida populacional que
    existe, e a única que não é estimativa.
    """
    idades = range(IDADE_CENSO_MINIMA, IDADE_CENSO_MAXIMA + 1)
    resultado: dict[tuple[int, int, str, int], float] = {}

    for inicio in range(0, len(codigos_ibge), MUNICIPIOS_POR_LOTE):
        lote = codigos_ibge[inicio : inicio + MUNICIPIOS_POR_LOTE]
        for sexo in ("F", "M"):
            resultado.update(baixar_populacao_censo(lote, 2022, idades, sexo))
        if ao_progredir:
            ao_progredir(min(inicio + MUNICIPIOS_POR_LOTE, len(codigos_ibge)), len(codigos_ibge))

    return resultado


def envelhecer_coortes(
    censo: dict[tuple[int, int, str, int], float],
    ano_censo: int,
    anos_alvo: range,
    idades_alvo: range,
) -> dict[tuple[int, int, str, int], float]:
    """Projeta o denominador para depois do censo, envelhecendo cada coorte.

    Quem tinha 9 anos em 2022 tem 13 em 2026 — é a mesma gente, quatro anos
    mais velha. Nesta faixa a mortalidade é desprezível, então o que sobra como
    fonte de erro é migração.

    ## Por que NÃO reescalono pelo total do município

    Havia a opção de multiplicar cada coorte pela razão entre a estimativa
    municipal do ano e o censo. Duas razões para não fazer:

    1. **O dado não cobre a janela.** A tabela 6579 do IBGE tem estimativas
       municipais até 2025 e NÃO tem 2022 nem 2023 (anos de censo saem da
       série). Aplicar o ajuste em 2024–2025 e não em 2023 e 2026 criaria
       degraus artificiais na série — pior do que não ajustar.
    2. **Medi o tamanho do problema, e ele cabe na margem.** Entre 2024 e 2025,
       a deriva populacional mediana dos 645 municípios de São Paulo é de
       **+0,138% ao ano** — cerca de +0,55% em quatro anos. Apenas **2**
       municípios derivam rápido o bastante para estourar, em quatro anos, os
       10% de tolerância que a lacuna já declara.

    O rótulo da fonte muda para `ESTIMATIVA_COORTE_CENSO2022`, e não reaproveita
    `ESTIMATIVA_INTERPOLADA_CENSO2010_2022`: são métodos diferentes, e colapsar
    os dois num rótulo só apagaria a diferença que decide o quanto se afirma.
    """
    projetado: dict[tuple[int, int, str, int], float] = {}
    for ano in anos_alvo:
        passos = ano - ano_censo
        if passos < 0:
            raise ValueError("esta projeção só anda para a frente")
        for (cod, ano_origem, sexo, idade), quantidade in censo.items():
            if ano_origem != ano_censo:
                continue
            idade_no_alvo = idade + passos
            if idade_no_alvo not in idades_alvo:
                continue
            projetado[(cod, ano, sexo, idade_no_alvo)] = quantidade
    return projetado
