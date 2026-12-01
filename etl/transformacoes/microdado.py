"""
Do microdado individual (2023+) para as coortes — o que a série antiga não podia fazer.

## O que muda quando a fonte deixa de ser agregada

A série de 2014 a 2022 vem do TabNet, que publica **doses por município e ano,
sem idade**. Para chegar à coorte, a pipeline original imputa: reparte a dose
municipal entre as idades 9 a 14 usando a proporção etária do ESTADO. Essa
imputação é a maior fonte de incerteza da base inteira.

O microdado da RNDS traz idade, sexo, município de residência e um
identificador de pessoa **em cada dose**. Três consequências, e nenhuma é
cosmética:

1. **A imputação some.** A coorte deixa de ser estimada e passa a ser contada.
   O `metodo_calculo` muda junto, porque um número contado e um imputado não
   podem carregar o mesmo rótulo.
2. **Entrada de fora deixa de ser inferida.** Na série antiga ela é deduzida de
   uma razão agregada (`qualidade_registro`), que classifica o município pela
   série inteira e não sabe dizer de qual ano nem de quanto. Aqui ela é medida:
   `co_municipio_paciente` contra `co_municipio_estabelecimento`, dose a dose.
3. **Pessoas, não doses.** `co_paciente` é hash estável, então quem tomou 1ª e
   2ª dose conta como **uma** pessoa vacinada. Sem isso, o regime de duas doses
   (até 2023) inflaria o numerador em quase o dobro contra o de dose única.

## A coorte tem ±1 ano de ambiguidade, e isso é declarado

Não há data de nascimento no arquivo — só `nu_idade_paciente`, a idade na data
da dose. Então:

    coorte = ano(dt_vacina) − idade_na_dose

Quem tinha 9 anos em 20/01/2025 nasceu em 2015 **ou** 2016, conforme o
aniversário. A coorte fica certa para quem já fez aniversário no ano e um ano
adiantada para quem não fez.

O erro **não se propaga para a faixa**: somando 9 a 14, quem escorrega de uma
coorte para a vizinha continua dentro da faixa. É mais uma razão para a linha
de faixa ser o número que o produto mostra, e a de coorte carregar
`confiabilidade` menor.

## O que conta como "vacinado", e a armadilha da janela

Pelo menos **uma** dose de HPV. Serviço privado conta: pessoa vacinada na rede
privada está vacinada, e excluí-la inventaria uma lacuna que não existe.

Mas há uma armadilha que custou um cálculo inteiro. A janela da RNDS começa em
**2023**. Contar "toda pessoa com ao menos uma dose na janela" faz quem se
vacinou em 2019 aparecer como não vacinado — e o resultado foi 2,2 milhões
faltando em 2023 caindo para 1,0 milhão em 2026, uma "melhora" que é só a
janela enchendo.

A saída está no tipo da dose. Das 2.820.029 pessoas distintas na janela,
**2.205.875 (78,2%) aparecem primeiro com `Única` ou `1ª Dose`** — essas
começaram o esquema aqui dentro. As outras 614.154 estreiam com `2ª Dose`,
`3ª Dose` ou reforço: já tinham dose antes de 2023, e é a série antiga que as
conta.

Então `vacinados_por_coorte` conta apenas quem **inicia** o esquema na janela, e
quem consome soma a isso a semente da série antiga. Sem essa separação, as duas
fontes se sobrepõem e a mesma pessoa é contada duas vezes.

A estratégia é preservada na agregação, não filtrada — separar rotina de
campanha é análise de tendência, não de cobertura.
"""

from __future__ import annotations

import csv
import gzip
import sqlite3
from pathlib import Path

METODO = "CONTAGEM_INDIVIDUAL_RNDS_1.0.0"

# O extrato pode ser de SAO PAULO ou do BRASIL, e isso muda o que se pode
# agregar por municipio de APLICACAO.
#
# Num extrato so de SP, agregar por aplicacao produz retrato falso: Minas
# apareceria com 18.582 doses em 2.184 municipios, que sao apenas as aplicadas
# la em residentes de SP. Quem olhasse concluiria que e o total de Minas.
#
# Num extrato NACIONAL a premissa some — estao la todos os residentes do pais —
# e o mesmo filtro passaria a ESCONDER dose real de 26 unidades da federacao.
#
# Por isso o recorte vale por ANO, e nao pela base: enquanto 2025 for nacional
# e 2023-2024 forem so de SP, os dois regimes convivem no mesmo banco. Quem
# responde qual e qual e a tabela `escopo_extrato`, que `carregar` escreve.
def filtro_aplicacao(coluna_ano: str, prefixo: str = "") -> str:
    """O recorte de aplicacao que vale para cada ano.

    Ano de extrato nacional nao restringe nada; ano de extrato paulista so
    admite aplicacao em SP. `prefixo` existe para as consultas que dao apelido
    a tabela (`d.`).
    """
    return f"""
          AND (EXISTS (SELECT 1 FROM escopo_extrato e
                        WHERE e.ano = {coluna_ano} AND e.nacional = 1)
               OR {prefixo}cod_ibge_aplicacao BETWEEN 3500000 AND 3599999)
    """


