"""
Fonte: microdado do PNI (RNDS) — a série de 2023 em diante.

## Por que esta fonte, e não a API

O Ministério publica os mesmos dados por dois caminhos, e só um serve:

- **API REST** (`apidadosabertos.saude.gov.br/vacinacao/doses-aplicadas-pni-<ano>`):
  os endpoints de 2024, 2025 e 2026 aceitam **apenas** `limit` (máximo 1000) e
  `offset`. Testei `uf_paciente`, `sigla_uf_paciente`, `uf_estabelecimento`,
  `codigo_vacina` e `codigo_municipio_paciente`: **todos são ignorados** — a
  resposta volta idêntica, com as mesmas UFs e as mesmas vacinas. Paginar o
  Brasil inteiro de mil em mil para achar HPV em São Paulo não é caminho.
- **Arquivo mensal** (`ckan.saude.gov.br/PNI/csv/vacinacao_<mes>_<ano>_csv.zip`):
  1,8 GB comprimido por mês, mas contém tudo e permite filtrar.

Então: baixar em fluxo, inflar em pedaços, **descartar 99,3% das linhas antes de
tocar o disco**, e guardar só HPV com residência em SP. Em nenhum momento o
arquivo inteiro existe na máquina.

## O que sobra depois do filtro

Na amostra de janeiro/2025, de 20.902 registros: 666 são HPV (3,2%) e 155 têm
residência em SP (0,74% do total). Um mês nacional de ~10 milhões de doses
deve render algo na casa de 70 mil linhas — quatro ordens de grandeza menos.

## Por que guardar linha a linha, e não já agregado

Duas medidas do produto exigem o registro individual:

1. **Pessoas, não doses.** `co_paciente` é um hash estável, e sem ele a mesma
   pessoa com duas doses vira duas pessoas vacinadas. Agregar antes de
   deduplicar destrói a informação para sempre.
2. **Residência contra aplicação.** `co_municipio_paciente` e
   `co_municipio_estabelecimento` divergem em 14,2% das linhas da amostra. É
   exatamente essa divergência que separa "erro de registro" de "pessoa que
   falta vacinar" — o núcleo do produto. Um agregado por município de aplicação
   apagaria a distinção.
"""

from __future__ import annotations

import argparse
import csv
import gzip
import io
import sys
import urllib.request
import zlib
from pathlib import Path

URL_MENSAL = "https://s3.sa-east-1.amazonaws.com/ckan.saude.gov.br/PNI/csv/vacinacao_{mes}_{ano}_csv.zip"

MESES = ("jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez")

# Códigos de HPV em `co_vacina`, levantados do próprio arquivo:
# 67 = HPV4 (quadrivalente), 93 = HPV9 (nonavalente), 68 = HPV2-2 (bivalente).
# O filtro usa o CÓDIGO e não a sigla porque a sigla é texto livre e já mudou
# de forma entre o TabNet (`HPV4_F`/`HPV4_M`) e a RNDS (`HPV4` + sexo à parte).
CODIGOS_HPV = {"67", "93", "68"}

# `None` e o Brasil inteiro. Era `"SP"` fixo, e esse literal e a unica razao
# pela qual 26 unidades da federacao ficaram sem numerador: o extrato no disco
# foi filtrado na INGESTAO, e nao na consulta — filtrar cedo demais joga fora
# dado que nao volta sem re-baixar tudo. Quem quiser um estado so pede `--uf`.
UF_ALVO: str | None = None

# O que sobrevive ao filtro. Tudo que o cálculo de lacuna precisa, e nada mais.
COLUNAS_GUARDADAS = (
    "co_paciente",
    "tp_sexo_paciente",
    "co_municipio_paciente",
    "co_municipio_estabelecimento",
    "sg_uf_paciente",
    "nu_idade_paciente",
    "dt_vacina",
    "co_vacina",
    "sg_imunobiologico",
    "co_dose_vacina",
    "ds_tipo_dose",
    "co_estrategia_vacinacao",
    "no_estrategia",
    # ---------------------------------------------------- o estabelecimento
    #
    # Estas cinco colunas sao o unico motivo de re-baixar a serie inteira: o
    # extrato v1 as descartou, e sem elas nao existe tela de unidade. O CNES e
    # a chave; o resto e o que se mostra sobre ela sem uma segunda consulta.
    #
    # `ds_tipo` e `ds_natureza` vem descritos no proprio arquivo, entao guardar
    # o codigo E a descricao evita depender de uma tabela de dominio externa
    # que pode sair do ar — foi o que aconteceu com o TabNet de imunizacoes.
    "co_cnes_estabelecimento",
    "no_razao_social_estabelecimento",
    "co_tipo_estabelecimento",
    "ds_tipo_estabelecimento",
    "ds_natureza_estabelecimento",
)

