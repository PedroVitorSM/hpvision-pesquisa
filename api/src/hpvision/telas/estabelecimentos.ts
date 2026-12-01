/**
 * Estabelecimentos de saúde — `GET /estabelecimentos` e `GET /estabelecimentos/:cnes`.
 *
 * O cadastro vem do CNES (dados abertos do Ministério da Saúde) pelo ETL `etl/fontes/cnes_estabelecimentos.py`:
 * hospitais, UPAs/pronto atendimento, UBS/postos, centros de imunização, unidades móveis e especializadas.
 * É o cadastro, não a vacinação: `aplicaHpv` vem do cruzamento por CNES com `unidade_aplicadora` (microdado).
 */
import { Router } from "express";
import { z } from "zod";

import { consultar, consultarUm } from "../../db.ts";
import { validar } from "../../validacao.ts";

export const telaEstabelecimentos = Router();

const GRUPOS = ["hospital", "upa", "atencao_basica", "imunizacao", "especializada", "movel"] as const;

const esquema = z.object({
  uf: z.string().regex(/^[A-Za-z]{2}$/).optional(),
  municipio: z.string().regex(/^\d{7}$/).optional(),
  grupo: z.enum(GRUPOS).optional(),
  natureza: z.enum(["publica", "todas"]).optional().default("publica"),
  busca: z.string().trim().max(80).optional(),
  somenteSus: z.enum(["0", "1"]).optional().default("0"),
  aplicaHpv: z.enum(["todas", "sim", "nao"]).optional().default("todas"),
  ordem: z.enum(["nome", "municipio", "tipo"]).optional().default("nome"),
  pagina: z.coerce.number().int().min(1).max(100000).optional().default(1),
  limite: z.coerce.number().int().min(1).max(200).optional().default(50),
});

const ROTULO_GRUPO: Record<string, string> = {
  hospital: "Hospital",
  upa: "UPA e pronto atendimento",
  atencao_basica: "UBS e posto de saúde",
  imunizacao: "Centro de imunização",
  especializada: "Policlínica e especializada",
  movel: "Unidade móvel",
};

type Linha = {
  cnes: string; cod_ibge: number; municipio: string; uf: string; tipo: number; tipo_descricao: string | null; grupo: string;
  fantasia: string | null; razao: string | null; esfera: string | null; publico: number; endereco: string | null; bairro: string | null;
  cep: string | null; telefone: string | null; email: string | null; lat: number | null; lng: number | null; sus: number; ativo: number;
  atualizado: string | null; doses_hpv: number | null;
};

function existeTabela(): boolean {
  return consultarUm<{ n: number }>("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'estabelecimento'")?.n === 1;
}

function paraTela(r: Linha) {
  return {
    id: r.cnes,
    cnes: r.cnes,
    name: r.fantasia ?? r.razao ?? `Estabelecimento ${r.cnes}`,
    legalName: r.razao,
    groupKey: r.grupo,
    group: ROTULO_GRUPO[r.grupo] ?? r.grupo,
    kindLabel: r.tipo_descricao ?? String(r.tipo),
    sphere: r.esfera,
    isPublic: r.publico === 1,
    sus: r.sus === 1,
    active: r.ativo === 1,
    address: [r.endereco, r.bairro].filter(Boolean).join(" — ") || null,
    cep: r.cep,
    phone: r.telefone,
    email: r.email,
    lat: r.lat,
    lng: r.lng,
    municipalityId: String(r.cod_ibge),
    municipalityLabel: `${r.municipio} (${r.uf})`,
    appliesHpv: (r.doses_hpv ?? 0) > 0,
    hpvDoses: r.doses_hpv ?? 0,
    updatedAt: r.atualizado,
  };
}

const SELECT = `SELECT e.cnes, e.cod_ibge, m.nome AS municipio, m.uf, e.tipo, t.descricao AS tipo_descricao, e.grupo, e.fantasia, e.razao, e.esfera,
       e.publico, e.endereco, e.bairro, e.cep, e.telefone, e.email, e.lat, e.lng, e.sus, e.ativo, e.atualizado,
       (SELECT SUM(u.doses) FROM unidade_aplicadora u WHERE u.cnes = e.cnes) AS doses_hpv
  FROM estabelecimento e JOIN municipio m ON m.cod_ibge = e.cod_ibge LEFT JOIN tipo_unidade t ON t.codigo = e.tipo`;