# Tipos de dose que marcam o INÍCIO do esquema. Quem estreia na janela com um
# destes começou aqui; quem estreia com 2ª, 3ª ou reforço já vinha de antes.
DOSES_INICIAIS = ("Única", "1ª Dose", "Dose", "Dose Inicial", "1ª Dose Fracionada", "1ª Dose Dobrada")

# Os arquivos que `fontes/pni_microdado.py` produz — de qualquer escopo.
PADRAO_ARQUIVO = "hpv_*.csv.gz"

# Os dois escopos que este carregador sabe interpretar. Um extrato de outra UF
# (`--uf MG`) carrega, mas o recorte de aplicacao de `filtro_aplicacao` fala de
# SP: rejeitar aqui e barulhento e honesto, e o silencio seria um agregado
# errado. Quem precisar de outra UF acerta os dois lugares junto.
ESCOPOS_CONHECIDOS = ("br", "sp")

ORDEM_MES = ("jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez")

ESQUEMA = """
CREATE TABLE IF NOT EXISTS dose_individual (
    co_paciente        TEXT    NOT NULL,
    sexo               TEXT    NOT NULL,
    cod_ibge_residencia INTEGER,
    cod_ibge_aplicacao  INTEGER,
    ano_dose           INTEGER NOT NULL,
    -- O MÊS da dose, de 1 a 12, ou NULL quando a data veio ilegível.
    --
    -- O ano já vinha; o mês foi descartado até agora porque toda medida do
    -- produto era anual. Com ele, um ano escolhido no filtro deixa de ser um
    -- ponto no gráfico e passa a ser doze — e essa é a única granularidade
    -- fina que o microdado sustenta sem inferência: a data está em cada linha.
    mes_dose           INTEGER,
    idade_na_dose      INTEGER,
    coorte             INTEGER,
    imunobiologico     TEXT,
    tipo_dose          TEXT,
    estrategia         TEXT,
    -- Só o CÓDIGO da unidade entra aqui.
    --
    -- A tabela de trabalho vive em memória e tem milhões de linhas; repetir
    -- razão social, tipo e natureza em cada uma custaria centenas de MB para
    -- guardar o mesmo texto vezes sem conta. O resto do estabelecimento mora em
    -- `estabelecimento`, que tem uma linha por unidade.
    cnes               TEXT
);
CREATE INDEX IF NOT EXISTS idx_di_coorte
    ON dose_individual(cod_ibge_residencia, sexo, coorte, ano_dose);
CREATE INDEX IF NOT EXISTS idx_di_ano ON dose_individual(ano_dose);
CREATE INDEX IF NOT EXISTS idx_di_mes ON dose_individual(ano_dose, mes_dose);
CREATE INDEX IF NOT EXISTS idx_di_cnes ON dose_individual(cnes, ano_dose);

-- De que ESCOPO veio o extrato de cada ano: 1 nacional, 0 so Sao Paulo.
--
-- Existe para `filtro_aplicacao`, e e escrita pela propria carga: e o unico
-- lugar que sabe quais arquivos entraram. Um ano so e nacional quando TODOS os
-- meses carregados dele sao nacionais — meses misturados dariam um retrato em
-- que metade do ano tem o pais e a outra metade so SP, e a soma anual nao
-- descreveria nem um nem outro.
CREATE TABLE IF NOT EXISTS escopo_extrato (
    ano      INTEGER PRIMARY KEY,
    nacional INTEGER NOT NULL
);

-- A unidade que aplicou, uma linha por CNES.
--
-- `cod_ibge` é o município do ESTABELECIMENTO, não o do paciente: é onde a
-- dose foi dada. A distinção é a mesma que separa "erro de registro" de
-- "pessoa que falta vacinar" no resto do produto.
CREATE TABLE IF NOT EXISTS estabelecimento (
    cnes      TEXT PRIMARY KEY,
    nome      TEXT,
    cod_ibge  INTEGER,
    tipo      TEXT,
    natureza  TEXT
);
"""


