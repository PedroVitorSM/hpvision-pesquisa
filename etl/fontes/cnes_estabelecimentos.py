"""Cadastro de estabelecimentos de saúde (CNES): hospitais, UPAs/pronto atendimento, UBS/postos, imunização e afins.

Fonte: API pública de dados abertos do Ministério da Saúde (CNES), só leitura, sem chave.
Baixa por UF e tipo de unidade, com paginação, e guarda tudo em data/bruto/cnes/estabelecimentos.jsonl
(retoma de onde parou). Depois `--gravar` cria as tabelas `estabelecimento` e `tipo_unidade` no SQLite.

Uso:  python3 etl/fontes/cnes_estabelecimentos.py             # baixa o que falta
      python3 etl/fontes/cnes_estabelecimentos.py --gravar    # grava no SQLite
      python3 etl/fontes/cnes_estabelecimentos.py --uf 53     # só uma UF (teste)
Regras: guarda só o que é público (esfera municipal, estadual ou federal) OU hospital/UPA (qualquer esfera, marcado como privado).
"""
import json, sqlite3, sys, time, urllib.request, urllib.error, concurrent.futures as cf
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
BANCO = RAIZ / "data" / "processed" / "hpvision.sqlite"
CACHE = RAIZ / "data" / "bruto" / "cnes" / "estabelecimentos.jsonl"
BASE = "https://apidadosabertos.saude.gov.br/cnes/estabelecimentos"
TIPOS_URL = "https://apidadosabertos.saude.gov.br/cnes/tipounidades?limit=100"

UFS = [11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 28, 29, 31, 32, 33, 35, 41, 42, 43, 50, 51, 52, 53]
# grupo mostrado no app -> códigos de tipo de unidade do CNES
GRUPOS = {
    "hospital": [5, 7, 15, 62],
    "upa": [73, 20, 21],
    "atencao_basica": [1, 2, 71, 74],
    "imunizacao": [85],
    "especializada": [4, 36, 69, 70, 72, 83],
    "movel": [40, 42, 32],
}
TIPO_PARA_GRUPO = {t: g for g, ts in GRUPOS.items() for t in ts}
TIPOS = sorted(TIPO_PARA_GRUPO)
PUBLICAS = {"MUNICIPAL", "ESTADUAL", "FEDERAL", "DUPLA"}
PAGINA = 20   # a API devolve no máximo 20 por pedido, mesmo com limit maior: o deslocamento (offset) anda de 20 em 20


def pegar(url, tentativas=5):
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return {}
            time.sleep(2 * (i + 1))
        except Exception:
            time.sleep(2 * (i + 1))
    return None


def baixar_fatia(uf, tipo):
    """Todas as páginas de (uf, tipo). Devolve (linhas, completo)."""
    linhas, off = [], 0
    while True:
        d = pegar(f"{BASE}?codigo_uf={uf}&codigo_tipo_unidade={tipo}&limit={PAGINA}&offset={off}")
        if d is None:
            return linhas, False
        lote = d.get("estabelecimentos") or []
        for e in lote:
            esfera = (e.get("descricao_esfera_administrativa") or "").strip().upper()
            grupo = TIPO_PARA_GRUPO.get(tipo)
            if esfera not in PUBLICAS and grupo not in ("hospital", "upa"):
                continue
            linhas.append({
                "cnes": str(e.get("codigo_cnes")), "uf": uf, "cod6": e.get("codigo_municipio"), "tipo": tipo, "grupo": grupo,
                "fantasia": (e.get("nome_fantasia") or "").strip() or None, "razao": (e.get("nome_razao_social") or "").strip() or None,
                "esfera": esfera or None, "endereco": " ".join(x for x in [(e.get("endereco_estabelecimento") or "").strip(), str(e.get("numero_estabelecimento") or "").strip()] if x) or None,
                "bairro": (e.get("bairro_estabelecimento") or "").strip() or None, "cep": e.get("codigo_cep_estabelecimento"),
                "telefone": (e.get("numero_telefone_estabelecimento") or "").strip() or None, "email": (e.get("endereco_email_estabelecimento") or "").strip().lower() or None,
                "lat": e.get("latitude_estabelecimento_decimo_grau"), "lng": e.get("longitude_estabelecimento_decimo_grau"),
                "sus": (e.get("estabelecimento_faz_atendimento_ambulatorial_sus") or "").strip().upper() == "SIM",
                "ativo": not e.get("codigo_motivo_desabilitacao_estabelecimento"), "atualizado": e.get("data_atualizacao"),
            })
        if not lote:
            return linhas, True
        off += len(lote)


