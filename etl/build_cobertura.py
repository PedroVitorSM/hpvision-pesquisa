"""
Ponto de entrada do ETL. Idempotente: rodar duas vezes dá o mesmo resultado.

    python etl/build_cobertura.py --fonte snapshot --saida data/processed/reconstruido.sqlite
    python etl/build_cobertura.py --fonte rede     --saida data/processed/hpvision.sqlite

## As duas fontes não são equivalentes, e a diferença é o ponto

`--fonte rede` é o que a especificação pede: buscar o dado bruto e construir a
base do zero. Em 26/08/2026 ele **falha por projeto**, porque o TabNet de
imunizações foi retirado do ar (ver `fontes/tabnet.py`). Falhar alto é a
resposta correta: a alternativa seria produzir um SQLite que parece
reconstruído e não é.

`--fonte snapshot` reconstrói a saída a partir das tabelas BRUTAS do snapshot
existente. Isso prova a transformação — e só ela. Não prova que a consulta foi
refeita, e este arquivo não deixa confundir os dois.

## O rótulo mudou em 18/09/2026, e a razão é uma medição

Até então esse caminho gravava `origem_do_insumo = 'SNAPSHOT_EXISTENTE'`, com a
observação "NÃO é download da fonte primária" — e a tela repetia isso ao leitor.
Era falso sobre a ORIGEM do dado: as tabelas brutas vieram de uma consulta ao
TabNet/DATASUS feita em 13/08/2026, arquivada em `nosso/data/raw/tabnet/`.

O que confundia era o TabNet parecer fora do ar: o caminho antigo (`pni/cnv/…`)
morreu antes daquela extração, e três reconferências testaram só ele. Pelo
caminho certo (`dhdat.exe?bd_pni/dpnibr.def`) a fonte responde, e em 18/09 a
consulta foi REFEITA: SP/2022 e SP/2014, feminino e masculino, primeira dose —
os mesmos números da base, zero de diferença. Evidência e conferidor em
`nosso/evidencia/tabnet-2026-09-18/`.

Então o rótulo passou a dizer de onde o dado VEIO (`DOWNLOAD_TABNET`), e a
observação diz o que este caminho faz e o que ele não faz: reconstrói a partir
das tabelas arquivadas, sem consultar de novo.

## Por que a saída é um arquivo novo, e não o mesmo

Sobrescrever `hpvision.sqlite` durante a reconstrução destruiria o único
exemplar do insumo bruto — que hoje é a única cópia existente dele, já que a
fonte primária não responde. O padrão é escrever em outro caminho e comparar.
"""

from __future__ import annotations

import argparse
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from etl.fontes import nacional, snapshot, tabnet  # noqa: E402

# ── a procedência que o caminho `snapshot` grava ──────────────────────────────
#
# Fora da função porque não é detalhe de implementação: é a frase que a tela de
# Fontes de Dados mostra ao leitor, palavra por palavra, e o rótulo que ela lê
# para decidir se anuncia download verificado. Mudar aqui muda o que o produto
# AFIRMA — ver o cabeçalho deste arquivo.
ORIGEM_DO_INSUMO = "DOWNLOAD_TABNET"
OBSERVACAO_DO_INSUMO = (
    "Doses de 2014–2022 baixadas do TabNet/DATASUS em 13/08/2026 (formulário "
    "bd_pni/dpnibr.def) e arquivadas em nosso/data/raw/tabnet/. A fonte foi "
    "consultada de novo em 18/09/2026 e devolveu os mesmos números, sem "
    "divergência. Esta base foi reconstruída a partir das tabelas arquivadas, "
    "não de uma consulta nova. De 2023 em diante as doses vêm do microdado do "
    "PNI, baixado direto do Ministério."
)