def mapa_de_codigo(conexao_base: sqlite3.Connection) -> dict[int, int]:
    """De 6 dígitos (RNDS) para 7 dígitos (IBGE), pela própria tabela `municipio`.

    O microdado traz o código do IBGE **sem o dígito verificador**. Reconstruir
    o dígito por fórmula seria possível, mas desnecessário e frágil: a base já
    tem os 645 códigos completos, e truncá-los dá o mapa exato.
    """
    return {
        linha[0] // 10: linha[0]
        for linha in conexao_base.execute("SELECT cod_ibge FROM municipio")
    }


def extratos_do_diretorio(diretorio: Path) -> list[Path]:
    """Um arquivo por MÊS — o nacional, e entre iguais o de versão mais alta.

    ## Por que a chave é (ano, mês), e não o nome do arquivo

    A chave era o nome sem a versão, e isso bastava enquanto todo extrato era
    de São Paulo: `hpv_sp_2023_jan.csv.gz` e `hpv_sp_2023_jan.v2.csv.gz` são o
    MESMO mês, com colunas diferentes, e os dois convivem no disco de propósito
    enquanto o backfill não termina.

    Com o extrato nacional no disco, `hpv_sp_2025_jan` e `hpv_br_2025_jan`
    passariam a ser chaves DIFERENTES — e o nacional **contém** as doses
    paulistas. Os dois entrariam, e a mesma dose seria contada duas vezes no
    maior estado do país. Não haveria erro nem aviso: sairia como cobertura em
    alta, justamente onde ela já passa de 100% em algumas coortes, e ninguém
    veria.

    ## A ordem de precedência

    Nacional ganha de estadual; entre dois do mesmo escopo, ganha a versão mais
    alta (numérica, para que `v10` venha depois de `v2` e não antes, como a
    ordem alfabética diria).

    Um `br` v1 ganha de um `sp` v2 mesmo sem as colunas do estabelecimento:
    perder a tela de unidades num mês custa menos que perder 26 unidades da
    federação inteiras naquele mês.
    """
    def partes(arquivo: Path) -> tuple[str, int, str, int]:
        # "hpv_br_2025_jan.v2.csv.gz" -> ("br", 2025, "jan", 2)
        miolo = arquivo.name.removesuffix(".csv.gz")
        versao = 1
        if "." in miolo:
            base, marca = miolo.rsplit(".", 1)
            if marca.startswith("v") and marca[1:].isdigit():
                miolo, versao = base, int(marca[1:])
        _, escopo, ano, mes = miolo.split("_")
        if escopo not in ESCOPOS_CONHECIDOS:
            raise ValueError(
                f"escopo desconhecido em {arquivo.name}: {escopo!r}. "
                f"Conhecidos: {ESCOPOS_CONHECIDOS}. Ver ESCOPOS_CONHECIDOS."
            )
        return escopo, int(ano), mes, versao

    melhor: dict[tuple[int, str], tuple[tuple[int, int], Path]] = {}
    for arquivo in diretorio.glob(PADRAO_ARQUIVO):
        escopo, ano, mes, versao = partes(arquivo)
        # Nacional antes de estadual, e versão maior antes de menor.
        posto = (1 if escopo == "br" else 0, versao)
        atual = melhor.get((ano, mes))
        if atual is None or posto > atual[0]:
            melhor[(ano, mes)] = (posto, arquivo)

    return [
        par[1]
        for _, par in sorted(melhor.items(), key=lambda kv: (kv[0][0], ORDEM_MES.index(kv[0][1])))
    ]