# Versao do EXTRATO, nao da fonte.
#
# O nome do arquivo carrega a versao porque a retomada e por existencia: sem
# ela, `baixar_mes` olharia o extrato v1 no disco, diria "ja existe" e pularia
# — e a serie inteira ficaria para sempre sem as colunas novas, sem erro
# nenhum para avisar. Com a versao no nome, os v1 continuam validos enquanto
# os v2 chegam, e a virada e atomica: acontece quando o ultimo mes fecha.
VERSAO_EXTRATO = "v2"

# O arquivo vem em cp1252, não UTF-8: decodificar como UTF-8 devolve "1� Dose".
CODIFICACAO = "cp1252"

PEDACO = 1 << 20  # 1 MiB por leitura de rede


class DownloadTruncado(RuntimeError):
    """A conexão caiu no meio e o arquivo chegou incompleto.

    ## Por que isto precisa ser um erro, e barulhento

    Sem esta guarda, um fluxo interrompido vira extrato VÁLIDO e incompleto:
    o CSV que sai tem cabeçalho, tem linhas bem formadas, abre sem reclamar —
    e falta a maior parte do mês. Pior, a retomada por existência de arquivo
    passa a pular esse mês para sempre, e o buraco nunca mais é notado.

    ## Como esta guarda nasceu, e o que ela provou

    jul/2024 saiu com 864 linhas de São Paulo contra uma mediana de 71.059, e a
    primeira leitura foi "a conexão caiu". Errada. Com a guarda no lugar, o
    mês foi baixado de novo e ela **não disparou**: os bytes recebidos batem
    com o `Content-Length`.

    O arquivo publicado de jul/2024 tinha **22 MiB**, contra 3.086 MiB de junho e
    1.601 MiB de agosto. O download estava completo e fiel — quem estava
    incompleto era a FONTE.

    **E deixou de estar.** Em 28/08/2026 o mesmo mês foi republicado com 1.924
    MiB e rendeu 71.852 linhas de São Paulo, contra as 864 de antes. Buraco na
    origem não é permanente, e é por isso que ele passou a ser detectado por
    medida em vez de anotado em constante — ver `transformacoes.microdado
    .meses_curtos`.

    A guarda fica porque o modo de falha que ela cobre é real e silencioso. Mas
    ela não teria evitado este caso, e confundir os dois manda a próxima pessoa
    depurar a camada errada.
    """


# A lista de meses curtos SAIU daqui, e virou medida.
#
# Ela tinha jul/2024 dentro, com a evidência que eu mesmo levantei: 22 MiB
# contra 3.086 de junho. Era verdade. Em 28/08/2026, ao re-baixar a série para
# as colunas do estabelecimento, o mesmo mês veio com 1.924 MiB e 71.852 linhas
# de São Paulo — contra 864 antes. A fonte republicou o arquivo completo.
#
# A constante teria continuado avisando de um buraco tapado, e um aviso falso
# custa mais que aviso nenhum: ensina quem lê a desconfiar dos verdadeiros.
#
# Quem detecta agora é `transformacoes/microdado.meses_curtos`, comparando cada
# mês com a mediana dos outros — mês que encolhe aparece sozinho, e mês que se
# completa some sozinho.


def _fluxo_de_linhas(url: str, ao_progredir=None):
    """Gera as linhas do CSV de dentro do zip, sem materializar o arquivo.

    O zip do PNI tem uma entrada só, em deflate. Depois do cabeçalho local, o
    resto do fluxo é deflate cru — `zlib.decompressobj(-15)` consome isso
    incrementalmente, do jeito que a rede entrega.

    Ao final, o total baixado é conferido contra o `Content-Length`. É a única
    forma de distinguir "o mês acabou" de "a conexão caiu".
    """
    requisicao = urllib.request.Request(url, headers={"User-Agent": "hpvision-etl/1.0"})
    with urllib.request.urlopen(requisicao, timeout=300) as resposta:
        declarado = resposta.headers.get("Content-Length")
        tamanho_esperado = int(declarado) if declarado and declarado.isdigit() else None
        cabecalho = resposta.read(30)
        if cabecalho[:4] != b"PK\x03\x04":
            raise RuntimeError(f"não é zip: {cabecalho[:4]!r}")
        nlen, elen = int.from_bytes(cabecalho[26:28], "little"), int.from_bytes(cabecalho[28:30], "little")
        extras = resposta.read(nlen + elen)  # nome e extras, que não interessam

        inflador = zlib.decompressobj(-15)
        resto = ""
        baixado = 30 + len(extras)
        while True:
            comprimido = resposta.read(PEDACO)
            if not comprimido:
                break
            baixado += len(comprimido)
            texto = inflador.decompress(comprimido).decode(CODIFICACAO, "replace")
            if not texto:
                continue
            linhas = (resto + texto).split("\n")
            resto = linhas.pop()
            for linha in linhas:
                yield linha
            if ao_progredir:
                ao_progredir(baixado)
        if resto:
            yield resto

        if tamanho_esperado is not None and baixado < tamanho_esperado:
            faltando = tamanho_esperado - baixado
            raise DownloadTruncado(
                f"chegaram {baixado:,} de {tamanho_esperado:,} bytes "
                f"({faltando:,} a menos, {100 * faltando / tamanho_esperado:.1f}%). "
                "O extrato NÃO foi gravado — rode de novo."
            )