# A mesma coisa para o caminho `rede`, que desde 18/09/2026 constrói o PAÍS a
# partir do bruto primário gravado — ver `fontes/nacional.py`.
OBSERVACAO_NACIONAL = (
    "Doses de 2014–2022 dos 5.570 municípios baixadas do TabNet/DATASUS em "
    "18/09/2026 (formulário bd_pni/dpnibr.def); a extração paulista de 13/08/2026 "
    "foi reproduzida nela sem divergência. População 2014–2021 calculada dos "
    "Censos 2010 e 2022 e das estimativas anuais do IBGE, pelo mesmo método da "
    "série paulista. De 2023 em diante as doses vêm do microdado do PNI, baixado "
    "direto do Ministério."
)
from etl.transformacoes import cobertura as tr_cobertura  # noqa: E402
from etl.transformacoes import lacuna as tr_lacuna  # noqa: E402
from etl.transformacoes import qualidade as tr_qualidade  # noqa: E402

ANO_FINAL_PADRAO = 2022
CAMINHO_INSUMO_PADRAO = Path("data/processed/hpvision.sqlite")

ESQUEMA = """
CREATE TABLE municipio (
    cod_ibge             INTEGER PRIMARY KEY,
    nome                 TEXT NOT NULL,
    uf                   TEXT NOT NULL,
    pop_total            INTEGER,
    porte                TEXT,
    regiao_imediata      TEXT,
    regiao_intermediaria TEXT,
    geometria            TEXT
);
CREATE TABLE populacao (
    cod_ibge   INTEGER NOT NULL, ano INTEGER NOT NULL, sexo TEXT NOT NULL,
    idade      INTEGER NOT NULL, quantidade REAL NOT NULL, fonte TEXT NOT NULL,
    PRIMARY KEY (cod_ibge, ano, sexo, idade)
);
CREATE TABLE doses_municipio_ano (
    cod_ibge INTEGER NOT NULL, ano INTEGER NOT NULL, imunobiologico TEXT NOT NULL,
    codigo_origem TEXT, fonte TEXT NOT NULL, filtro_dose TEXT NOT NULL, quantidade REAL NOT NULL,
    PRIMARY KEY (cod_ibge, ano, imunobiologico)
);
CREATE TABLE doses_uf_ano_idade (
    uf TEXT NOT NULL, ano INTEGER NOT NULL, imunobiologico TEXT NOT NULL,
    idade INTEGER NOT NULL, proporcao REAL NOT NULL,
    PRIMARY KEY (uf, ano, imunobiologico, idade)
);
CREATE TABLE cobertura (
    cod_ibge INTEGER NOT NULL REFERENCES municipio(cod_ibge),
    ano_referencia INTEGER NOT NULL, ano_nascimento INTEGER NOT NULL,
    idade_em_referencia INTEGER NOT NULL, sexo TEXT NOT NULL,
    doses_estimadas REAL NOT NULL, pop_alvo REAL NOT NULL,
    cobertura_pct REAL,
    acima_de_100 INTEGER NOT NULL DEFAULT 0,
    fonte TEXT NOT NULL, regime TEXT NOT NULL, metodo_calculo TEXT NOT NULL,
    porte TEXT NOT NULL, calculado_em TEXT NOT NULL,
    PRIMARY KEY (cod_ibge, ano_referencia, ano_nascimento, sexo)
);
CREATE TABLE qualidade_registro (
    cod_ibge INTEGER NOT NULL REFERENCES municipio(cod_ibge),
    sexo TEXT NOT NULL, doses_registradas INTEGER NOT NULL,
    coortes_avaliadas INTEGER NOT NULL, elegiveis_estimados REAL NOT NULL,
    razao_registro REAL NOT NULL, classificacao TEXT NOT NULL,
    PRIMARY KEY (cod_ibge, sexo)
);
/* A tabela que responde a pergunta do produto: quantas pessoas faltam.
   `faltam_est` é NULL quando qualquer termo é NULL — nunca 0, nunca um valor
   plausível preenchido por conveniência. */
CREATE TABLE lacuna_vacinal (
    cod_ibge          INTEGER NOT NULL REFERENCES municipio(cod_ibge),
    ano_referencia    INTEGER NOT NULL,
    coorte_nascimento INTEGER,
    sexo              TEXT    NOT NULL,
    faixa             TEXT    NOT NULL,
    pop_alvo          INTEGER,
    vacinados_est     INTEGER,
    faltam_est        INTEGER,
    faltam_min        INTEGER,
    faltam_max        INTEGER,
    excesso_registro  INTEGER,
    confiabilidade    TEXT    NOT NULL,
    metodo_calculo    TEXT    NOT NULL,
    calculado_em      TEXT    NOT NULL
);
CREATE INDEX idx_lacuna_mun_ano ON lacuna_vacinal(cod_ibge, ano_referencia);
CREATE INDEX idx_lacuna_faixa ON lacuna_vacinal(ano_referencia, faixa, confiabilidade);
/* A procedência do INSUMO fica gravada na própria base. Sem isto, um SQLite
   reconstruído a partir do snapshot é indistinguível de um vindo da fonte
   primária — e essa confusão é exatamente o defeito que este projeto combate. */
CREATE TABLE procedencia (
    gerado_em          TEXT NOT NULL,
    origem_do_insumo   TEXT NOT NULL,
    ano_final          INTEGER NOT NULL,
    observacao         TEXT
);
CREATE INDEX idx_cob_mun_ano ON cobertura(cod_ibge, ano_referencia);
CREATE INDEX idx_cob_ano_sexo ON cobertura(ano_referencia, sexo);
"""