def carregar(diretorio: Path, conexao: sqlite3.Connection, codigos: dict[int, int]) -> dict:
    """Lê os extratos mensais para uma tabela de trabalho.

    Idempotente por reconstrução: a tabela de trabalho é recriada do zero a
    cada carga. Ela lê TODOS os extratos de qualquer jeito, então apagar linha
    a linha só criaria a chance de sobreviver resto de uma carga anterior.
    """
    conexao.executescript(
        "DROP TABLE IF EXISTS dose_individual; DROP TABLE IF EXISTS estabelecimento;"
        " DROP TABLE IF EXISTS escopo_extrato;"
    )
    conexao.executescript(ESQUEMA)
    arquivos = extratos_do_diretorio(diretorio)
    if not arquivos:
        raise FileNotFoundError(
            f"nenhum extrato em {diretorio}. Rode etl/fontes/pni_microdado.py primeiro."
        )

    total = descartadas_sem_municipio = descartadas_sem_idade = 0
    # Uma linha por CNES, e a primeira vista vence: o nome de uma unidade pode
    # mudar de grafia entre meses, e trocar de nome a cada arquivo faria a mesma
    # unidade parecer duas na tela.
    estabelecimentos: dict[str, tuple] = {}
    # Quantas linhas cada mês rendeu. É daqui que sai a detecção de mês curto na
    # origem — ver `meses_curtos`.
    linhas_por_mes: dict[tuple[int, str], int] = {}
    # Quais escopos entraram em cada ano. Vira `escopo_extrato` no fim: o ano so
    # e nacional se NENHUM mes dele veio de extrato estadual.
    escopos_do_ano: dict[int, set[str]] = {}

    for arquivo in arquivos:
        # `hpv_sp_2025_jan.csv.gz` -> ano 2025. Só serve de queda se a data da
        # dose vier ilegível; a data do registro é que manda.
        partes = arquivo.name.removesuffix(".csv.gz").split("_")
        escopo_arquivo = partes[1]
        ano_arquivo = int(partes[2])
        mes_arquivo = partes[3].split(".")[0]
        escopos_do_ano.setdefault(ano_arquivo, set()).add(escopo_arquivo)
        guardadas_do_mes = 0
        lote = []
        with gzip.open(arquivo, "rt", encoding="utf-8", newline="") as f:
            for r in csv.DictReader(f, delimiter=";"):
                total += 1
                bruto = r["co_municipio_paciente"].strip()
                residencia = codigos.get(int(bruto)) if bruto.isdigit() else None
                if residencia is None:
                    # Código que a base não reconhece. `codigos` vem da tabela
                    # `municipio`, que hoje tem os 5.571 do país — então isto
                    # deixou de significar "mora fora de SP" e voltou a
                    # significar o que o nome diz: código irreconhecível.
                    # Não vira município nenhum: atribuir ao de aplicação
                    # inventaria um morador que a fonte não afirma.
                    descartadas_sem_municipio += 1
                    continue

                idade_bruta = r["nu_idade_paciente"].strip()
                if not idade_bruta.isdigit():
                    descartadas_sem_idade += 1
                    continue
                idade = int(idade_bruta)

                data = r["dt_vacina"].strip()
                ano_dose = int(data[:4]) if len(data) >= 4 and data[:4].isdigit() else ano_arquivo
                # `AAAA-MM-...`: o mês são os caracteres 6 e 7. Fora do intervalo
                # de 1 a 12 vira NULL — mês inválido não pode virar janeiro.
                mes_dose = int(data[5:7]) if len(data) >= 7 and data[5:7].isdigit() else None
                if mes_dose is not None and not 1 <= mes_dose <= 12:
                    mes_dose = None

                aplicacao_bruta = r["co_municipio_estabelecimento"].strip()
                aplicacao = codigos.get(int(aplicacao_bruta)) if aplicacao_bruta.isdigit() else None

                # O extrato v1 não tem as colunas do estabelecimento. `.get`, e
                # não `[...]`: uma base montada com extratos antigos continua
                # carregando, só sem a tela de unidades. Quebrar a carga inteira
                # por uma coluna que só uma tela usa seria desproporcional.
                guardadas_do_mes += 1
                cnes = (r.get("co_cnes_estabelecimento") or "").strip() or None
                if cnes and cnes not in estabelecimentos:
                    estabelecimentos[cnes] = (
                        cnes,
                        (r.get("no_razao_social_estabelecimento") or "").strip() or None,
                        aplicacao,
                        (r.get("ds_tipo_estabelecimento") or "").strip() or None,
                        (r.get("ds_natureza_estabelecimento") or "").strip() or None,
                    )

                lote.append((
                    r["co_paciente"].strip(), r["tp_sexo_paciente"].strip(),
                    residencia, aplicacao, ano_dose, mes_dose, idade,
                    ano_dose - idade,  # coorte, com o ±1 declarado no cabeçalho
                    r["sg_imunobiologico"].strip(), r["ds_tipo_dose"].strip(),
                    r["no_estrategia"].strip(),
                    cnes,
                ))
                if len(lote) >= 20_000:
                    conexao.executemany(
                        "INSERT INTO dose_individual VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", lote
                    )
                    lote.clear()
        if lote:
            conexao.executemany("INSERT INTO dose_individual VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", lote)
        linhas_por_mes[(ano_arquivo, mes_arquivo)] = guardadas_do_mes

    if estabelecimentos:
        conexao.executemany(
            "INSERT OR REPLACE INTO estabelecimento VALUES (?,?,?,?,?)",
            list(estabelecimentos.values()),
        )
    nacional_por_ano = {ano: escopos == {"br"} for ano, escopos in escopos_do_ano.items()}
    conexao.executemany(
        "INSERT INTO escopo_extrato VALUES (?,?)",
        [(ano, int(nacional)) for ano, nacional in sorted(nacional_por_ano.items())],
    )
    conexao.commit()

    return {
        "arquivos": len(arquivos),
        "linhas_lidas": total,
        "descartadas_sem_municipio": descartadas_sem_municipio,
        "descartadas_sem_idade": descartadas_sem_idade,
        "linhas_carregadas": conexao.execute("SELECT COUNT(*) FROM dose_individual").fetchone()[0],
        "estabelecimentos": len(estabelecimentos),
        "linhas_por_mes": linhas_por_mes,
        "nacional_por_ano": nacional_por_ano,
    }



