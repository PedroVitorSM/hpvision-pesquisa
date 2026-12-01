"""Doses de TODAS as vacinas do PNI (RNDS), agregadas por mês, sem guardar nada individual.

Reusa o fluxo em streaming de `pni_microdado` (o arquivo mensal de ~1,8 GB nunca existe inteiro no disco)
e agrega na hora: (vacina, UF, município de residência, faixa etária, sexo, dose) -> quantidade de doses.
Não guarda `co_paciente`, nome nem data individual: só contagens, o que serve ao filtro por doença do app.

Uso:  python3 etl/fontes/pni_agregado.py --ano 2025            # baixa os meses que faltam (retoma)
      python3 etl/fontes/pni_agregado.py --ano 2025 --mes jan  # um mês
      python3 etl/fontes/pni_agregado.py --gravar              # grava os resumos (dda_*) e imunobiologico no SQLite
      python3 etl/fontes/pni_agregado.py --encolher            # banco antigo: troca doses_doenca_ano pelos resumos
"""
from __future__ import annotations

import argparse, csv, gzip, re, sqlite3, sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pni_microdado as pni  # noqa: E402

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "bruto" / "pni_agregado"
BANCO = RAIZ / "data" / "processed" / "hpvision.sqlite"

# sigla/descrição do imunobiológico -> doença do app. A primeira regra que casar vale; o que não casar fica sem doença.
REGRAS = [
    ("hpv", r"\bHPV"),
    ("covid-19", r"\bCOV|COVID|SARS|CORONAV"),
    ("influenza", r"\bINF\d|INFH1N1|INFLUENZA|\bFLU\b"),
    ("dengue", r"DENGUE"),
    ("triplice-viral", r"\bSCR|\bSR\b|TRIPLICE|TETRA ?VIRAL|SARAMPO|RUBEOLA|CAXUMBA"),
    ("febre-amarela", r"\bVFA\b|\bFA\b|FEBRE AMARELA"),
    ("hepatite-a", r"\bHA(INF|AD)?\b|HA VIROSSOMAL|HEP(ATITE)? ?A\b"),
    ("hepatite-b", r"HEP(ATITE)? ?B\b|\bHB\b"),
    ("meningite", r"MENING|\bMEN ?(B|C|ACWY)\b"),
    ("poliomielite", r"\bVIP\b|\bVOP\b|POLIO"),
    ("dtp", r"PENTA|\bDTP|\bDT\b|\bDTPA|HEXA|TETRAVALENTE|DIFTERIA|COQUELUCHE|TETANO"),
    ("rotavirus", r"ROTA"),
    ("pneumococo", r"\bVPC\d+|\bVPP\d+|PNEUMO"),
    ("varicela", r"\bVZ\b|VARICELA"),
    ("tuberculose", r"\bBCG\b"),
]


def doenca_de(texto: str) -> str | None:
    t = (texto or "").upper()
    for chave, rx in REGRAS:
        if re.search(rx, t):
            return chave
    return None


def faixa_de(idade: str) -> str:
    try:
        i = int(float(idade))
    except ValueError:
        return "ign"
    for lim, nome in [(1, "0"), (5, "1-4"), (9, "5-8"), (15, "9-14"), (20, "15-19"), (30, "20-29"), (60, "30-59")]:
        if i < lim:
            return nome
    return "60+"


def agregar_mes(ano: int, mes: str) -> Path:
    destino = SAIDA / f"agg_{ano}_{mes}.csv.gz"
    if destino.exists():
        print("já existe:", destino.name, flush=True)
        return destino
    SAIDA.mkdir(parents=True, exist_ok=True)
    url = pni.URL_MENSAL.format(mes=mes, ano=ano)
    cont: Counter = Counter()
    desc: dict[str, str] = {}
    leitor = None; idx: dict[str, int] = {}
    n = 0
    for linha in pni._fluxo_de_linhas(url):
        if leitor is None:
            cab = next(csv.reader([linha], delimiter=";", quotechar='"'))
            idx = {c.strip().lower(): i for i, c in enumerate(cab)}
            leitor = True
            continue
        if not linha.strip():
            continue
        try:
            c = next(csv.reader([linha], delimiter=";", quotechar='"'))
            g = lambda k: c[idx[k]].strip() if k in idx and idx[k] < len(c) else ""
            vac = g("co_vacina"); sig = g("sg_imunobiologico") or g("sg_vacina")
            ds = g("ds_vacina") or g("ds_imunobiologico")
            cont[(vac, sig, g("sg_uf_paciente"), g("co_municipio_paciente"), faixa_de(g("nu_idade_paciente")), g("tp_sexo_paciente") or "I", g("co_dose_vacina"))] += 1
            if vac not in desc:
                desc[vac] = ds or sig
        except Exception:
            continue
        n += 1
        if n % 2_000_000 == 0:
            print(f"  {ano}/{mes}: {n:,} linhas".replace(",", "."), flush=True)
    tmp = destino.with_suffix(".tmp")
    with gzip.open(tmp, "wt", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["co_vacina", "sg_imunobiologico", "ds_vacina", "uf", "cod_municipio", "faixa", "sexo", "dose", "doses"])
        for (vac, sig, uf, mun, faixa, sexo, dose), q in cont.items():
            w.writerow([vac, sig, desc.get(vac, ""), uf, mun, faixa, sexo, dose, q])
    tmp.rename(destino)
    print(f"gravado {destino.name}: {n:,} linhas -> {len(cont):,} combinações".replace(",", "."), flush=True)
    return destino


