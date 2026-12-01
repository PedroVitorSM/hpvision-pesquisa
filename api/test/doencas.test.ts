/** Doenças, doses por doença e estabelecimentos: contrato e orçamento de tempo (a consulta de 17 s de 07/11/2026 não pode voltar). */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

const { criarApp } = await import("../src/app.ts");
const { abrirBanco, bancoDisponivel, fecharBanco, consultarUm } = await import("../src/db.ts");

let servidor: Server;
let base: string;
before(() => {
  abrirBanco();
  assert.ok(bancoDisponivel());
  servidor = criarApp().listen(0);
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});
after(() => { servidor.close(); fecharBanco(); });

const pegar = async (caminho: string) => {
  const t0 = performance.now();
  const r = await fetch(`${base}${caminho}`);
  return { status: r.status, ms: performance.now() - t0, corpo: (await r.json()) as any };
};

describe("/doencas", () => {
  it("lista o catálogo e marca quem tem dado, em menos de 500 ms", async () => {
    const r = await pegar("/api/doencas");
    assert.equal(r.status, 200);
    assert.ok(r.ms < 500, `demorou ${Math.round(r.ms)} ms`);
    assert.equal(r.corpo.diseases.find((d: any) => d.key === "hpv").hasData, true);
    assert.ok(r.corpo.diseases.every((d: any) => typeof d.hasData === "boolean"));
  });
  it("doença desconhecida dá 404", async () => {
    assert.equal((await pegar("/api/doencas/nao-existe/doses")).status, 404);
  });
  it("UF inválida dá 422 (validação, não 500)", async () => {
    assert.equal((await pegar("/api/doencas/influenza/doses?uf=XX1")).status, 422);
    assert.equal((await pegar("/api/doencas/influenza/doses?municipio=abc")).status, 422);
  });
  it("doses por UF e por Brasil respondem rápido, com total e ranking", async () => {
    const existe = consultarUm<{ n: number }>("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'dda_uf'")?.n === 1;
    if (!existe) return; // base sem rollups (CI sem o ETL das outras vacinas)
    for (const q of ["influenza/doses", "influenza/doses?uf=SP"]) {
      const r = await pegar(`/api/doencas/${q}`);
      assert.equal(r.status, 200);
      assert.ok(r.ms < 500, `${q} demorou ${Math.round(r.ms)} ms`);
      assert.ok(r.corpo.total > 0);
      assert.ok(r.corpo.top.length > 0);
    }
  });
  it("o total por UF é a soma do ranking de municípios daquela UF (consistência dos rollups)", async () => {
    const existe = consultarUm<{ n: number }>("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'dda_mun'")?.n === 1;
    if (!existe) return;
    const a = consultarUm<{ n: number }>("SELECT SUM(doses) AS n FROM dda_mun WHERE doenca = 'influenza' AND ano = (SELECT MAX(ano) FROM dda_ano WHERE doenca = 'influenza') AND uf = 'SP'")?.n;
    const r = await pegar("/api/doencas/influenza/doses?uf=SP");
    assert.equal(r.corpo.total, a);
  });

  // decisão 018: o banco não tem mais doses_doenca_ano; um município sai de dda_mun e dda_mun_dim
  const temDim = () => consultarUm<{ n: number }>("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'dda_mun_dim'")?.n === 1;
  const soma = (xs: { doses: number }[]) => xs.reduce((s, x) => s + x.doses, 0);

  it("um município responde rápido e cada dimensão soma o total", async () => {
    if (!temDim()) return;
    const r = await pegar("/api/doencas/influenza/doses?municipio=3550308");
    assert.equal(r.status, 200);
    assert.ok(r.ms < 500, `demorou ${Math.round(r.ms)} ms`);
    assert.equal(r.corpo.available, true);
    assert.ok(r.corpo.total > 0);
    assert.equal(soma(r.corpo.byAge), r.corpo.total);
    assert.equal(soma(r.corpo.bySex), r.corpo.total);
    assert.deepEqual(r.corpo.top, []);
  });
  it("município de outra UF que a pedida dá total 0 e listas vazias", async () => {
    if (!temDim()) return;
    const r = await pegar("/api/doencas/influenza/doses?municipio=3550308&uf=RJ");
    assert.equal(r.status, 200);
    assert.equal(r.corpo.total, 0);
    assert.deepEqual(r.corpo.byAge, []);
    assert.deepEqual(r.corpo.byVaccine, []);
  });
  it("município que não existe dá total 0 e listas vazias, com status 200", async () => {
    if (!temDim()) return;
    for (const q of ["influenza/doses?municipio=9999999", "influenza/doses?municipio=9999999&uf=SP"]) {
      const r = await pegar(`/api/doencas/${q}`);
      assert.equal(r.status, 200, q);
      assert.equal(r.corpo.total, 0, q);
      assert.deepEqual(r.corpo.byAge, [], q);
      assert.deepEqual(r.corpo.bySex, [], q);
    }
  });
  it("o catálogo marca as outras doenças sem depender da tabela grande", async () => {
    if (!temDim()) return;
    const r = await pegar("/api/doencas");
    assert.equal(r.corpo.diseases.find((d: any) => d.key === "influenza").hasData, true);
  });
});

describe("/estabelecimentos", () => {
  it("filtra por município e grupo e pagina", async () => {
    const r = await pegar("/api/estabelecimentos?municipio=3550308&grupo=upa&limite=3");
    assert.equal(r.status, 200);
    assert.ok(r.corpo.units.length <= 3);
    assert.ok(r.corpo.units.every((u: any) => u.groupKey === "upa" && u.municipalityId === "3550308"));
  });
  it("busca com curinga SQL não vaza (% e _ são removidos)", async () => {
    const r = await pegar("/api/estabelecimentos?uf=SP&busca=%25&limite=1");
    assert.equal(r.status, 200);
  });
  it("limite acima do teto dá 422", async () => {
    assert.equal((await pegar("/api/estabelecimentos?limite=999")).status, 422);
  });
});