# Um mês curto na origem é DETECTADO, não decorado.
#
# Havia uma lista escrita à mão em `fontes/pni_microdado.py`, com jul/2024
# dentro: "arquivo publicado com 22 MiB contra 3.086 (jun)". Era verdade, e
# deixou de ser — em 28/08/2026 o ministério republicou o mês, agora com 1.924
# MiB e 71.852 linhas de São Paulo contra as 864 de antes. A lista continuaria
# avisando de um buraco que a fonte já tinha tapado, e aviso falso custa mais
# caro que aviso nenhum: ensina quem lê a desconfiar também dos verdadeiros.
#
# Fato sobre a fonte não se guarda em constante — se mede.
FRACAO_DE_MES_CURTO = 0.25


def meses_curtos(
    linhas_por_mes: dict[tuple[int, str], int],
    nacional_por_ano: dict[int, bool] | None = None,
) -> list[tuple[tuple[int, str], int, float]]:
    """Meses que renderam muito menos linhas que a mediana dos MESES COMPARÁVEIS.

    O corte em um quarto da mediana é folgado de propósito: vacinação tem
    sazonalidade real — campanha em março, férias em janeiro — e um mês com
    metade do movimento do vizinho é vida normal, não defeito. Um mês com um
    centésimo, como jul/2024 tinha (864 contra mediana de 71 mil), não é
    sazonalidade: é arquivo faltando na origem.

    ## Por que a mediana é por escopo

    Um mês nacional tem ~318 mil doses e um mês paulista ~70 mil: são
    populações diferentes, e uma mediana só entre os dois compara coisas que
    não se comparam. Enquanto os meses paulistas forem maioria a mediana cai no
    campo deles e nada quebra — mas no dia em que o nacional virar maioria, a
    mediana sobe e **todo mês de São Paulo passa a ser denunciado como curto**,
    em massa e sem nada de errado ter acontecido.

    O defeito seria caro justamente por ser plausível: mês curto vira anomalia
    na tela, e uma tela cheia de anomalias falsas ensina quem lê a ignorá-las.

    Devolve `(mês, linhas, fração da mediana do próprio escopo)`.
    """
    nacional_por_ano = nacional_por_ano or {}

    grupos: dict[bool, dict[tuple[int, str], int]] = {}
    for (ano, mes), n in linhas_por_mes.items():
        grupos.setdefault(bool(nacional_por_ano.get(ano, False)), {})[(ano, mes)] = n

    achados: list[tuple[tuple[int, str], int, float]] = []
    for grupo in grupos.values():
        valores = sorted(grupo.values())
        if len(valores) < 3:
            continue
        meio = len(valores) // 2
        mediana = valores[meio] if len(valores) % 2 else (valores[meio - 1] + valores[meio]) / 2
        if mediana <= 0:
            continue
        achados += [
            (mes, n, n / mediana)
            for mes, n in grupo.items()
            if n < mediana * FRACAO_DE_MES_CURTO
        ]
    return sorted(achados)

def _cursor(conexao: sqlite3.Connection) -> sqlite3.Cursor:
    """Cursor com `row_factory` próprio.

    A função não pode depender de o chamador ter configurado a conexão:
    `estender_serie` conecta sem `sqlite3.Row`, e `dict(tupla)` estoura — falha
    boba, no fim de uma carga de três minutos.
    """
    cursor = conexao.cursor()
    cursor.row_factory = sqlite3.Row
    return cursor