def carregar_insumos(fonte: str, caminho_insumo: Path) -> tuple[dict, str]:
    if fonte == "snapshot":
        return snapshot.carregar(caminho_insumo), ORIGEM_DO_INSUMO
    # `rede`: o Brasil, do bruto primário gravado (TabNet + IBGE). Refazer a
    # consulta ao TabNet é `tabnet.baixar_…`; construir não precisa de rede.
    return nacional.carregar(caminho_insumo), ORIGEM_DO_INSUMO


def construir(fonte: str, saida: Path, caminho_insumo: Path, ano_final: int) -> None:
    insumos, origem = carregar_insumos(fonte, caminho_insumo)

    saida.parent.mkdir(parents=True, exist_ok=True)
    # Grava num arquivo temporário e só substitui o destino no fim: se algo falhar
    # no meio, a base anterior continua intacta.
    tmp = saida.with_name(f"{saida.name}.tmp")
    if tmp.exists():
        tmp.unlink()

    conexao = sqlite3.connect(tmp)
    try:
        conexao.executescript(ESQUEMA)

        conexao.executemany(
            "INSERT INTO municipio VALUES (:cod_ibge,:nome,:uf,:pop_total,:porte,"
            ":regiao_imediata,:regiao_intermediaria,:geometria)",
            insumos["municipios"].values(),
        )
        conexao.executemany(
            "INSERT INTO populacao VALUES (?,?,?,?,?,?)",
            [(c, a, s, i, q, insumos["fonte_populacao"].get((c, a, s, i), "DESCONHECIDA"))
             for (c, a, s, i), q in insumos["populacao"].items()],
        )
        conexao.executemany(
            "INSERT INTO doses_municipio_ano VALUES (?,?,?,?,?,?,?)",
            [(c, a, im, *insumos["origem_doses"].get((c, a, im), (None, "1a_dose"))[:1],
              "TABNET", insumos["origem_doses"].get((c, a, im), (None, "1a_dose"))[1], q)
             for (c, a, im), q in insumos["doses_municipais"].items()],
        )
        # O "SP" fixo valia enquanto a proporção vinha de um estado só. Com a série
        # nacional a UF vem na chave, e é ela que se grava.
        conexao.executemany(
            "INSERT INTO doses_uf_ano_idade VALUES (?,?,?,?,?)",
            [(chave[0], *chave[1:], p) if len(chave) == 4 else ("SP", *chave, p)
             for chave, p in insumos["proporcoes_estaduais"].items()],
        )

        linhas_cobertura = tr_cobertura.calcular(
            insumos["municipios"], insumos["doses_municipais"],
            insumos["proporcoes_estaduais"], insumos["populacao"], ano_final,
        )
        conexao.executemany(
            "INSERT INTO cobertura VALUES (:cod_ibge,:ano_referencia,:ano_nascimento,"
            ":idade_em_referencia,:sexo,:doses_estimadas,:pop_alvo,:cobertura_pct,"
            ":acima_de_100,:fonte,:regime,:metodo_calculo,:porte,:calculado_em)",
            linhas_cobertura,
        )

        linhas_qualidade = tr_qualidade.calcular(
            sorted(insumos["municipios"]), insumos["doses_municipais"],
            insumos["populacao"], ano_final,
        )
        conexao.executemany(
            "INSERT INTO qualidade_registro VALUES (:cod_ibge,:sexo,:doses_registradas,"
            ":coortes_avaliadas,:elegiveis_estimados,:razao_registro,:classificacao)",
            linhas_qualidade,
        )

        # A lacuna depende de `qualidade_registro`, então vem depois dela.
        indice_qualidade = {(l["cod_ibge"], l["sexo"]): l for l in linhas_qualidade}
        # O resíduo — a fração das doses do estado aplicada FORA de 9 a 14 — é por
        # estado na série nacional, e de um estado só no formato antigo.
        nacional_ = len(next(iter(insumos["proporcoes_estaduais"]))) == 4
        residuo = {}
        for chave, _p in insumos["proporcoes_estaduais"].items():
            if nacional_:
                uf, ano, imuno, _idade = chave
                k = (uf, ano, imuno[-1])
            else:
                ano, imuno, _idade = chave
                k = (ano, imuno[-1])
            residuo[k] = residuo.get(k, 0.0) + _p
        residuo = {k: 1.0 - v for k, v in residuo.items()}
        uf_de = {cod: m["uf"] for cod, m in insumos["municipios"].items()} if nacional_ else None

        linhas_lacuna = tr_lacuna.calcular(linhas_cobertura, indice_qualidade, residuo, uf_de=uf_de)
        conexao.executemany(
            "INSERT INTO lacuna_vacinal VALUES (:cod_ibge,:ano_referencia,:coorte_nascimento,"
            ":sexo,:faixa,:pop_alvo,:vacinados_est,:faltam_est,:faltam_min,:faltam_max,"
            ":excesso_registro,:confiabilidade,:metodo_calculo,:calculado_em)",
            linhas_lacuna,
        )

        conexao.executescript(tr_cobertura.SQL_VIEW_COBERTURA_9_14)
        conexao.executescript(tr_cobertura.SQL_VIEW_RANKING)
        conexao.execute(
            "INSERT INTO procedencia VALUES (?,?,?,?)",
            (
                datetime.now(timezone.utc).isoformat(timespec="seconds"),
                origem,
                ano_final,
                (OBSERVACAO_NACIONAL if fonte == "rede" else OBSERVACAO_DO_INSUMO)
                if origem == ORIGEM_DO_INSUMO else None,
            ),
        )
        conexao.commit()

        print(f"cobertura:          {len(linhas_cobertura)} linhas")
        print(f"lacuna_vacinal:     {len(linhas_lacuna)} linhas")
        print(f"qualidade_registro: {len(linhas_qualidade)} linhas")
        print(f"cobertura_9_14:     {conexao.execute('SELECT COUNT(*) FROM cobertura_9_14').fetchone()[0]} linhas")
        print(f"origem do insumo:   {origem}")
        print(f"escrito em:         {saida}")
    except Exception:
        conexao.close()
        if tmp.exists():
            tmp.unlink()
        raise
    conexao.close()
    tmp.replace(saida)


def main() -> int:
    p = argparse.ArgumentParser(description="Reconstrói a base de cobertura do HPVISION.")
    p.add_argument("--fonte", choices=("rede", "snapshot"), default="rede",
                   help="'rede' constrói o Brasil do bruto primário gravado (TabNet + "
                        "IBGE); 'snapshot' reaproveita as tabelas já na base.")
    p.add_argument("--saida", type=Path, default=Path("data/processed/reconstruido.sqlite"))
    p.add_argument("--insumo", type=Path, default=CAMINHO_INSUMO_PADRAO)
    p.add_argument("--ano-final", type=int, default=ANO_FINAL_PADRAO)
    args = p.parse_args()

    try:
        construir(args.fonte, args.saida, args.insumo, args.ano_final)
    except tabnet.FonteIndisponivel as erro:
        print(f"\nFONTE INDISPONÍVEL\n\n{erro}\n", file=sys.stderr)
        return 3
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
