"""
Estende a base de 2022 para 2026, com dado CONTADO em vez de imputado.

    python etl/estender_serie.py

## O que muda em relação à série antiga

A série de 2014 a 2022 vem do TabNet, que publica dose por município e ano, sem
idade. Para chegar à coorte, ela **imputa**: reparte a dose municipal entre as
idades usando a proporção etária do estado inteiro. É a maior fonte de
incerteza da base.

De 2023 em diante a fonte é o microdado da RNDS, e cada dose traz idade, sexo,
município de residência e um identificador de pessoa. Então:

- a coorte é **contada**, não estimada;
- a pessoa com duas doses conta **uma** vez (`co_paciente` é hash estável);
- entrada de fora é **medida** (residência contra aplicação), não inferida de
  uma razão agregada.

O `metodo_calculo` muda junto — `CONTAGEM_INDIVIDUAL_RNDS_1.0.0` — porque um
número contado e um imputado não podem carregar o mesmo rótulo.

## O denominador, e por que ele é estimativa declarada

Não existe censo depois de 2022. O denominador de 2023 a 2026 sai do Censo 2022
por **envelhecimento de coorte**: quem tinha 9 anos em 2022 tem 13 em 2026.
Nesta faixa a mortalidade é desprezível; o que sobra é migração.

Medido antes de decidir: a deriva populacional mediana dos 645 municípios entre
2024 e 2025 é de +0,138% ao ano, cerca de +0,55% em quatro anos, e apenas 2
municípios derivariam o bastante para estourar os 10% de tolerância que a
lacuna já declara. Ver `fontes/ibge.py:envelhecer_coortes` para por que o
reescalonamento pelo total municipal foi considerado e recusado.

Rótulo da fonte: `ESTIMATIVA_COORTE_CENSO2022`.

## O que este script NÃO toca

Nada de 2014 a 2022. Os números históricos continuam exatamente como estão —
`validacao.py` segue passando depois de rodar isto.
"""

from __future__ import annotations

import json
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from etl.fontes import ibge  # noqa: E402
from etl.transformacoes import lacuna as tr_lacuna  # noqa: E402
from etl.transformacoes import microdado as tr_micro  # noqa: E402

BASE = Path("data/processed/hpvision.sqlite")
EXTRATOS = Path("data/bruto/pni")

# Onde a tabela de trabalho vive enquanto a carga roda.
#
# Era `:memory:`, e isso funcionou enquanto o extrato era so de Sao Paulo: 3,4
# milhoes de linhas. Com o extrato nacional de 2025 sao ~6,2 milhoes, e com a
# serie inteira nacional passariam de 14 milhoes — em uma maquina de 15 GB que
# JA foi derrubada por falta de memoria durante este projeto.
#
# Nao adianta trocar por `tempfile`: `/tmp` aqui e tmpfs, ou seja, RAM com
# outro nome. Tem de ser disco de verdade, e o disco do projeto e o que
# certamente existe onde o ETL roda.
TRABALHO = Path("data/tmp/microdado.sqlite")
CACHE_CENSO = Path("data/bruto/censo_2022_5_19.json")

ANO_CENSO = 2022
ANOS_NOVOS = range(2023, 2027)
IDADES = range(9, 20)          # 9 a 19: a faixa de rotina mais a de resgate
FAIXA_ROTINA = range(9, 15)    # o que a série antiga cobre, para comparar

FONTE_POPULACAO = "ESTIMATIVA_COORTE_CENSO2022"

# Acima disto, o municipio aplica em nao morador o bastante para a cobertura
# dele nao descrever a propria populacao. Nao e limiar epidemiologico: e o
# ponto em que UM EM CADA QUATRO registros pertence a outro territorio, e a
# leitura do numero muda de "cobertura" para "polo de atendimento".
LIMIAR_ENTRADA_DE_FORA = 0.25

# Queda de doses entre anos consecutivos que merece olhar. Vacinacao oscila;
# perder um terco do volume num ano nao e oscilacao.
QUEDA_QUE_CHAMA_ATENCAO = 0.33