def feitas():
    if not CACHE.exists():
        return set()
    out = set()
    for l in CACHE.open():
        if l.strip():
            d = json.loads(l)
            if "fatia" in d:
                out.add(tuple(d["fatia"]))
    return out


def baixar(ufs):
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    ja = feitas()
    fatias = [(u, t) for u in ufs for t in TIPOS if (u, t) not in ja]
    print(f"{len(fatias)} fatias (UF x tipo) a baixar", flush=True)
    n = 0
    with CACHE.open("a") as f, cf.ThreadPoolExecutor(14) as ex:
        for (uf, tipo), (linhas, ok) in zip(fatias, ex.map(lambda p: baixar_fatia(*p), fatias)):
            if not ok:
                print("falhou, repetir depois:", uf, tipo, flush=True)
                continue
            for r in linhas:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
            f.write(json.dumps({"fatia": [uf, tipo], "n": len(linhas)}) + "\n"); f.flush()
            n += len(linhas)
    print("linhas novas:", n, flush=True)


def gravar():
    c = sqlite3.connect(BANCO)
    c.execute("DROP TABLE IF EXISTS estabelecimento")
    c.execute("DROP TABLE IF EXISTS tipo_unidade")
    c.execute("""CREATE TABLE estabelecimento (cnes TEXT PRIMARY KEY, cod_ibge INTEGER, uf TEXT, tipo INTEGER, grupo TEXT, fantasia TEXT, razao TEXT,
                 esfera TEXT, publico INTEGER, endereco TEXT, bairro TEXT, cep TEXT, telefone TEXT, email TEXT, lat REAL, lng REAL,
                 sus INTEGER, ativo INTEGER, atualizado TEXT)""")
    c.execute("CREATE INDEX idx_estab_mun ON estabelecimento(cod_ibge)")
    c.execute("CREATE INDEX idx_estab_uf_grupo ON estabelecimento(uf, grupo)")
    c.execute("CREATE TABLE tipo_unidade (codigo INTEGER PRIMARY KEY, descricao TEXT, grupo TEXT)")
    # município: o CNES usa 6 dígitos; a base usa 7 (com dígito verificador). Casa pelos 6 primeiros.
    mun = {str(r[0])[:6]: str(r[0]) for r in c.execute("SELECT cod_ibge FROM municipio")}
    uf_sigla = {str(r[0])[:2]: r[1] for r in c.execute("SELECT DISTINCT cod_ibge, uf FROM municipio")}
    t = pegar(TIPOS_URL) or {}
    for x in t.get("tipos_unidade", []):
        c.execute("INSERT OR REPLACE INTO tipo_unidade VALUES (?,?,?)", (x["codigo_tipo_unidade"], x["descricao_tipo_unidade"], TIPO_PARA_GRUPO.get(x["codigo_tipo_unidade"])))
    n = 0
    for l in CACHE.open():
        d = json.loads(l)
        if "fatia" in d:
            continue
        cod = mun.get(str(d["cod6"]))
        if not cod:
            continue
        c.execute("INSERT OR REPLACE INTO estabelecimento VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                  (d["cnes"], int(cod), uf_sigla.get(cod[:2]), d["tipo"], d["grupo"], d["fantasia"], d["razao"], d["esfera"], 1 if d["esfera"] in PUBLICAS else 0,
                   d["endereco"], d["bairro"], d["cep"], d["telefone"], d["email"], d["lat"], d["lng"], 1 if d["sus"] else 0, 1 if d["ativo"] else 0, d["atualizado"]))
        n += 1
    c.commit()
    print("gravados", n)


if __name__ == "__main__":
    if "--gravar" in sys.argv:
        gravar()
    else:
        ufs = [int(sys.argv[sys.argv.index("--uf") + 1])] if "--uf" in sys.argv else UFS
        baixar(ufs)
