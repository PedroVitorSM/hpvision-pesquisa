/**
 * Código novo com o banco de antes da decisão 018 (tem dda_ano, dda_uf e dda_mun, mas não dda_mun_dim).
 * Um servidor que ainda não trocou o banco não pode dizer "tem dado" no catálogo e "sem dados" na tela.
 * Roda só quando BANCO_SEM_DIM_PATH aponta para esse banco (ex.: a cópia hpvision-grande-2026-11-14.sqlite);
 * no `npm test` comum ele aparece como pulado. Exemplo, dentro do container da api:
 *   BANCO_SEM_DIM_PATH=/data/processed/hpvision-grande-2026-11-14.sqlite node --test test/doencasBancoAntigo.test.ts
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

const caminho = process.env.BANCO_SEM_DIM_PATH;

describe("/doencas com o banco antigo (sem dda_mun_dim)", { skip: caminho ? false : "BANCO_SEM_DIM_PATH não definido" }, () => {
  let servidor: Server;
  let base: string;
  let fechar: () => void;
  before(async () => {
    process.env.DB_PATH = caminho;
    const { criarApp } = await import("../src/app.ts");
    const db = await import("../src/db.ts");
    db.abrirBanco();
    assert.ok(db.bancoDisponivel());
    assert.equal(db.consultarUm<{ n: number }>("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'dda_mun_dim'")?.n, 0);
    fechar = db.fecharBanco;
    servidor = criarApp().listen(0);
    base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
  });
  after(() => { servidor?.close(); fechar?.(); });

  const pegar = async (caminho: string) => (await fetch(`${base}${caminho}`)).json() as Promise<any>;

  it("o catálogo diz que tem dado (e a tela abaixo confirma)", async () => {
    const r = await pegar("/api/doencas");
    assert.equal(r.diseases.find((d: any) => d.key === "influenza").hasData, true);
  });
  it("Brasil e UF continuam respondendo com os três resumos antigos", async () => {
    for (const q of ["influenza/doses", "influenza/doses?uf=SP"]) {
      const r = await pegar(`/api/doencas/${q}`);
      assert.equal(r.available, true, q);
      assert.ok(r.total > 0, q);
      assert.ok(r.top.length > 0, q);
    }
  });
  it("um município diz que falta o detalhe, sem 500", async () => {
    const r = await pegar("/api/doencas/influenza/doses?municipio=3550308");
    assert.equal(r.available, false);
    assert.match(r.note, /munic/i);
  });
});