ESQUEMA_AGREGADOS = """
CREATE TABLE IF NOT EXISTS doses_por_estrategia (
    cod_ibge   INTEGER NOT NULL, ano INTEGER NOT NULL,
    faixa      TEXT NOT NULL,
    estrategia TEXT NOT NULL, sexo TEXT NOT NULL,
    doses      INTEGER NOT NULL, pessoas INTEGER NOT NULL,
    idade_min  INTEGER, idade_max INTEGER,
    PRIMARY KEY (cod_ibge, ano, faixa, estrategia, sexo)
);
CREATE TABLE IF NOT EXISTS entrada_de_fora (
    cod_ibge         INTEGER NOT NULL, ano INTEGER NOT NULL,
    doses_de_morador INTEGER NOT NULL, doses_de_fora INTEGER NOT NULL,
    doses_totais     INTEGER NOT NULL, fracao_de_fora REAL,
    PRIMARY KEY (cod_ibge, ano)
);
/* Anomalia e achado, nao alerta operacional: cada linha aponta um lugar onde o
   numero publicado nao pode ser lido pelo valor de face, e diz por que. */
CREATE TABLE IF NOT EXISTS anomalia (
    cod_ibge    INTEGER, ano INTEGER NOT NULL,
    tipo        TEXT NOT NULL, severidade TEXT NOT NULL,
    valor       REAL, descricao TEXT NOT NULL, detectado_em TEXT NOT NULL
);
/* Quantas pessoas iniciaram e quantas completaram o esquema, por ano.
   Ver `microdado.esquema_por_municipio` para por que "abandono" nao e
   simplesmente 1a menos 2a depois de 2024. */
CREATE TABLE IF NOT EXISTS esquema_vacinal (
    cod_ibge    INTEGER NOT NULL, ano INTEGER NOT NULL, sexo TEXT NOT NULL,
    iniciaram   INTEGER NOT NULL, completaram INTEGER NOT NULL,
    so_primeira INTEGER NOT NULL, com_segunda INTEGER NOT NULL,
    PRIMARY KEY (cod_ibge, ano, sexo)
);
/* A unidade que aplicou a dose, por ano.
   `doses` e `pessoas` sao medidas diferentes: mil doses em seiscentas pessoas e
   acompanhamento de esquema; mil doses em mil pessoas e abertura de esquema.
   `cod_ibge` e o municipio do ESTABELECIMENTO — onde a dose foi dada, nao onde
   a pessoa mora. */
/* Doses por MES, municipio, faixa e sexo — a granularidade fina que so o
   microdado sustenta. E contagem, nao cobertura: nao existe populacao por mes,
   e reparti-la seria inventar denominador. Ver `microdado.doses_por_mes`. */
CREATE TABLE IF NOT EXISTS doses_por_mes (
    cod_ibge INTEGER NOT NULL, ano INTEGER NOT NULL, mes INTEGER NOT NULL,
    faixa    TEXT NOT NULL, sexo TEXT NOT NULL,
    doses    INTEGER NOT NULL, pessoas INTEGER NOT NULL,
    PRIMARY KEY (cod_ibge, ano, mes, faixa, sexo)
);
CREATE INDEX IF NOT EXISTS idx_mes_ano ON doses_por_mes(ano, mes);
CREATE TABLE IF NOT EXISTS unidade_aplicadora (
    cnes     TEXT NOT NULL, ano INTEGER NOT NULL,
    nome     TEXT, cod_ibge INTEGER, tipo TEXT, natureza TEXT,
    doses    INTEGER NOT NULL, pessoas INTEGER NOT NULL,
    PRIMARY KEY (cnes, ano)
);
CREATE INDEX IF NOT EXISTS idx_unidade_ano ON unidade_aplicadora(ano, doses DESC);
CREATE INDEX IF NOT EXISTS idx_unidade_mun ON unidade_aplicadora(cod_ibge, ano);
CREATE INDEX IF NOT EXISTS idx_anomalia_ano ON anomalia(ano, severidade);
CREATE INDEX IF NOT EXISTS idx_estrategia_ano ON doses_por_estrategia(ano, estrategia);
"""

# Primeira coorte inteiramente observada pela RNDS: quem faz 9 anos em 2023
# nasceu em 2014, e nenhuma dose dela ficou fora da janela. Coorte anterior
# depende da semente da serie antiga, que e imputada — e a `confiabilidade`
# tem de dizer isso.
PRIMEIRA_COORTE_COMPLETA = 2014