def baixar_mes(
    ano: int, mes: str, saida: Path, silencioso: bool = False, uf: str | None = None
) -> dict:
    """Baixa um mês, filtra HPV com residência na UF alvo, grava CSV comprimido.

    Idempotente: se o arquivo de saída já existe, não baixa de novo. É o que
    torna o backfill retomável — um mês que falhou é o único que refaz.
    """
    alvo = uf.upper() if uf else UF_ALVO
    destino = saida / f"hpv_{(alvo or 'br').lower()}_{ano}_{mes}.{VERSAO_EXTRATO}.csv.gz"
    if destino.exists():
        return {"mes": mes, "ano": ano, "estado": "ja_existia", "arquivo": destino}

    saida.mkdir(parents=True, exist_ok=True)
    url = URL_MENSAL.format(mes=mes, ano=ano)
    parcial = destino.with_suffix(".gz.parcial")

    lidas = hpv = guardadas = 0
    cabecalho: list[str] | None = None
    ultimo_aviso = 0

    def progresso(bytes_baixados: int) -> None:
        nonlocal ultimo_aviso
        if silencioso:
            return
        if bytes_baixados - ultimo_aviso >= 200 << 20:  # a cada 200 MiB
            ultimo_aviso = bytes_baixados
            print(
                f"    {bytes_baixados >> 20} MiB | lidas {lidas:,} | HPV {hpv:,} | guardadas {guardadas:,}",
                flush=True,
            )

    try:
        with gzip.open(parcial, "wt", encoding="utf-8", newline="") as arquivo:
            escritor = csv.writer(arquivo, delimiter=";")
            escritor.writerow(COLUNAS_GUARDADAS)

            for linha in _fluxo_de_linhas(url, progresso):
                if cabecalho is None:
                    cabecalho = [c.strip() for c in linha.split(";")]
                    faltando = [c for c in COLUNAS_GUARDADAS if c not in cabecalho]
                    if faltando:
                        parcial.unlink(missing_ok=True)
                        raise RuntimeError(
                            f"o arquivo de {mes}/{ano} não tem as colunas {faltando}. "
                            "O layout mudou — pare e confira antes de ingerir."
                        )
                    indices = [cabecalho.index(c) for c in COLUNAS_GUARDADAS]
                    i_vacina = cabecalho.index("co_vacina")
                    i_uf = cabecalho.index("sg_uf_paciente")
                    continue

                lidas += 1
                campos = linha.split(";")
                if len(campos) != len(cabecalho):
                    # Linha malformada não vira dado. Contada, não adivinhada.
                    continue
                if campos[i_vacina].strip() not in CODIGOS_HPV:
                    continue
                hpv += 1
                if alvo is not None and campos[i_uf].strip().upper() != alvo:
                    continue
                guardadas += 1
                escritor.writerow([campos[i].strip() for i in indices])

    except BaseException:
        # Truncado, interrompido ou qualquer outra falha: o parcial some. Um
        # `.parcial` órfão no disco é confusão futura, e promovê-lo a extrato
        # seria gravar dado incompleto com cara de completo.
        parcial.unlink(missing_ok=True)
        raise

    parcial.replace(destino)
    return {
        "mes": mes,
        "ano": ano,
        "estado": "baixado",
        "arquivo": destino,
        "linhas_lidas": lidas,
        "linhas_hpv": hpv,
        "linhas_guardadas": guardadas,
        "bytes_no_disco": destino.stat().st_size,
    }


def main() -> int:
    p = argparse.ArgumentParser(description="Ingere microdado do PNI, filtrado em fluxo.")
    p.add_argument("--ano", type=int, required=True)
    p.add_argument("--mes", choices=MESES, help="omitido = o ano inteiro")
    p.add_argument("--saida", type=Path, default=Path("data/bruto/pni"))
    p.add_argument("--silencioso", action="store_true")
    p.add_argument("--uf", help="sigla para filtrar; omitido = Brasil inteiro")
    args = p.parse_args()

    meses = [args.mes] if args.mes else list(MESES)
    for mes in meses:
        print(f"  {mes}/{args.ano} …", flush=True)
        try:
            r = baixar_mes(args.ano, mes, args.saida, args.silencioso, args.uf)
        except Exception as erro:  # noqa: BLE001 — um mês ausente não derruba o backfill
            print(f"    FALHOU: {erro}", flush=True)
            continue
        if r["estado"] == "ja_existia":
            print("    já existia, pulado", flush=True)
        else:
            print(
                f"    lidas {r['linhas_lidas']:,} | HPV {r['linhas_hpv']:,} | "
                f"guardadas {r['linhas_guardadas']:,} | {r['bytes_no_disco']:,} bytes",
                flush=True,
            )
    return 0


if __name__ == "__main__":
    sys.exit(main())