def rollups(c: sqlite3.Connection | None = None) -> None:
    """Tabelas pequenas derivadas de `doses_doenca_ano`, para as telas responderem em milissegundos.

    A tabela principal tem ~14 milhões de linhas (município x faixa x sexo x dose x sigla). Somar isso a cada pedido leva
    segundos e, como o SQLite da API é síncrono, trava a API inteira. Aqui as somas ficam prontas:
      - dda_ano: doenças e anos disponíveis (cobertura do catálogo);
      - dda_uf:  doses por UF e dimensão (faixa, sexo, dose, sigla) — serve UF e Brasil;
      - dda_mun: doses por município (ranking "municípios com mais doses");
      - dda_mun_dim: doses de um município em cada dimensão separada (faixa, sexo, dose, sigla), a tela de um
        município. Guarda as quatro somas, não o cruzamento delas: é o que deixa apagar a tabela principal (018).
    """
    fechar = c is None
    c = c or sqlite3.connect(BANCO)
    if c.execute("SELECT COUNT(*) FROM sqlite_master WHERE name = 'doses_doenca_ano'").fetchone()[0] == 0:
        # banco encolhido: apagar os resumos aqui os perderia de vez (a tabela de onde saem não existe mais)
        raise RuntimeError("doses_doenca_ano não existe (banco encolhido): rode --gravar a partir dos agg_*.csv.gz")
    for t in ("dda_ano", "dda_uf", "dda_mun", "dda_mun_dim"):
        c.execute(f"DROP TABLE IF EXISTS {t}")
    c.execute("CREATE TABLE dda_ano AS SELECT doenca, ano, SUM(doses) AS doses FROM doses_doenca_ano WHERE doenca IS NOT NULL GROUP BY doenca, ano")
    c.execute("CREATE INDEX idx_dda_ano ON dda_ano(doenca, ano)")
    c.execute("""CREATE TABLE dda_uf AS SELECT doenca, ano, uf, faixa, sexo, dose, sigla, SUM(doses) AS doses
                 FROM doses_doenca_ano WHERE doenca IS NOT NULL GROUP BY doenca, ano, uf, faixa, sexo, dose, sigla""")
    c.execute("CREATE INDEX idx_dda_uf ON dda_uf(doenca, ano, uf)")
    c.execute("""CREATE TABLE dda_mun AS SELECT doenca, ano, uf, cod_ibge, SUM(doses) AS doses
                 FROM doses_doenca_ano WHERE doenca IS NOT NULL GROUP BY doenca, ano, uf, cod_ibge""")
    c.execute("CREATE INDEX idx_dda_mun ON dda_mun(doenca, ano, uf)")
    c.execute("""CREATE TABLE dda_mun_dim (doenca TEXT, ano INT, cod_ibge INT, dim TEXT, valor TEXT, doses INT,
                 PRIMARY KEY (doenca, ano, cod_ibge, dim, valor)) WITHOUT ROWID""")
    for dim in ("faixa", "sexo", "dose", "sigla"):
        c.execute(f"""INSERT INTO dda_mun_dim SELECT doenca, ano, cod_ibge, '{dim}', COALESCE({dim}, ''), SUM(doses)
                      FROM doses_doenca_ano WHERE doenca IS NOT NULL AND cod_ibge IS NOT NULL
                      GROUP BY doenca, ano, cod_ibge, COALESCE({dim}, '')""")
    c.commit()
    for t in ("dda_ano", "dda_uf", "dda_mun", "dda_mun_dim"):
        print(t, c.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0], "linhas")
    if fechar:
        c.close()


