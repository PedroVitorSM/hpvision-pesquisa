"""
Fonte: TabNet DATASUS — doses aplicadas de HPV, 2014–2022.

## Está no ar — e esteve o tempo todo

Até 18/09/2026 este módulo levantava `FonteIndisponivel` nas duas funções de
download, com a justificativa de que a base de imunizações tinha sido retirada
do TabNet. Era falso. O TabNet do PNI mudou de endereço ANTES da extração de
13/08/2026, e as reconferências testaram só o endereço morto:

    MORTO   deftohtm.exe?pni/cnv/dpnibr.def     "Arquivo DEF não encontrado"
    VIVO    dhdat.exe?bd_pni/dpnibr.def          formulário
            webtabx.exe?bd_pni/dpnibr.def        submissão, devolve CSV

O endereço morto responde HTTP 200, com o erro no corpo — por isso olhar o
status confirmava o que se queria ouvir. Em 18/09 a consulta foi refeita pelo
endereço vivo e devolveu os MESMOS números da base (ver
`nosso/evidencia/tabnet-2026-09-18/`).

A página oficial de Imunizações continua sem nenhum link para o TabNet, e com o
aviso de revisão. Removeram a porta da frente; o serviço atende.

## O que este módulo baixa

As duas tabelas que a série 2014–2022 consome, agora para o BRASIL:

- `baixar_doses_municipais` — município × ano, primeira dose, HPV feminino (93)
  e masculino (94). É `doses_municipio_ano`.
- `baixar_proporcoes_estaduais` — UF × faixa etária, por ano e por
  imunobiológico. É `doses_uf_ano_idade`: a fração das doses de cada estado
  aplicada em cada idade, que aloca a dose municipal na coorte certa. O TabNet
  não cruza município com idade — o servidor trava —, e a proporção do ESTADO
  é a aproximação que a série inteira usa desde agosto.

A extração de agosto filtrou São Paulo. A fonte nunca foi limitada a ele: a
série é paulista por escolha daquela consulta, e estas funções não filtram.

## As armadilhas, todas já pagas uma vez

- **latin1.** Os campos do formulário têm acento (`SUnidade da Federação`) e o
  servidor espera ISO-8859-1. Em UTF-8 ele não reconhece o filtro e devolve o
  Brasil inteiro — sem erro. O corpo do POST é montado à mão por isso.
- **Os nomes dos filtros são lidos do formulário**, e não escritos aqui: são 19
  campos com acento, e uma lista fixa envelhece calada no dia em que o DATASUS
  acrescentar um.
- **CSV efêmero.** Cada consulta gera `csv/dpnibrXXXX.csv`, válido só naquela
  sessão. O bruto é gravado em disco no ato — ele é a procedência.
- **Linhas que não são município.** O TabNet devolve "Município ignorado" e a
  linha de total. Elas não entram, mas as doses delas são CONTADAS e
  devolvidas: dose descartada em silêncio é o defeito que este projeto combate.
"""

from __future__ import annotations

import csv
import html
import io
import re
import time
import urllib.request
from pathlib import Path
from urllib.parse import quote


class FonteIndisponivel(RuntimeError):
    """A fonte existe, está documentada, e não respondeu agora.

    Distinta de erro de programação: quem captura isto sabe que o ETL está
    correto e o mundo é que mudou — ou que a rede caiu no meio.
    """


FORMULARIO = "http://tabnet.datasus.gov.br/cgi/dhdat.exe?bd_pni/dpnibr.def"
SUBMISSAO = "http://tabnet.datasus.gov.br/cgi/webtabx.exe?bd_pni/dpnibr.def"
RAIZ_CSV = "http://tabnet.datasus.gov.br/cgi/"
TODAS = "TODAS_AS_CATEGORIAS__"

LINHA_MUNICIPIO = (
    "Município|CONCAT(CONCAT(DISSEMINACAO.TB_TBN_MUNICIPIO.CO_MUNICIPIO, ' '), "
    "DISSEMINACAO.TB_TBN_MUNICIPIO.NO_MUNICIPIO)  where FATO.CO_MUNICIPIO= "
    "DISSEMINACAO.TB_TBN_MUNICIPIO.CO_MUNICIPIO"
)
LINHA_UF = "Unidade da Federação|FATO.CO_UF|1|territorio\\br_uf.cnv"
COLUNA_ANO = "Ano|CO_ANO|1|BD_pni\\CNV\\ANO.CNV"
COLUNA_FAIXA = "Faixa_Etária|FATO.CO_FX_ETARIA|1|bd_pni\\cnv\\FXET.CNV"
PRIMEIRA_DOSE = "1ª dose|01,32|2"