def semente_da_serie_antiga(conexao) -> dict[tuple[int, str, int], float]:
    """Quantos de cada coorte a serie 2014-2022 ja contava como vacinados.

    Sem isto, quem se vacinou em 2019 aparece como nao vacinado, porque a
    janela da RNDS comeca em 2023. Foi exatamente o erro que produziu "2,2
    milhoes faltando em 2023 caindo para 1,0 milhao em 2026" — uma melhora que
    era so a janela enchendo.

    Toma o ULTIMO ano de referencia de cada coorte, que e onde `doses_estimadas`
    acumulou tudo que aquela coorte recebeu enquanto esteve na faixa de 9 a 14.
    """
    consulta = """
        SELECT c.cod_ibge, c.sexo, c.ano_nascimento, c.doses_estimadas
        FROM cobertura c
        WHERE c.ano_referencia = (
            SELECT MAX(c2.ano_referencia) FROM cobertura c2
             WHERE c2.cod_ibge = c.cod_ibge AND c2.sexo = c.sexo
               AND c2.ano_nascimento = c.ano_nascimento)
    """
    return {(l[0], l[1], l[2]): l[3] for l in conexao.execute(consulta)}


def detectar_anomalias(
    conexao, fora: list[dict], quando: str, curtos: list = []
) -> list[dict]:
    """Onde o numero publicado nao pode ser lido pelo valor de face.

    Anomalia aqui NAO e alerta operacional ("faltou vacina no posto"), que
    exigiria dado que o projeto nao tem. E achado sobre o proprio dado: lugares
    onde a cobertura, lida de forma ingenua, engana. Cada tipo abaixo foi
    escolhido porque tem causa nomeavel e acao diferente.
    """
    nomes = {l[0]: l[1] for l in conexao.execute("SELECT cod_ibge, nome FROM municipio")}
    achados: list[dict] = []

    def juntar(cod, ano, tipo, sev, valor, descricao):
        achados.append({
            "cod_ibge": cod, "ano": ano, "tipo": tipo, "severidade": sev,
            "valor": valor, "descricao": descricao, "detectado_em": quando,
        })

    # 1. Cobertura acima de 100% SEM explicacao de registro.
    #
    # Acima de 100% sozinho nao e anomalia nesta base — e a norma, e e a tese do
    # produto. Sao 2.895 recortes; uma tela com 2.895 achados e tao inutil
    # quanto uma vazia.
    #
    # O que E anomalia: o excesso que a entrada de fora NAO explica. Onde o
    # municipio registra dose de nao morador, a causa esta nomeada e o caso
    # pertence ao tipo ENTRADA_DE_FORA. Onde nao registra e mesmo assim passa de
    # 100%, sobra o denominador — e ai ha uma populacao mal estimada que ninguem
    # esta olhando.
    consulta_acima = (
        "SELECT l.cod_ibge, l.ano_referencia, l.sexo, l.faixa, "
        "       100.0*l.vacinados_est/NULLIF(l.pop_alvo,0) AS pct "
        "  FROM lacuna_vacinal l "
        " WHERE l.coorte_nascimento IS NULL AND l.pop_alvo > 0 "
        "   AND 100.0*l.vacinados_est/l.pop_alvo > 130 "
        "   AND NOT EXISTS (SELECT 1 FROM entrada_de_fora e "
        "                    WHERE e.cod_ibge = l.cod_ibge AND e.ano = l.ano_referencia "
        "                      AND e.fracao_de_fora >= 0.15) "
        " ORDER BY pct DESC"
    )
    for cod, ano, sexo, faixa, pct in conexao.execute(consulta_acima):
        juntar(
            cod, ano, "DENOMINADOR_SUSPEITO",
            "critica" if pct > 180 else "elevada", round(pct, 1),
            f"{nomes.get(cod, cod)} registra {pct:.1f}% em {faixa.replace('_', '–')} "
            f"({sexo}) em {ano} SEM registro relevante de nao morador. Sobra o "
            "denominador como explicacao: a populacao-alvo daquele recorte esta "
            "provavelmente subestimada.",
        )

    # 2. Entrada de fora acima do limiar: o municipio e polo, nao espelho da
    #    propria populacao.
    for f in fora:
        fracao = f["fracao_de_fora"]
        if fracao is None or f["doses_totais"] < 200 or fracao < LIMIAR_ENTRADA_DE_FORA:
            continue
        juntar(
            f["cod_ibge"], f["ano"], "ENTRADA_DE_FORA",
            "elevada" if fracao >= 0.4 else "atencao", round(fracao * 100, 1),
            f"{nomes.get(f['cod_ibge'], f['cod_ibge'])} aplicou {f['doses_de_fora']} de "
            f"{f['doses_totais']} doses ({fracao * 100:.1f}%) em quem mora em outro "
            f"municipio em {f['ano']}. A cobertura dele esta inflada, e a do municipio "
            "de origem, subestimada.",
        )

    # 3. Queda abrupta de volume entre anos consecutivos.
    volume: dict = {}
    for cod, ano, doses in conexao.execute(
        "SELECT cod_ibge, ano, SUM(doses) FROM doses_por_estrategia GROUP BY 1,2"
    ):
        volume[(cod, ano)] = doses
    for (cod, ano), atual in sorted(volume.items()):
        anterior = volume.get((cod, ano - 1))
        if not anterior or anterior < 100:
            continue
        queda = 1 - atual / anterior
        if queda < QUEDA_QUE_CHAMA_ATENCAO:
            continue
        juntar(
            cod, ano, "QUEDA_DE_REGISTRO",
            "elevada" if queda >= 0.5 else "atencao", round(queda * 100, 1),
            f"{nomes.get(cod, cod)} registrou {queda * 100:.0f}% menos doses em {ano} que "
            f"em {ano - 1} ({atual} contra {anterior}). Pode ser queda de procura ou "
            "unidade que deixou de enviar dado — as duas produzem a mesma curva.",
        )

    # 4. Buraco na propria fonte. Nao e do municipio: e do arquivo publicado.
    #
    # Isto era uma frase FIXA sobre julho de 2024, com a evidencia que eu mesmo
    # tinha levantado. Deixou de ser verdade quando o ministerio republicou o mes
    # completo, e a plataforma passou a avisar de um buraco tapado — aviso falso
    # custa mais que aviso nenhum. Agora o achado nasce da medida: cada mes
    # contra a mediana dos outros, em `microdado.meses_curtos`.
    for ano_mes, linhas, fracao in curtos:
        ano_curto, mes_curto = ano_mes
        juntar(
            None, ano_curto, "FONTE_INCOMPLETA", "critica", round(fracao * 100, 1),
            f"O arquivo de {mes_curto}/{ano_curto} do PNI rendeu {linhas} doses em Sao "
            f"Paulo, {fracao * 100:.1f}% da mediana mensal da serie. O download foi "
            "conferido contra o Content-Length; quem esta incompleto e a origem. A "
            "lacuna deste mes reflete ausencia de registro, nao queda de vacinacao.",
        )

    return achados