def encolher(c: sqlite3.Connection | None = None) -> bool:
    """Troca `doses_doenca_ano` (~14 milhões de linhas, 71% do banco) pelos resumos e compacta o arquivo (decisão 018).

    Devolve False, sem mexer em nada, se a tabela grande já não existe: rodar duas vezes não apaga os resumos.
    """
    fechar = c is None
    c = c or sqlite3.connect(BANCO)
    try:
        if c.execute("SELECT COUNT(*) FROM sqlite_master WHERE name = 'doses_doenca_ano'").fetchone()[0] == 0:
            print("doses_doenca_ano não existe: o banco já está encolhido, nada a fazer")
            return False
        rollups(c)
        c.execute("DROP TABLE doses_doenca_ano")
        c.commit()
        c.execute("VACUUM")
        return True
    finally:
        if fechar:
            c.close()


def gravar() -> None:
    c = sqlite3.connect(BANCO)
    c.execute("DROP TABLE IF EXISTS doses_doenca_ano"); c.execute("DROP TABLE IF EXISTS imunobiologico")
    c.execute("""CREATE TABLE doses_doenca_ano (doenca TEXT, co_vacina TEXT, sigla TEXT, ano INTEGER, uf TEXT, cod_ibge INTEGER,
                 faixa TEXT, sexo TEXT, dose TEXT, doses INTEGER)""")
    c.execute("CREATE INDEX idx_dda ON doses_doenca_ano(doenca, ano, uf)")
    c.execute("CREATE TABLE imunobiologico (co_vacina TEXT PRIMARY KEY, sigla TEXT, descricao TEXT, doenca TEXT)")
    mun = {str(r[0])[:6]: r[0] for r in c.execute("SELECT cod_ibge FROM municipio")}
    vistos: dict[str, tuple] = {}
    for arq in sorted(SAIDA.glob("agg_*.csv.gz")):
        ano = int(re.search(r"agg_(\d{4})_", arq.name).group(1))
        lote = []
        with gzip.open(arq, "rt", encoding="utf-8") as f:
            for r in csv.DictReader(f, delimiter=";"):
                doenca = doenca_de(f'{r["sg_imunobiologico"]} {r["ds_vacina"]}')
                vistos.setdefault(r["co_vacina"], (r["sg_imunobiologico"], r["ds_vacina"], doenca))
                lote.append((doenca, r["co_vacina"], r["sg_imunobiologico"], ano, r["uf"], mun.get(r["cod_municipio"][:6]), r["faixa"], r["sexo"], r["dose"], int(r["doses"])))
        c.executemany("INSERT INTO doses_doenca_ano VALUES (?,?,?,?,?,?,?,?,?,?)", lote)
        print("carregado", arq.name, len(lote))
    c.executemany("INSERT INTO imunobiologico VALUES (?,?,?,?)", [(k, *v) for k, v in vistos.items()])
    c.commit()
    sem_mun_linhas, sem_mun_doses = c.execute("SELECT COUNT(*), COALESCE(SUM(doses), 0) FROM doses_doenca_ano WHERE cod_ibge IS NULL").fetchone()
    print(f"cod_ibge IS NULL: {sem_mun_linhas} linhas ({sem_mun_doses} doses)")
    for d, n in c.execute("SELECT COALESCE(doenca,'(sem doença)'), SUM(doses) FROM doses_doenca_ano GROUP BY doenca ORDER BY 2 DESC"):
        print(f"{d}: {n:,}".replace(",", "."))
    encolher(c)
    c.close()


def executar_ano(ano: int, mes: str | None = None) -> int:
    falhas = []
    for m in ([mes] if mes else pni.MESES):
        try:
            agregar_mes(ano, m)
        except Exception as e:  # mês ainda não publicado ou conexão caiu: segue para o próximo, mas o resultado final denuncia
            print("falhou", ano, m, "->", e, flush=True)
            falhas.append(m)
    if falhas:
        print("MESES COM FALHA:", ", ".join(falhas), flush=True)
        return 1
    return 0


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--ano", type=int); ap.add_argument("--mes"); ap.add_argument("--gravar", action="store_true"); ap.add_argument("--rollups", action="store_true")
    ap.add_argument("--encolher", action="store_true")
    a = ap.parse_args()
    if a.encolher:
        encolher()
    elif a.rollups:
        rollups()
    elif a.gravar:
        gravar()
    elif a.ano:
        sys.exit(executar_ano(a.ano, a.mes))
