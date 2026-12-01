/**
 * Saúde e métricas — o que orquestrador e scraper leem.
 *
 * `/health` responde 200 mesmo com o banco fora: o processo está de pé, e é o
 * campo `banco` que diz se há dado para servir. Devolver 503 aqui faria o
 * orquestrador reiniciar em laço uma API que só está esperando o snapshot.
 */
import { Router } from "express";

import { statSync } from "node:fs";

import { config } from "../config.ts";
import { bancoDisponivel, consultarUm, estadoDoBanco } from "../db.ts";
import { renderizarMetricas } from "../metricas.ts";

export const rotasSistema = Router();

rotasSistema.get("/health", (_req, res) => {
  res.json({ status: "ok", banco: estadoDoBanco() });
});

rotasSistema.get("/metrics", (_req, res) => {
  res.type("text/plain; version=0.0.4").send(renderizarMetricas(bancoDisponivel()));
});

/**
 * Retrato da base servida: contagens reais do snapshot, para a tela Sistema.
 * O snapshot é somente leitura e só muda quando o ETL o troca, então o resultado
 * fica em memória até o arquivo mudar (data de modificação).
 */
let cacheBase: { mtimeMs: number; corpo: Record<string, unknown> } | null = null;

rotasSistema.get("/base-resumo", (_req, res) => {
  if (!bancoDisponivel()) {
    res.status(503).json({ erro: "banco indisponivel" });
    return;
  }
  const arquivo = statSync(config.caminhoBanco);
  if (!cacheBase || cacheBase.mtimeMs !== arquivo.mtimeMs) {
    const n = (sql: string) => Number(consultarUm<{ n: number }>(sql)?.n ?? 0);
    /* A base vai de 2014 (TabNet) até o último ano com dose no microdado: contar só `cobertura` parava em 2022. */
    const anos = consultarUm<{ de: number; ate: number }>(
      `SELECT (SELECT MIN(ano_referencia) FROM cobertura) AS de,
              MAX((SELECT MAX(ano_referencia) FROM cobertura), COALESCE((SELECT MAX(ano) FROM doses_por_mes), 0)) AS ate`,
    );
    cacheBase = {
      mtimeMs: arquivo.mtimeMs,
      corpo: {
        municipios: n("SELECT COUNT(*) AS n FROM municipio"),
        municipiosComDoses: n("SELECT COUNT(*) AS n FROM municipio WHERE tem_doses = 1"),
        registrosDeDoses: n("SELECT COUNT(*) AS n FROM doses_municipio_ano"),
        dosesAplicadas: n(
          "SELECT COALESCE((SELECT SUM(quantidade) FROM doses_municipio_ano), 0) + COALESCE((SELECT SUM(doses) FROM doses_por_mes), 0) AS n",
        ),
        registrosDeCobertura: n(
          "SELECT (SELECT COUNT(*) FROM cobertura) + (SELECT COUNT(*) FROM lacuna_vacinal) AS n",
        ),
        anoInicial: anos?.de ?? null,
        anoFinal: anos?.ate ?? null,
        tamanhoBytes: arquivo.size,
        atualizadoEm: arquivo.mtime.toISOString(),
      },
    };
  }
  res.json(cacheBase.corpo);
});
