"""Cadastro das unidades que aplicaram HPV: nome fantasia, endereço e telefone.

O microdado da RNDS só traz a RAZÃO SOCIAL do estabelecimento ("PREFEITURA DO MUNICIPIO DE SAO PAULO"),
igual para dezenas de postos diferentes. O nome que a pessoa reconhece (nome fantasia) vem da API
pública de dados abertos do Ministério da Saúde (CNES). Só leitura, sem chave.

Uso:  python3 etl/fontes/cnes_cadastro.py            # baixa o que falta (retoma de onde parou)
      python3 etl/fontes/cnes_cadastro.py --gravar   # grava a tabela unidade_cadastro no SQLite
O cache fica em data/bruto/cnes/cadastro.jsonl (uma linha por CNES; `{"cnes": ..., "erro": 404}` quando não existe).
"""
import json, sqlite3, sys, time, urllib.request, urllib.error, concurrent.futures as cf
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
BANCO = RAIZ / "data" / "processed" / "hpvision.sqlite"
CACHE = RAIZ / "data" / "bruto" / "cnes" / "cadastro.jsonl"
URL = "https://apidadosabertos.saude.gov.br/cnes/estabelecimentos/{}"

def cnes_da_base():
    c = sqlite3.connect(f"file:{BANCO}?mode=ro", uri=True)
    return [r[0] for r in c.execute("SELECT DISTINCT cnes FROM unidade_aplicadora ORDER BY cnes")]

def feitos():
    if not CACHE.exists():
        return set()
    return {json.loads(l)["cnes"] for l in CACHE.open() if l.strip()}

def buscar(cnes):
    for tentativa in range(4):
        try:
            with urllib.request.urlopen(URL.format(int(cnes)), timeout=25) as r:
                d = json.load(r)
            return {"cnes": cnes, "fantasia": d.get("nome_fantasia"), "razao": d.get("nome_razao_social"),
                    "endereco": d.get("endereco_estabelecimento"), "numero": d.get("numero_estabelecimento"),
                    "bairro": d.get("bairro_estabelecimento"), "cep": d.get("codigo_cep_estabelecimento"),
                    "telefone": d.get("numero_telefone_estabelecimento"),
                    "lat": d.get("latitude_estabelecimento_decimo_grau"), "lng": d.get("longitude_estabelecimento_decimo_grau")}
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return {"cnes": cnes, "erro": 404}
            time.sleep(2 * (tentativa + 1))
        except Exception:
            time.sleep(2 * (tentativa + 1))
    return None  # tenta de novo na próxima execução

def baixar():
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    falta = [c for c in cnes_da_base() if c not in feitos()]
    print(f"{len(falta)} CNES a buscar", flush=True)
    ok = 0
    with CACHE.open("a") as f, cf.ThreadPoolExecutor(16) as ex:
        for r in ex.map(buscar, falta):
            if r:
                f.write(json.dumps(r, ensure_ascii=False) + "\n"); ok += 1
                if ok % 1000 == 0:
                    f.flush(); print(ok, flush=True)
    print("fim", ok, flush=True)

def gravar():
    c = sqlite3.connect(BANCO)
    c.execute("DROP TABLE IF EXISTS unidade_cadastro")
    c.execute("""CREATE TABLE unidade_cadastro (cnes TEXT PRIMARY KEY, fantasia TEXT, endereco TEXT, bairro TEXT,
                 cep TEXT, telefone TEXT, lat REAL, lng REAL)""")
    n = 0
    for l in CACHE.open():
        d = json.loads(l)
        if d.get("erro"):
            continue
        fant = (d.get("fantasia") or "").strip() or None
        end = " ".join(x for x in [(d.get("endereco") or "").strip(), str(d.get("numero") or "").strip()] if x) or None
        c.execute("INSERT OR REPLACE INTO unidade_cadastro VALUES (?,?,?,?,?,?,?,?)",
                  (d["cnes"], fant, end, (d.get("bairro") or "").strip() or None, d.get("cep"), (d.get("telefone") or "").strip() or None, d.get("lat"), d.get("lng")))
        n += 1
    c.commit()
    print("gravadas", n)

if __name__ == "__main__":
    gravar() if "--gravar" in sys.argv else baixar()