# Rótulo na base -> valor do formulário. Os mesmos dois códigos da extração de
# agosto: o 84 ("HPV" genérico) fica fora, e o 93 de 2012 é outro produto — ver
# `nosso/docs/metodologia/validacao-csv-hpv.md`.
IMUNOBIOLOGICOS = {
    "HPV4_F": "HPV Quadrivalente - Feminino|93|2",
    "HPV4_M": "HPV Quadrivalente - Masculino|94|2",
}

# A faixa que a série aloca por coorte.
IDADES = range(9, 15)


def _campos_do_formulario() -> list[str]:
    try:
        with urllib.request.urlopen(FORMULARIO, timeout=180) as resposta:
            documento = resposta.read().decode("latin1")
    except OSError as erro:
        raise FonteIndisponivel(f"o formulário do TabNet não respondeu: {erro}") from erro
    return [
        html.unescape(nome)
        for nome in re.findall(r'<select[^>]*name="([^"]+)"', documento, re.I)
        if nome.startswith("S")
    ]


def _consultar(campos: list[str], linha: str, coluna: str, imuno: str, anos: range,
               tentativas: int = 3) -> str:
    """Uma consulta ao TabNet, devolvida como o CSV que o servidor gera."""
    pares = [("Linha", linha), ("Coluna", coluna), ("Incremento", "Doses_aplicadas|QT_DOSE")]
    for campo in campos:
        if "Imunobiol" in campo:
            pares.append((campo, imuno))
        elif campo == "SDose":
            pares.append((campo, PRIMEIRA_DOSE))
        else:
            pares.append((campo, TODAS))
    pares += [("nomedef", "bd_pni/dpnibr.def"), ("grafico", "")]
    pares += [("PAno", f"{ano}|{ano}|4") for ano in anos]
    corpo = "&".join(
        f"{quote(k.encode('latin1'), safe='')}={quote(v.encode('latin1'), safe='')}" for k, v in pares
    ).encode("ascii")

    ultimo_erro: Exception | None = None
    for tentativa in range(1, tentativas + 1):
        try:
            pedido = urllib.request.Request(
                SUBMISSAO, data=corpo, headers={"Content-Type": "application/x-www-form-urlencoded"}
            )
            with urllib.request.urlopen(pedido, timeout=600) as resposta:
                pagina = resposta.read().decode("latin1")
            if "Traceback" in pagina:
                trecho = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", pagina[pagina.index("Traceback"):]))
                raise FonteIndisponivel(f"o TabNet devolveu erro: {trecho[:240]}")
            link = re.search(r'HREF="?(csv/[\w.]+\.csv)', pagina, re.I)
            if not link:
                raise FonteIndisponivel("a resposta veio sem link de CSV — o formulário mudou?")
            with urllib.request.urlopen(RAIZ_CSV + link.group(1), timeout=300) as resposta:
                return resposta.read().decode("latin1")
        except (OSError, FonteIndisponivel) as erro:
            ultimo_erro = erro
            if tentativa < tentativas:
                time.sleep(10 * tentativa)
    raise FonteIndisponivel(f"TabNet falhou {tentativas} vezes: {ultimo_erro}")


def _linhas(texto_csv: str) -> list[list[str]]:
    return [linha for linha in csv.reader(io.StringIO(texto_csv), delimiter=";") if linha]


def _numero(valor: str) -> float:
    valor = valor.strip()
    return 0.0 if valor in ("", "-") else float(valor)


def baixar_doses_municipais(
    cod_de_seis: dict[int, int],
    anos: range = range(2014, 2023),
    destino_bruto: Path = Path("data/bruto/tabnet/nacional"),
) -> tuple[dict[tuple[int, int, str], float], dict[str, float]]:
    """Baixa município × ano e grava o CSV bruto; devolve o que `ler_…` lê dele.

    Baixar e ler são separados de propósito: o bruto gravado é a procedência, e
    o ETL reconstrói a partir dele sem rede — a consulta só precisa ser refeita
    para conferir se a fonte mudou (ver `nosso/evidencia/tabnet-2026-09-18/`).
    """
    campos = _campos_do_formulario()
    destino_bruto.mkdir(parents=True, exist_ok=True)
    for rotulo, imuno in IMUNOBIOLOGICOS.items():
        texto = _consultar(campos, LINHA_MUNICIPIO, COLUNA_ANO, imuno, anos)
        (destino_bruto / f"{rotulo}_municipio_x_ano.csv").write_text(texto, encoding="utf-8")
    return ler_doses_municipais(destino_bruto, cod_de_seis)