def censo(codigos: list[int]) -> dict[tuple[int, int, str, int], float]:
    """Censo 2022 por idade simples, com cache em disco.

    O cache existe porque são ~44 chamadas ao SIDRA e o dado é imutável: o
    Censo 2022 não muda. Refazer a cada execução seria castigar o servidor
    público por nada.
    """
    if CACHE_CENSO.exists():
        cru = json.loads(CACHE_CENSO.read_text(encoding="utf-8"))
        return {tuple(json.loads(k)): v for k, v in cru.items()}

    print("  baixando Censo 2022 do SIDRA (idades 5 a 19)…", flush=True)
    dados = ibge.baixar_censo_2022_por_idade(
        codigos,
        ao_progredir=lambda feito, total: print(f"    {feito}/{total} municípios", flush=True),
    )
    CACHE_CENSO.parent.mkdir(parents=True, exist_ok=True)
    CACHE_CENSO.write_text(
        json.dumps({json.dumps(list(k)): v for k, v in dados.items()}), encoding="utf-8"
    )
    return dados


def denominador_projetado(
    conexao: sqlite3.Connection, codigos: list[int]
) -> tuple[dict[tuple[int, int, str, int], float], str]:
    """O denominador de 2023–2026, preferindo o que a base JÁ tem.

    ## O acidente que esta função existe para não repetir

    O caminho original era sempre `censo()` + `envelhecer_coortes()`, e logo
    depois a gravação fazia `DELETE FROM populacao WHERE ano >= 2023` seguido de
    um INSERT do que tinha acabado de calcular.

    Isso era correto enquanto o projeto inteiro era São Paulo. Deixou de ser no
    dia em que `expandir_nacional.py` levou a população-alvo para os 5.570
    municípios do país: o cache do Censo em disco tem só os **645 de SP**, então
    rodar esta etapa **apagava o denominador nacional de 2023–2026 e o
    substituía pelo paulista**. A base encolheria de 486.186 linhas para ~56
    mil, sem erro nenhum na tela, e o mapa nacional voltaria a ficar vazio — no
    exato script que existe para preenchê-lo.

    ## Por que ler da base não é circular

    As linhas de 2023–2026 que estão lá foram escritas por
    `expandir_nacional.py:265`, que chama **a mesma** `ibge.envelhecer_coortes`,
    com os mesmos argumentos, sobre o Censo 2022 baixado do SIDRA para o país
    inteiro. Reler é reaproveitar um artefato verificado, com o mesmo rótulo de
    procedência (`ESTIMATIVA_COORTE_CENSO2022`) — não é inventar número novo.

    E é idempotente: uma segunda execução relê exatamente o que a primeira
    usou.

    ## Quando cai no caminho antigo

    Quando a base ainda não tem denominador nenhum para estes anos — base nova.
    Aí vale o SIDRA, e a gravação volta a acontecer.

    ## Por que a comparação NÃO é contra `municipio`

    Porque `municipio` tem **5.571** linhas e `populacao` conhece **5.570**. A
    diferença não é defeito: é **Boa Esperança do Norte (MT, 5101837)**,
    desmembrada depois do Censo 2022 e portanto sem população recenseada.

    Exigir cobertura de todos os 5.571 fazia esta função reprovar a base por um
    município que nenhuma fonte tem — e cair no cache do Censo, que só tem São
    Paulo, exatamente o acidente que ela existe para impedir. Aconteceu, e
    apagou o denominador nacional de 2023–2026 antes de ser notado.

    A pergunta certa é se a base cobre tudo que a BASE conhece.
    """
    da_base: dict[tuple[int, int, str, int], float] = {
        (l[0], l[1], l[2], l[3]): l[4]
        for l in conexao.execute(
            "SELECT cod_ibge, ano, sexo, idade, quantidade FROM populacao"
            " WHERE ano BETWEEN ? AND ? AND fonte = ?",
            (ANOS_NOVOS.start, ANOS_NOVOS.stop - 1, FONTE_POPULACAO),
        )
    }
    cobertos = {chave[0] for chave in da_base}
    com_populacao = {l[0] for l in conexao.execute("SELECT DISTINCT cod_ibge FROM populacao")}
    if da_base and cobertos >= com_populacao:
        return da_base, "base"

    if da_base:
        faltando = sorted(com_populacao - cobertos)[:5]
        print(
            f"  a base cobre {len(cobertos)} dos {len(com_populacao)} municípios com "
            f"população em {ANOS_NOVOS.start}–{ANOS_NOVOS.stop - 1} "
            f"(faltam {faltando}…); recalculando pelo Censo"
        )
    bruto = censo(codigos)
    return ibge.envelhecer_coortes(bruto, ANO_CENSO, ANOS_NOVOS, IDADES), "censo"


