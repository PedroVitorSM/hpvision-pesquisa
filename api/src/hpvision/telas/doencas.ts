/**
 * Doenças e vacinas — `GET /doencas`.
 *
 * O catálogo diz QUAIS doenças a plataforma acompanha e SE já há dado de cada uma. Hoje só o HPV tem série
 * carregada (ETL `etl/fontes/pni_microdado.py`, filtro por código de vacina). As outras ficam como "sem dados
 * ainda" até o ETL (`etl/fontes/pni_agregado.py`) carregar o microdado do SI-PNI/RNDS delas.
 * Nada aqui inventa número: a disponibilidade é lida do banco.
 *
 * As outras doenças vêm só dos resumos do ETL (decisão 018 — a tabela de 14 milhões de linhas saiu do banco):
 *   dda_ano (doença × ano), dda_uf (UF × faixa × sexo × dose × vacina), dda_mun (total por município) e
 *   dda_mun_dim (um município em cada dimensão separada).
 */
import { Router } from "express";

import { z } from "zod";

import { consultar, consultarUm } from "../../db.ts";
import { validar } from "../../validacao.ts";

export const telaDoencas = Router();

type Doenca = { key: string; name: string; vaccines: string; target: string };

const CATALOGO: Doenca[] = [
  { key: "hpv", name: "HPV", vaccines: "HPV quadrivalente, nonavalente e bivalente", target: "9 a 14 anos" },
  { key: "triplice-viral", name: "Sarampo, caxumba e rubéola", vaccines: "Tríplice viral e tetra viral", target: "crianças" },
  { key: "hepatite-b", name: "Hepatite B", vaccines: "Hepatite B", target: "todas as idades" },
  { key: "febre-amarela", name: "Febre amarela", vaccines: "Febre amarela", target: "todas as idades" },
  { key: "meningite", name: "Meningites", vaccines: "Meningocócica C e ACWY", target: "crianças e adolescentes" },
  { key: "poliomielite", name: "Poliomielite", vaccines: "VIP e VOP", target: "crianças" },
  { key: "dtp", name: "Difteria, tétano e coqueluche", vaccines: "Penta, DTP e dTpa", target: "crianças e gestantes" },
  { key: "influenza", name: "Influenza", vaccines: "Influenza", target: "grupos prioritários" },
  { key: "covid-19", name: "Covid-19", vaccines: "Covid-19", target: "todas as idades" },
  { key: "dengue", name: "Dengue", vaccines: "Dengue", target: "faixas definidas pelo Ministério" },
  { key: "rotavirus", name: "Rotavírus", vaccines: "Rotavírus humano", target: "crianças" },
  { key: "pneumococo", name: "Pneumonia pneumocócica", vaccines: "Pneumocócica 10 e 13 valente", target: "crianças" },
  { key: "varicela", name: "Varicela", vaccines: "Varicela", target: "crianças" },
  { key: "hepatite-a", name: "Hepatite A", vaccines: "Hepatite A", target: "crianças" },
  { key: "tuberculose", name: "Tuberculose", vaccines: "BCG", target: "recém-nascidos" },
];

function temTabela(nome: string): boolean {
  return consultarUm<{ n: number }>("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = ?", [nome])?.n === 1;
}

telaDoencas.get("/doencas", (_req, res) => {
  const carregadas = new Map<string, { anos: string }>();
  if (temTabela("dda_ano")) {
    for (const r of consultar<{ doenca: string; a: number; b: number }>("SELECT doenca, MIN(ano) AS a, MAX(ano) AS b FROM dda_ano WHERE doenca IS NOT NULL GROUP BY doenca")) {
      carregadas.set(r.doenca, { anos: `${r.a}–${r.b}` });
    }
  }
  const hpv = consultarUm<{ a: number; b: number }>("SELECT MIN(ano) AS a, MAX(ano) AS b FROM doses_municipio_ano");
  const micro = consultarUm<{ a: number | null; b: number | null }>("SELECT MIN(ano) AS a, MAX(ano) AS b FROM unidade_aplicadora");
  const a = Math.min(hpv?.a ?? 9999, micro?.a ?? 9999);
  const b = Math.max(hpv?.b ?? 0, micro?.b ?? 0);
  if (b > 0) carregadas.set("hpv", { anos: `${a}–${b}` });
  res.json({
    updatedAt: new Date().toISOString(),
    diseases: CATALOGO.map((d) => ({
      ...d,
      hasData: carregadas.has(d.key),
      years: carregadas.get(d.key)?.anos ?? null,
      note: carregadas.has(d.key) ? null : "Sem dados ainda: o microdado desta vacina não foi carregado na plataforma.",
    })),
    source: "SI-PNI/TabNet (2014–2022) e RNDS (2023 em diante)",
  });
});

// Brasil e UF precisam dos três primeiros; um município precisa também de dda_mun_dim, que só existe no banco
// de 16/11 em diante. Um servidor com o banco antigo continua respondendo Brasil e UF (o catálogo olha só dda_ano).
const RESUMOS = ["dda_ano", "dda_uf", "dda_mun"];
type Dimensao = "faixa" | "sexo" | "dose" | "sigla";