def ler_doses_municipais(
    pasta: Path, cod_de_seis: dict[int, int]
) -> tuple[dict[tuple[int, int, str], float], dict[str, float]]:
    """Doses de primeira dose por (município, ano, imunobiológico), do bruto gravado.

    `cod_de_seis` traduz o código de 6 dígitos do TabNet para o de 7 do IBGE.
    Devolve as doses e, à parte, o total por imunobiológico das linhas que NÃO
    são município (ignorados), para que ninguém as perca de vista.
    """
    doses: dict[tuple[int, int, str], float] = {}
    fora: dict[str, float] = {}
    for rotulo in IMUNOBIOLOGICOS:
        linhas = _linhas((pasta / f"{rotulo}_municipio_x_ano.csv").read_text(encoding="utf-8"))
        cabecalho = [c.strip() for c in linhas[0]]
        colunas_ano = {i: int(c) for i, c in enumerate(cabecalho) if c.isdigit()}
        fora[rotulo] = 0.0
        for linha in linhas[1:]:
            rotulo_linha = linha[0].strip()
            codigo = rotulo_linha.split(" ", 1)[0]
            cod7 = cod_de_seis.get(int(codigo)) if codigo.isdigit() else None
            if cod7 is None:
                if not rotulo_linha.lower().startswith("total"):
                    fora[rotulo] += sum(_numero(linha[i]) for i in colunas_ano)
                continue
            for i, ano in colunas_ano.items():
                doses[(cod7, ano, rotulo)] = _numero(linha[i])
    return doses, fora


def baixar_proporcoes_estaduais(
    sigla_de_codigo_uf: dict[int, str],
    anos: range = range(2014, 2023),
    destino_bruto: Path = Path("data/bruto/tabnet/nacional"),
) -> dict[tuple[str, int, str, int], float]:
    """Baixa UF × faixa etária, uma consulta por (ano, imunobiológico), e grava."""
    campos = _campos_do_formulario()
    destino_bruto.mkdir(parents=True, exist_ok=True)
    for rotulo, imuno in IMUNOBIOLOGICOS.items():
        for ano in anos:
            texto = _consultar(campos, LINHA_UF, COLUNA_FAIXA, imuno, range(ano, ano + 1))
            (destino_bruto / f"{rotulo}_uf_x_faixa_{ano}.csv").write_text(texto, encoding="utf-8")
    return ler_proporcoes_estaduais(destino_bruto, sigla_de_codigo_uf)


def ler_proporcoes_estaduais(
    pasta: Path, sigla_de_codigo_uf: dict[int, str]
) -> dict[tuple[str, int, str, int], float]:
    """A fração das doses de cada estado aplicada em cada idade de 9 a 14.

    A proporção é sobre o TOTAL do estado naquele ano — todas as idades, não só
    9 a 14 —, que é como a extração de agosto a calculou: o que sobra fora da
    faixa é o resíduo que a lacuna usa.
    """
    proporcoes: dict[tuple[str, int, str, int], float] = {}
    for rotulo in IMUNOBIOLOGICOS:
        for arquivo in sorted(pasta.glob(f"{rotulo}_uf_x_faixa_*.csv")):
            ano = int(arquivo.stem.rsplit("_", 1)[1])
            linhas = _linhas(arquivo.read_text(encoding="utf-8"))
            cabecalho = [c.strip() for c in linhas[0]]
            coluna_total = next(i for i, c in enumerate(cabecalho) if c.lower() == "total")
            coluna_idade = {}
            for i, c in enumerate(cabecalho):
                m = re.fullmatch(r"(\d+) anos?", c)
                if m and int(m.group(1)) in IDADES:
                    coluna_idade[i] = int(m.group(1))
            for linha in linhas[1:]:
                codigo = linha[0].strip().split(" ", 1)[0]
                sigla = sigla_de_codigo_uf.get(int(codigo)) if codigo.isdigit() else None
                if sigla is None:
                    continue
                total = _numero(linha[coluna_total])
                if total <= 0:
                    continue
                for i, idade in coluna_idade.items():
                    proporcoes[(sigla, ano, rotulo, idade)] = _numero(linha[i]) / total
    return proporcoes