def doses_por_mes(conexao: sqlite3.Connection, ano: int) -> list[dict]:
    """Doses e pessoas por MÊS, município e faixa etária.

    ## Doses, e não cobertura

    Cobertura mensal exigiria repartir o denominador anual entre os meses — e
    não existe população por mês. Qualquer divisão ali (um doze avos, uma
    interpolação) seria número inventado com cara de medida, que é exatamente o
    que o resto do produto recusa.

    Dose por mês, ao contrário, é CONTAGEM: cada linha do microdado traz a data
    da aplicação. É o que a fonte sabe dizer, e é o que sobe para a tela.

    ## As faixas

    As mesmas do calendário — 9 a 14 (rotina), 15 a 19 (resgate) e 20 a 45
    (grupos especiais). Guardar por faixa aqui evita que a tela tenha de
    escolher entre "todas as idades" e "nenhum recorte etário" quando o filtro
    de faixa estiver ligado.

    Mês nulo (data ilegível) fica de FORA da série: somá-lo a um mês qualquer
    moveria dose de lugar, e mostrá-lo como um décimo terceiro ponto seria pior.
    A contagem do ano continua inteira nas outras tabelas.
    """
    return [
        dict(linha)
        for linha in _cursor(conexao).execute(
            f"""
            SELECT cod_ibge_residencia AS cod_ibge,
                   ano_dose            AS ano,
                   mes_dose            AS mes,
                   CASE WHEN idade_na_dose BETWEEN 9 AND 14  THEN '9_14'
                        WHEN idade_na_dose BETWEEN 15 AND 19 THEN '15_19'
                        WHEN idade_na_dose BETWEEN 20 AND 45 THEN '20_45'
                        ELSE 'fora' END AS faixa,
                   sexo,
                   COUNT(*)                        AS doses,
                   COUNT(DISTINCT co_paciente)     AS pessoas
              FROM dose_individual
             WHERE ano_dose = ? AND mes_dose IS NOT NULL
             GROUP BY cod_ibge_residencia, mes_dose, faixa, sexo
            """,
            (ano,),
        )
    ]


def unidades_por_ano(conexao: sqlite3.Connection, ano: int) -> list[dict]:
    """Quantas doses cada unidade aplicou no ano, e quantas pessoas distintas.

    ## Doses e pessoas são medidas diferentes

    Uma unidade que aplicou 1.000 doses em 600 pessoas fez um trabalho distinto
    de outra que aplicou 1.000 doses em 1.000 pessoas: a primeira acompanhou
    esquema, a segunda abriu esquema. Guardar as duas custa uma coluna e evita
    que a tela precise escolher qual história contar.

    ## O recorte de aplicação, de novo

    `filtro_aplicacao` está aqui pelo mesmo motivo dos outros agregados por
    município de aplicação, e vale POR ANO: num ano de extrato paulista, o
    arquivo guarda quem MORA em SP, e essa pessoa pode ter se vacinado em
    qualquer lugar — sem o recorte, uma unidade de Minas apareceria na lista com
    as doses que deu em paulistas, e quem lesse concluiria que é o movimento
    dela. Num ano de extrato nacional a premissa some, e o recorte sai.
    """
    return [
        dict(linha)
        for linha in _cursor(conexao).execute(
            f"""
            SELECT d.cnes                        AS cnes,
                   e.nome                        AS nome,
                   e.cod_ibge                    AS cod_ibge,
                   e.tipo                        AS tipo,
                   e.natureza                    AS natureza,
                   ? AS ano,
                   COUNT(*)                      AS doses,
                   COUNT(DISTINCT d.co_paciente) AS pessoas
              FROM dose_individual d
              JOIN estabelecimento e ON e.cnes = d.cnes
             WHERE d.ano_dose = ? AND d.cnes IS NOT NULL
               {filtro_aplicacao("d.ano_dose", "d.")}
             GROUP BY d.cnes
             ORDER BY doses DESC
            """,
            (ano, ano),
        )
    ]


def vacinados_por_coorte(
    conexao: sqlite3.Connection, ano_referencia: int, idade_min: int, idade_max: int
) -> dict[tuple[int, str, int], int]:
    """Pessoas que INICIARAM o esquema na janela, acumuladas até o ano pedido.

    Acumular importa: quem se vacinou em 2024 continua vacinado em 2025. Contar
    só o ano de referência mostraria a cobertura despencando toda vez que uma
    coorte termina de se vacinar, que é o oposto do que aconteceu.

    "Iniciaram" e não "têm alguma dose": ver a armadilha da janela no cabeçalho
    do módulo. Quem estreia na janela com 2ª dose já era vacinado antes de 2023,
    e somá-lo à semente da série antiga contaria a mesma pessoa duas vezes.
    """
    marcadores = ", ".join("?" for _ in DOSES_INICIAIS)
    consulta = f"""
        WITH estreia AS (
            SELECT co_paciente, cod_ibge_residencia, sexo, coorte, tipo_dose,
                   ROW_NUMBER() OVER (
                       PARTITION BY co_paciente ORDER BY ano_dose, rowid
                   ) AS ordem
            FROM dose_individual
            WHERE ano_dose <= ?
              AND cod_ibge_residencia IS NOT NULL
              AND sexo IN ('F', 'M')
        )
        SELECT cod_ibge_residencia, sexo, coorte, COUNT(DISTINCT co_paciente) AS pessoas
        FROM estreia
        WHERE ordem = 1
          AND tipo_dose IN ({marcadores})
          AND (? - coorte) BETWEEN ? AND ?
        GROUP BY cod_ibge_residencia, sexo, coorte
    """
    parametros = (ano_referencia, *DOSES_INICIAIS, ano_referencia, idade_min, idade_max)
    return {(l[0], l[1], l[2]): l[3] for l in conexao.execute(consulta, parametros)}