const esquemaDoses = z.object({
  uf: z.string().regex(/^[A-Za-z]{2}$/).optional(),
  municipio: z.string().regex(/^\d{7}$/).optional(),
  ano: z.coerce.number().int().min(2014).max(2100).optional(),
});

/**
 * Doses aplicadas de uma doença (RNDS, agregado por município, faixa, sexo e dose). Só contagem de doses:
 * não há denominador por doença, então não existe "cobertura" aqui. O HPV tem tela própria (cobertura e lacuna).
 */
telaDoencas.get("/doencas/:key/doses", (req, res) => {
  const key = String(req.params.key);
  const d = CATALOGO.find((x) => x.key === key);
  if (!d) { res.status(404).json({ message: "Doença não encontrada.", code: "NAO_ENCONTRADO" }); return; }
  const q = validar(esquemaDoses, req.query);
  if (!RESUMOS.every(temTabela)) { res.json({ disease: d, available: false, note: "Sem dados ainda." }); return; }
  const anos = consultar<{ ano: number }>("SELECT DISTINCT ano FROM dda_ano WHERE doenca = ? ORDER BY ano DESC", [key]).map((r) => r.ano);
  if (anos.length === 0) { res.json({ disease: d, available: false, years: [], note: "Sem dados ainda: o microdado desta vacina não foi carregado." }); return; }
  const ano = q.ano && anos.includes(q.ano) ? q.ano : anos[0]!;
  if (q.municipio && !temTabela("dda_mun_dim")) {
    res.json({ disease: d, available: false, years: anos, note: "Sem o detalhe por município neste servidor: o banco de dados precisa ser atualizado." });
    return;
  }
  const uf = q.uf?.toUpperCase();
  let total: number;
  let porDim: (dim: Dimensao) => { k: string; n: number }[];
  let topo: { cod: number | null; nome: string | null; uf: string | null; n: number }[] = [];
  if (q.municipio) {
    const cod = Number(q.municipio);
    // município de outra UF que a pedida: nada a mostrar (o mesmo que a soma com os dois filtros dava antes)
    const ufDoMunicipio = consultarUm<{ uf: string }>("SELECT uf FROM municipio WHERE cod_ibge = ?", [cod])?.uf;
    const foraDaUf = uf !== undefined && ufDoMunicipio !== uf;
    total = foraDaUf ? 0 : consultarUm<{ n: number | null }>("SELECT SUM(doses) AS n FROM dda_mun WHERE doenca = ? AND ano = ? AND cod_ibge = ?", [key, ano, cod])?.n ?? 0;
    porDim = (dim) => foraDaUf ? [] : consultar("SELECT valor AS k, doses AS n FROM dda_mun_dim WHERE doenca = ? AND ano = ? AND cod_ibge = ? AND dim = ? ORDER BY n DESC", [key, ano, cod, dim]);
  } else {
    const onde = uf ? "doenca = ? AND ano = ? AND uf = ?" : "doenca = ? AND ano = ?";
    const p: (string | number)[] = uf ? [key, ano, uf] : [key, ano];
    total = consultarUm<{ n: number | null }>(`SELECT SUM(doses) AS n FROM dda_uf WHERE ${onde}`, p)?.n ?? 0;
    porDim = (dim) => consultar(`SELECT ${dim} AS k, SUM(doses) AS n FROM dda_uf WHERE ${onde} GROUP BY ${dim} ORDER BY n DESC`, p);
    topo = uf
      ? consultar("SELECT t.cod_ibge AS cod, m.nome AS nome, m.uf AS uf, t.doses AS n FROM dda_mun t LEFT JOIN municipio m ON m.cod_ibge = t.cod_ibge WHERE t.doenca = ? AND t.ano = ? AND t.uf = ? ORDER BY n DESC LIMIT 10", [key, ano, uf])
      : consultar("SELECT NULL AS cod, uf AS nome, uf AS uf, SUM(doses) AS n FROM dda_uf WHERE doenca = ? AND ano = ? GROUP BY uf ORDER BY n DESC LIMIT 10", [key, ano]);
  }
  res.json({
    disease: d, available: true, year: ano, years: anos, total,
    byAge: porDim("faixa").map((r) => ({ label: r.k, doses: r.n })),
    bySex: porDim("sexo").map((r) => ({ label: r.k, doses: r.n })),
    byDose: porDim("dose").slice(0, 8).map((r) => ({ label: r.k, doses: r.n })),
    byVaccine: porDim("sigla").slice(0, 8).map((r) => ({ label: r.k, doses: r.n })),
    top: topo.map((r) => ({ id: r.cod != null ? String(r.cod) : null, name: r.nome, uf: r.uf, doses: r.n })),
    source: "RNDS/SI-PNI — doses aplicadas, agregadas por local de residência",
    note: "São doses aplicadas, não cobertura: não há população-alvo por doença nesta plataforma.",
  });
});