def main() -> int:
    if not BASE.exists():
        print(f"base não encontrada: {BASE}")
        return 2

    conexao = sqlite3.connect(BASE)
    conexao.row_factory = sqlite3.Row
    codigos = [l[0] for l in conexao.execute("SELECT cod_ibge FROM municipio ORDER BY cod_ibge")]
    print(f"municípios: {len(codigos)}")

    # ── denominador ──────────────────────────────────────────────────────────
    populacao_nova, origem_do_denominador = denominador_projetado(conexao, codigos)
    print(
        f"denominador projetado: {len(populacao_nova):,} linhas "
        f"({ANOS_NOVOS.start}–{ANOS_NOVOS.stop - 1}, idades 9–19), "
        f"{len({c for c, *_ in populacao_nova})} municípios "
        f"— {'lido da base' if origem_do_denominador == 'base' else 'calculado do Censo'}"
    )

    # ── numerador ────────────────────────────────────────────────────────────
    TRABALHO.parent.mkdir(parents=True, exist_ok=True)
    TRABALHO.unlink(missing_ok=True)  # resto de execucao anterior nao entra nesta
    trabalho = sqlite3.connect(TRABALHO)
    # O banco de trabalho é RASCUNHO: é apagado e recriado a cada execução, e
    # nada nele precisa sobreviver a uma queda. Então ele troca durabilidade por
    # memória — sem diário, sem fsync, 2 GB de cache.
    #
    # Medido em 18–19/09/2026: sem isto, carregar 15 milhões de doses com quatro
    # índices escreveu 76 GB para um arquivo de 1,9 GB, porque cada página de
    # índice era reescrita no disco a cada lote — e no btrfs cada reescrita é uma
    # cópia nova. Uma rodada que levava 39 min passou de 17 horas. A pasta
    # `data/tmp` também está com a cópia desligada (`chattr +C`).
    trabalho.executescript(
        "PRAGMA journal_mode = OFF;"
        "PRAGMA synchronous = OFF;"
        "PRAGMA temp_store = MEMORY;"
        "PRAGMA cache_size = -2000000;"
        "PRAGMA locking_mode = EXCLUSIVE;"
    )
    mapa = tr_micro.mapa_de_codigo(conexao)
    carga = tr_micro.carregar(EXTRATOS, trabalho, mapa)
    nacionais = sorted(a for a, n in carga["nacional_por_ano"].items() if n)
    paulistas = sorted(a for a, n in carga["nacional_por_ano"].items() if not n)
    print(f"microdado: {carga['arquivos']} meses, {carga['linhas_carregadas']:,} doses de HPV")
    print(f"  anos com extrato nacional: {nacionais or 'nenhum'}")
    print(f"  anos so de Sao Paulo:      {paulistas or 'nenhum'}")

    semente = semente_da_serie_antiga(conexao)
    print(f"semente da série antiga: {len(semente):,} coortes já vacinadas antes de 2023")

    # ── lacuna, ano a ano ────────────────────────────────────────────────────
    calculado_em = datetime.now(timezone.utc).isoformat(timespec="seconds")
    linhas_lacuna: list[dict] = []

    for ano in ANOS_NOVOS:
        vacinados = tr_micro.vacinados_por_coorte(trabalho, ano, IDADES.start, IDADES.stop - 1)

        # Só entra na lacuna quem o extrato DAQUELE ano alcança.
        #
        # O denominador é nacional desde `expandir_nacional`; o numerador é
        # nacional só onde há extrato nacional. Deixar todo município entrar em
        # todo ano faria Salvador aparecer em 2024 com população-alvo cheia e
        # zero vacinados — ou seja, "ninguém foi vacinado aqui", que é uma
        # AFIRMAÇÃO, e falsa. O que existe é ausência de medida, e ausência de
        # medida se declara ficando de fora da tabela, não virando zero.
        #
        # É a mesma regra que `microdado.filtro_aplicacao` aplica do lado dos
        # agregados, e a que `tem_doses` já declarava por município.
        nacional = carga["nacional_por_ano"].get(ano, False)
        codigos_do_ano = codigos if nacional else [c for c in codigos if 3500000 <= c <= 3599999]
        for faixa, idades in (("9_14", FAIXA_ROTINA), ("15_19", range(15, 20))):
            agregado: dict[tuple[int, str], dict[str, float]] = {}
            for cod in codigos_do_ano:
                for sexo in ("F", "M"):
                    pop = vac = 0.0
                    tem_coorte_incompleta = False
                    for idade in idades:
                        coorte = ano - idade
                        p = populacao_nova.get((cod, ano, sexo, idade))
                        if p is None:
                            continue
                        pop += p
                        # Quem INICIOU o esquema na janela da RNDS…
                        vac += vacinados.get((cod, sexo, coorte), 0)
                        # …mais quem a série antiga já contava. As duas parcelas
                        # não se sobrepõem: ver `DOSES_INICIAIS` em microdado.py.
                        vac += semente.get((cod, sexo, coorte), 0.0)
                        if coorte < PRIMEIRA_COORTE_COMPLETA:
                            tem_coorte_incompleta = True
                    if pop <= 0:
                        continue
                    agregado[(cod, sexo)] = {
                        "pop": pop, "vac": vac, "incompleta": tem_coorte_incompleta,
                    }

            for (cod, sexo), v in agregado.items():
                faltam = max(0.0, v["pop"] - v["vac"])
                cobertura = 100.0 * v["vac"] / v["pop"]
                acima_de_cem = cobertura > 100
                # Acima de 100% o denominador projetado é a explicação que
                # sobra, e a linha não pode se dizer melhor que BAIXA.
                #
                # Abaixo disso, o que decide é se a faixa depende da semente:
                # coorte anterior a 2014 traz a imputação etária da série
                # antiga junto, e um número contado não pode carregar o mesmo
                # rótulo de um que herdou estimativa.
                if acima_de_cem:
                    # Acima de 100% o numerador nao descreve a populacao daqui,
                    # e reportar "faltam 0" diria que nao falta ninguem — que e
                    # o oposto do que se sabe. A mesma regra que a serie antiga
                    # ja aplicava; a nova estava reportando zero.
                    #
                    # Na faixa 15-19 isso e sistematico e a causa e conhecida: o
                    # numerador soma a SEMENTE da serie 2014-2022, que e imputada
                    # e ja vem inflada onde houve registro em nao residente. Sao
                    # 437 a 498 municipios por ano contra 50 a 229 em 9-14.
                    confianca = "INDETERMINADA"
                elif v["incompleta"]:
                    confianca = "MEDIA"
                else:
                    confianca = "ALTA"
                linhas_lacuna.append({
                    "cod_ibge": cod, "ano_referencia": ano, "coorte_nascimento": None,
                    "sexo": sexo, "faixa": faixa,
                    "pop_alvo": int(round(v["pop"])), "vacinados_est": int(round(v["vac"])),
                    "faltam_est": None if acima_de_cem else int(round(faltam)),
                    "faltam_min": int(round(max(0.0, v["pop"] * (1 - tr_lacuna.TOLERANCIA_DENOMINADOR) - v["vac"]))),
                    "faltam_max": int(round(max(faltam, v["pop"] * (1 + tr_lacuna.TOLERANCIA_DENOMINADOR) - v["vac"]))),
                    "excesso_registro": int(round(max(0.0, v["vac"] - v["pop"]))),
                    "confiabilidade": confianca,
                    "metodo_calculo": tr_micro.METODO,
                    "calculado_em": calculado_em,
                })

    # ── agregados do microdado ───────────────────────────────────────────────
    # A tabela ganhou a coluna `faixa` na chave; a versao antiga tem de sair.
    conexao.execute("DROP TABLE IF EXISTS doses_por_estrategia")
    conexao.executescript(ESQUEMA_AGREGADOS)
    mensais = [m for ano in ANOS_NOVOS for m in tr_micro.doses_por_mes(trabalho, ano)]
    print(
        f"serie mensal: {len(mensais):,} linhas, "
        f"{len({(m['ano'], m['mes']) for m in mensais})} meses com registro"
    )

    unidades = [u for ano in ANOS_NOVOS for u in tr_micro.unidades_por_ano(trabalho, ano)]
    print(
        f"unidades aplicadoras: {len({u['cnes'] for u in unidades}):,} CNES distintos, "
        f"{len(unidades):,} linhas por ano"
    )

    estrategias = tr_micro.doses_por_estrategia(trabalho)
    esquemas = [
        linha
        for ano in ANOS_NOVOS
        for linha in tr_micro.esquema_por_municipio(trabalho, ano)
    ]
    fora = tr_micro.entrada_de_fora_por_ano(trabalho)
    print(f"estrategias: {len(estrategias):,} linhas | entrada de fora: {len(fora):,} linhas")
    print(f"esquema vacinal: {len(esquemas):,} linhas")

    # ── gravação ─────────────────────────────────────────────────────────────
    # Idempotente: os anos novos saem inteiros antes de entrar de novo. Nada
    # de 2014–2022 é tocado.
    conexao.execute(
        f"DELETE FROM lacuna_vacinal WHERE ano_referencia >= {ANOS_NOVOS.start}"
    )
    # `populacao` só é reescrita quando foi RECALCULADA. Lida da base, ela já
    # está lá — e regravá-la seria apagar 5.570 municípios para repor os 645
    # que o cache do Censo alcança. Ver `denominador_projetado`.
    if origem_do_denominador != "base":
        # O DELETE é restrito aos municípios que ESTA execução vai repor.
        #
        # Era `DELETE ... WHERE ano >= 2023`, sem mais nada, e isso apagava o
        # denominador de quem o cache do Censo não alcança. Um script que apaga
        # o que não sabe repor transforma uma execução parcial em perda de dado,
        # e foi assim que 4.925 municípios sumiram da base em 14/09/2026.
        municipios_repostos = sorted({c for c, *_ in populacao_nova})
        conexao.executemany(
            f"DELETE FROM populacao WHERE ano >= {ANOS_NOVOS.start} AND cod_ibge = ?",
            [(c,) for c in municipios_repostos],
        )
        conexao.executemany(
            "INSERT INTO populacao VALUES (?,?,?,?,?,?)",
            [(c, a, s, i, q, FONTE_POPULACAO) for (c, a, s, i), q in populacao_nova.items()],
        )
    conexao.executemany(
        "INSERT INTO lacuna_vacinal VALUES (:cod_ibge,:ano_referencia,:coorte_nascimento,"
        ":sexo,:faixa,:pop_alvo,:vacinados_est,:faltam_est,:faltam_min,:faltam_max,"
        ":excesso_registro,:confiabilidade,:metodo_calculo,:calculado_em)",
        linhas_lacuna,
    )

    for tabela in (
        "doses_por_estrategia", "entrada_de_fora", "anomalia", "esquema_vacinal",
        "unidade_aplicadora", "doses_por_mes",
    ):
        conexao.execute(f"DELETE FROM {tabela}")
    conexao.executemany(
        "INSERT INTO doses_por_estrategia VALUES (:cod_ibge,:ano,:faixa,:estrategia,"
        ":sexo,:doses,:pessoas,:idade_min,:idade_max)",
        estrategias,
    )
    conexao.executemany(
        "INSERT INTO entrada_de_fora VALUES (:cod_ibge,:ano,:doses_de_morador,"
        ":doses_de_fora,:doses_totais,:fracao_de_fora)",
        fora,
    )
    conexao.executemany(
        "INSERT INTO esquema_vacinal VALUES (:cod_ibge,:ano,:sexo,:iniciaram,"
        ":completaram,:so_primeira,:com_segunda)",
        esquemas,
    )
    conexao.executemany(
        "INSERT INTO unidade_aplicadora VALUES (:cnes,:ano,:nome,:cod_ibge,:tipo,"
        ":natureza,:doses,:pessoas)",
        unidades,
    )
    conexao.executemany(
        "INSERT INTO doses_por_mes VALUES (:cod_ibge,:ano,:mes,:faixa,:sexo,:doses,:pessoas)",
        mensais,
    )
    conexao.commit()

    # As anomalias dependem das tabelas acima JA gravadas: a queda de registro
    # e lida de `doses_por_estrategia`, e a cobertura acima de 100 de
    # `lacuna_vacinal`. Detectar antes leria a base do estado anterior.
    curtos = tr_micro.meses_curtos(carga["linhas_por_mes"], carga["nacional_por_ano"])
    for (ano_curto, mes_curto), linhas, fracao in curtos:
        print(
            f"  mês curto na fonte: {mes_curto}/{ano_curto} com {linhas:,} doses "
            f"({fracao * 100:.1f}% da mediana)"
        )
    anomalias = detectar_anomalias(conexao, fora, calculado_em, curtos)
    conexao.executemany(
        "INSERT INTO anomalia VALUES (:cod_ibge,:ano,:tipo,:severidade,:valor,"
        ":descricao,:detectado_em)",
        anomalias,
    )
    conexao.commit()
    print(f"anomalias detectadas: {len(anomalias):,}")

    por_ano = conexao.execute(
        "SELECT ano_referencia, faixa, COUNT(*) n, SUM(faltam_est) faltam "
        "FROM lacuna_vacinal WHERE ano_referencia >= ? GROUP BY 1,2 ORDER BY 1,2",
        (ANOS_NOVOS.start,),
    ).fetchall()
    print("\nlacuna gravada:")
    for l in por_ano:
        print(f"  {l['ano_referencia']} {l['faixa']:<6} {l['n']:>5} linhas   faltam {l['faltam']:>9,}")
    conexao.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