def entrada_de_fora_medida(conexao: sqlite3.Connection, ano_referencia: int) -> dict[int, dict]:
    """Doses aplicadas em cada município, separando morador de não morador.

    Esta é a medida que a série agregada não conseguia produzir, e é o núcleo do
    produto: onde o painel oficial mostra cobertura acima de 100% sem explicar,
    aqui a explicação é contada dose a dose.
    """
    consulta = """
        SELECT cod_ibge_aplicacao AS municipio,
               SUM(CASE WHEN cod_ibge_aplicacao = cod_ibge_residencia THEN 1 ELSE 0 END) AS de_morador,
               SUM(CASE WHEN cod_ibge_aplicacao <> cod_ibge_residencia THEN 1 ELSE 0 END) AS de_fora,
               COUNT(*) AS total
        FROM dose_individual
        WHERE ano_dose <= :ano AND cod_ibge_aplicacao IS NOT NULL
        GROUP BY cod_ibge_aplicacao
    """
    resultado = {}
    for l in conexao.execute(consulta, {"ano": ano_referencia}):
        resultado[l[0]] = {
            "doses_de_morador": l[1],
            "doses_de_fora": l[2],
            "doses_totais": l[3],
            # A fração que NÃO pertence à população do município. É o que
            # `qualidade_registro` só conseguia inferir de uma razão agregada.
            "fracao_de_fora": (l[2] / l[3]) if l[3] else None,
        }
    return resultado


def doses_por_estrategia(conexao: sqlite3.Connection) -> list[dict]:
    """Doses por município, ano, mês e estratégia de vacinação.

    É o que sustenta a tela de Campanhas, que até aqui era vazio declarado.
    A estratégia distingue o que aconteceu de fato: `Rotina` é o calendário
    correndo, `Vacinação Escolar` e `Intensificação` são ação dirigida,
    `Bloqueio` é resposta a caso. Somar tudo apagaria justamente a diferença
    que interessa a quem planeja campanha.

    `Serviço Privado` fica na tabela e NÃO é campanha: quem se vacinou na rede
    privada está vacinado, mas não foi o município que o alcançou.
    """
    # A FAIXA entra na chave.
    #
    # Sem ela, `idade_min`/`idade_max` diziam apenas o intervalo que aquele
    # grupo abrangia — nao davam como contar doses POR faixa. E a de 20 a 45 e
    # 12% do total em Sao Paulo: 443.535 doses que a tela nao tinha como
    # mostrar.
    consulta = f"""
        SELECT cod_ibge_aplicacao AS cod_ibge,
               ano_dose            AS ano,
               CASE WHEN idade_na_dose BETWEEN  9 AND 14 THEN '9_14'
                    WHEN idade_na_dose BETWEEN 15 AND 19 THEN '15_19'
                    WHEN idade_na_dose BETWEEN 20 AND 45 THEN '20_45'
                    ELSE 'fora' END AS faixa,
               estrategia,
               sexo,
               COUNT(*)                      AS doses,
               COUNT(DISTINCT co_paciente)   AS pessoas,
               MIN(idade_na_dose)            AS idade_min,
               MAX(idade_na_dose)            AS idade_max
        FROM dose_individual
        WHERE cod_ibge_aplicacao IS NOT NULL AND estrategia <> ''
          {filtro_aplicacao("ano_dose")}
        GROUP BY cod_ibge_aplicacao, ano_dose, faixa, estrategia, sexo
    """
    return [
        {
            "cod_ibge": l[0], "ano": l[1], "faixa": l[2], "estrategia": l[3],
            "sexo": l[4], "doses": l[5], "pessoas": l[6],
            "idade_min": l[7], "idade_max": l[8],
        }
        for l in conexao.execute(consulta)
    ]


