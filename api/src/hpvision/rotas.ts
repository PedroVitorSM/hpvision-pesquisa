/**
 * O índice das rotas `/api` — o vocabulário das telas do HPVISION.
 *
 * Uma tela, um arquivo em `telas/`. Este arquivo só monta; nenhuma regra mora
 * aqui. Quem procura de onde vem um número abre o arquivo da tela dele.
 *
 * É montado em `/api` ANTES do router do `/v1` (ver `app.ts`): uma rota que
 * existe nos dois, como `/lacuna`, é sempre respondida por esta versão.
 */
import { Router } from "express";

import { META, config } from "../config.ts";
import { pedirPrevisao } from "../rotas/predicoes.ts";
import { telaAnomalias } from "./telas/anomalias.ts";
import { telaCampanhas } from "./telas/campanhas.ts";
import { telaCenarios } from "./telas/cenarios.ts";
import { telaCobertura } from "./telas/cobertura.ts";
import { telaCompletude } from "./telas/completude.ts";
import { telaCoortes } from "./telas/coortes.ts";
import { telaDados } from "./telas/dados.ts";
import { telaDashboard } from "./telas/dashboard.ts";
import { telaExportacao } from "./telas/exportacao.ts";
import { telaDoses } from "./telas/doses.ts";
import { telaLacuna } from "./telas/lacuna.ts";
import { telaMapa } from "./telas/mapa.ts";
import { telaModelos } from "./telas/modelos.ts";
import { telaMunicipios } from "./telas/municipios.ts";
import { telaRisco } from "./telas/risco.ts";
import { telaDoencas } from "./telas/doencas.ts";
import { telaEstabelecimentos } from "./telas/estabelecimentos.ts";
import { telaUnidades } from "./telas/unidades.ts";

export const rotasHpvision = Router();

for (const tela of [
  telaDashboard,
  telaMunicipios,
  telaMapa,
  telaLacuna,
  telaRisco,
  telaCobertura,
  telaCoortes,
  telaCompletude,
  telaExportacao,
  telaDoses,
  telaCampanhas,
  telaUnidades,
  telaEstabelecimentos,
  telaDoencas,
  telaCenarios,
  telaAnomalias,
  telaDados,
  telaModelos,
]) {
  rotasHpvision.use(tela);
}

/**
 * Acorda o serviço de inferência depois que a API já aceita conexão.
 *
 * O modelo carrega pesos na primeira chamada, e a primeira pessoa a abrir a
 * tela de previsão pagaria essa espera. Chamado de `server.ts` DEPOIS do
 * `listen`, sem `await`: aquecer nunca pode atrasar a API de subir, e falhar
 * aqui não é erro — o serviço pode simplesmente não estar configurado.
 */
export function aquecerPrevisao(): void {
  if (config.urlModelo === null) {
    void aquecerTelas();
    return;
  }
  const alvo = `${config.urlModelo.replace(/\/$/, "")}/health`;
  // O modelo PRIMEIRO: o aquecimento das telas ocupa o laço de eventos com
  // SQLite síncrono, e a resposta do modelo expiraria esperando na fila.
  fetch(alvo, { signal: AbortSignal.timeout(10_000) })
    .then((r) => console.log(`[boot] serviço de previsão respondeu ${r.status}`))
    .catch(() => console.warn("[boot] serviço de previsão não respondeu ao aquecimento"))
    .finally(() => void aquecerTelas());
}

/**
 * As telas que abrem com o filtro padrão do site (`DEFAULT_FILTERS`: 2025,
 * todos os estados) — pedidas uma vez, pela própria API, logo depois de subir.
 *
 * O mapa do país levava ~19 s na primeira abertura: a lacuna agrega 650 mil
 * linhas lidas de um volume montado. Com o cache de `consultas.ts` a segunda
 * abertura cai para 1 s — e este aquecimento faz a PRIMEIRA ser a segunda.
 *
 * Em fila, uma por vez: a API lê SQLite de forma síncrona, e disparar todas
 * juntas só as faria esperar umas pelas outras.
 */
const TELAS_DO_FILTRO_PADRAO = [
  "/api/dashboard",
  "/api/mapa?indicador=lacuna",
  "/api/mapa?indicador=cobertura-atual",
  "/api/lacuna",
  "/api/risco",
  "/api/municipios?tamanho=20",
  "/api/cobertura",
  "/api/doses",
];

async function aquecerTelas(): Promise<void> {
  const inicio = performance.now();
  const base = `http://127.0.0.1:${config.porta}`;
  /*
   * Os dois padrões: o do fonte do frontend (2025) e o do `dist` que está no
   * ar, que ainda abre em "Todos os anos" (2014–2026). Aquecer só um deixava a
   * primeira tela do outro lenta.
   */
  const filtros = [
    "periodo=2025-2025&uf=todos&faixaEtaria=todas&sexo=todos&dose=todas",
    "periodo=2014-2026&uf=todos&faixaEtaria=todas&sexo=todos&dose=todas",
  ];
  for (const filtro of filtros) {
    for (const tela of TELAS_DO_FILTRO_PADRAO) {
      const sep = tela.includes("?") ? "&" : "?";
      await fetch(`${base}${tela}${sep}${filtro}`).catch(() => undefined);
    }
  }

  /*
   * Experimento do modelo: o primeiro GET calcula de graça a série de TODOS os
   * municípios de forma síncrona (SQLite bloqueia o laço por segundos) — se não
   * fosse aquecido, quem abrisse a tela de Modelos no primeiro minuto
   * congelaria TODA a API atrás dessa conta. Aquecido no boot, o laço de
   * eventos nunca fica preso na mão de uma requisição qualquer.
   */
  await fetch(`${base}/api/modelos/experimentos`).catch(() => undefined);
  console.log(`[boot] telas do filtro padrão aquecidas em ${Math.round(performance.now() - inicio)} ms`);

  /*
   * As previsões do PAÍS, com prazo largo: ~24 s cada no modelo. Os anos-alvo
   * são os horizontes que a tela oferece (1 a 5 anos depois de 2022) e o que
   * `/modelos/ativo` usa. Depois disso, a tela de Predições abre na hora.
   */
  if (config.urlModelo === null) return;
  const inicioPrevisao = performance.now();
  for (let ano = META.anoMaximo + 1; ano <= META.anoMaximo + 5; ano++) {
    await pedirPrevisao(0, ano, "todos", 90_000);
  }
  console.log(`[boot] previsões nacionais aquecidas em ${Math.round(performance.now() - inicioPrevisao)} ms`);
}