telaEstabelecimentos.get("/estabelecimentos", (req, res) => {
  const q = validar(esquema, req.query);
  if (!existeTabela()) {
    res.json({ updatedAt: new Date().toISOString(), total: 0, page: q.pagina, pageSize: q.limite, units: [], groups: [], available: false,
      note: "O cadastro de estabelecimentos do CNES ainda não foi carregado nesta base." });
    return;
  }
  const onde: string[] = ["e.ativo = 1"]; const p: (string | number)[] = [];
  if (q.uf) { onde.push("m.uf = ?"); p.push(q.uf.toUpperCase()); }
  if (q.municipio) { onde.push("e.cod_ibge = ?"); p.push(Number(q.municipio)); }
  if (q.natureza === "publica") onde.push("e.publico = 1");
  if (q.somenteSus === "1") onde.push("e.sus = 1");
  if (q.busca) {
    const t = `%${q.busca.replace(/[%_]/g, "")}%`;
    onde.push("(e.fantasia LIKE ? OR e.razao LIKE ? OR e.cnes LIKE ? OR e.bairro LIKE ?)"); p.push(t, t, t, t);
  }
  if (q.aplicaHpv === "sim") onde.push("EXISTS (SELECT 1 FROM unidade_aplicadora u WHERE u.cnes = e.cnes)");
  if (q.aplicaHpv === "nao") onde.push("NOT EXISTS (SELECT 1 FROM unidade_aplicadora u WHERE u.cnes = e.cnes)");
  const semGrupo = onde.join(" AND ");
  const filtro = q.grupo ? `${semGrupo} AND e.grupo = ?` : semGrupo;
  const pf = q.grupo ? [...p, q.grupo] : p;
  const ordem = q.ordem === "municipio" ? "m.nome, COALESCE(e.fantasia, e.razao)" : q.ordem === "tipo" ? "e.grupo, COALESCE(e.fantasia, e.razao)" : "COALESCE(e.fantasia, e.razao)";

  const total = consultarUm<{ n: number }>(`SELECT COUNT(*) AS n FROM estabelecimento e JOIN municipio m ON m.cod_ibge = e.cod_ibge WHERE ${filtro}`, pf)?.n ?? 0;
  const linhas = consultar<Linha>(`${SELECT} WHERE ${filtro} ORDER BY ${ordem} LIMIT ? OFFSET ?`, [...pf, q.limite, (q.pagina - 1) * q.limite]);
  const grupos = consultar<{ grupo: string; n: number }>(
    `SELECT e.grupo, COUNT(*) AS n FROM estabelecimento e JOIN municipio m ON m.cod_ibge = e.cod_ibge WHERE ${semGrupo} GROUP BY e.grupo ORDER BY n DESC`, p);
  res.json({
    updatedAt: new Date().toISOString(),
    available: true,
    total,
    page: q.pagina,
    pageSize: q.limite,
    units: linhas.map(paraTela),
    groups: grupos.map((g) => ({ key: g.grupo, label: ROTULO_GRUPO[g.grupo] ?? g.grupo, count: g.n })),
    source: "CNES — dados abertos do Ministério da Saúde",
    note: "Cadastro de estabelecimentos. \"Aplica HPV\" vem do microdado de vacinação (RNDS), não do cadastro.",
  });
});

telaEstabelecimentos.get("/estabelecimentos/:cnes", (req, res) => {
  const cnes = String(req.params.cnes).replace(/\D/g, "").slice(0, 10);
  if (!existeTabela()) { res.status(404).json({ message: "Cadastro não carregado." }); return; }
  const r = consultarUm<Linha>(`${SELECT} WHERE e.cnes = ?`, [cnes]);
  if (!r) { res.status(404).json({ message: "Estabelecimento não encontrado." }); return; }
  const doses = consultar<{ ano: number; doses: number; pessoas: number }>("SELECT ano, SUM(doses) AS doses, SUM(pessoas) AS pessoas FROM unidade_aplicadora WHERE cnes = ? GROUP BY ano ORDER BY ano", [cnes]);
  res.json({ ...paraTela(r), hpvByYear: doses.map((d) => ({ year: d.ano, doses: d.doses, people: Math.min(d.pessoas, d.doses) })) });
});