def entrada_de_fora_por_ano(conexao: sqlite3.Connection) -> list[dict]:
    """Doses aplicadas em cada município, separando morador de não morador.

    A versão em `entrada_de_fora_medida` responde acumulado até um ano; esta
    devolve ano a ano, para virar tabela na base e alimentar tanto a tela de
    Anomalias quanto a procedência de cada município.

    É a medida que a série agregada não conseguia produzir. Onde o painel
    oficial mostra cobertura acima de 100% sem explicar, aqui a explicação é
    contada dose a dose.
    """
    consulta = f"""
        SELECT cod_ibge_aplicacao AS cod_ibge,
               ano_dose           AS ano,
               SUM(CASE WHEN cod_ibge_aplicacao = cod_ibge_residencia THEN 1 ELSE 0 END) AS de_morador,
               SUM(CASE WHEN cod_ibge_aplicacao <> cod_ibge_residencia THEN 1 ELSE 0 END) AS de_fora,
               COUNT(*) AS total
        FROM dose_individual
        WHERE cod_ibge_aplicacao IS NOT NULL AND cod_ibge_residencia IS NOT NULL
          {filtro_aplicacao("ano_dose")}
        GROUP BY cod_ibge_aplicacao, ano_dose
    """
    return [
        {
            "cod_ibge": l[0], "ano": l[1],
            "doses_de_morador": l[2], "doses_de_fora": l[3], "doses_totais": l[4],
            # `None` e não 0 quando não há dose: fração de zero doses não é zero
            # por cento, é pergunta sem denominador.
            "fracao_de_fora": (l[3] / l[4]) if l[4] else None,
        }
        for l in conexao.execute(consulta)
    ]


# Tipos que COMPLETAM o esquema sozinhos.
#
# Desde 2024 o calendario do HPV e de DOSE UNICA para 9 a 14 anos. Quem tem
# `Unica` esta completo, ponto. Antes disso o esquema era de duas doses, e so
# a soma de 1a com 2a completava.
DOSE_QUE_COMPLETA_SOZINHA = ("Única", "Dose", "Dose Inicial")
SEGUNDA_DOSE = ("2ª Dose", "2ª Dose Fracionada", "2ª Dose Dobrada")


def esquema_por_municipio(conexao: sqlite3.Connection, ano_referencia: int) -> list[dict]:
    """Quantas pessoas iniciaram e quantas completaram o esquema.

    ## Por que "abandono" nao e simplesmente 1a menos 2a

    A tela de Doses mostrava `secondDose` e `dropout` como `null` porque o
    TabNet nunca extraiu a 2a dose. O microdado tem: 672.187 doses de 2a dose em
    9 a 14 anos, 667.156 pessoas.

    Mas a conta ingenua — "quem tomou a 1a e nao tomou a 2a abandonou" — passou
    a estar errada em 2024, quando o calendario virou DOSE UNICA. Uma pessoa
    vacinada em 2025 com `Unica` esta completa; conta-la como abandono
    inventaria um problema que nao existe, e justamente no ano da campanha.

    Entao:
    - **completou** = tem `Unica` OU tem 1a E 2a
    - **so a primeira** = tem 1a, sem 2a e sem `Unica`

    O segundo grupo NAO e chamado de abandono nesta camada. Quem consome decide
    como ler, sabendo o regime de cada ano.
    """
    marcadores_unica = ", ".join("?" for _ in DOSE_QUE_COMPLETA_SOZINHA)
    marcadores_segunda = ", ".join("?" for _ in SEGUNDA_DOSE)
    consulta = f"""
        WITH por_pessoa AS (
            SELECT cod_ibge_residencia AS cod_ibge,
                   sexo,
                   co_paciente,
                   MAX(CASE WHEN tipo_dose IN ({marcadores_unica}) THEN 1 ELSE 0 END) AS tem_unica,
                   MAX(CASE WHEN tipo_dose = '1ª Dose' THEN 1 ELSE 0 END)             AS tem_primeira,
                   MAX(CASE WHEN tipo_dose IN ({marcadores_segunda}) THEN 1 ELSE 0 END) AS tem_segunda
            FROM dose_individual
            WHERE ano_dose <= ?
              AND cod_ibge_residencia IS NOT NULL
              AND sexo IN ('F', 'M')
              AND idade_na_dose BETWEEN 9 AND 14
            GROUP BY cod_ibge_residencia, sexo, co_paciente
        )
        SELECT cod_ibge, sexo,
               COUNT(*)                                                    AS iniciaram,
               SUM(CASE WHEN tem_unica = 1 OR (tem_primeira = 1 AND tem_segunda = 1)
                        THEN 1 ELSE 0 END)                                 AS completaram,
               SUM(CASE WHEN tem_unica = 0 AND tem_primeira = 1 AND tem_segunda = 0
                        THEN 1 ELSE 0 END)                                 AS so_primeira,
               SUM(tem_segunda)                                            AS com_segunda
        FROM por_pessoa
        GROUP BY cod_ibge, sexo
    """
    parametros = (*DOSE_QUE_COMPLETA_SOZINHA, *SEGUNDA_DOSE, ano_referencia)
    return [
        {
            "cod_ibge": l[0], "sexo": l[1], "ano": ano_referencia,
            "iniciaram": l[2], "completaram": l[3],
            "so_primeira": l[4], "com_segunda": l[5],
        }
        for l in conexao.execute(consulta, parametros)
    ]
