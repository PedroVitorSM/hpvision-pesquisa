/**
 * `POST /predicoes` — proxy autenticado para o serviço de inferência (Fase 4).
 *
 * A ordem das recusas é a do contrato:
 *   1. sem token, token inválido ou `alg: none` → 401;
 *   2. corpo fora do esquema (inclusive campo a mais) → 422;
 *   3. município inexistente → 404;
 *   4. sem `MODELO_URL`, serviço fora, ou resposta sem `versao_modelo` → 503.
 *
 * O item 4 é o coração da rota: previsão sem modelo treinado seria fato
 * apresentado como estimativa. Sem versão, não há como reproduzir o número —
 * e número que não se reproduz não sai daqui.
 */
import { Router, type Request } from "express";
import jwt from "jsonwebtoken";

import { config } from "../config.ts";
import { buscarMunicipio } from "../dados.ts";
import { modeloIndisponivel, municipioNaoEncontrado, naoAutenticado } from "../erros.ts";
import { corpoPredicao, validar } from "../validacao.ts";
import { municipioResumo } from "../apresentacao.ts";

export const rotasPredicoes = Router();

/** O que o serviço `modelo/` devolve em `POST /predict`. */
export type RespostaDoModelo = {
  previsao_pct: number;
  intervalo_95: { min: number; max: number };
  tendencia_pp_ano: number;
  r2: number | null;
  anos_usados: number[];
  erro_padrao_residual: number;
  versao_modelo: string;
  metodo: string;
  escopo: "estado" | "municipio";
  regime: string;
};

/**
 * Pede uma previsão ao serviço. `null` quando não há como obter uma honesta:
 * serviço não configurado, fora do ar, série curta demais (o serviço devolve
 * 503) ou resposta sem versão.
 *
 * `codIbge = 0` é o agregado de TODA a base — convenção do serviço.
 */
/**
 * Previsões já obtidas, por (município, ano, sexo).
 *
 * O modelo lê o mesmo snapshot somente leitura: a mesma pergunta dá a mesma
 * resposta até o próximo deploy, que reinicia este processo. E a previsão do
 * PAÍS (`codIbge = 0`) agrega meio milhão de linhas — ~24 s num volume montado
 * no Windows, mais que o prazo de qualquer tela. Guardada, ela custa uma vez.
 *
 * Só o SUCESSO é guardado: uma falha passageira não pode virar "sem previsão"
 * para sempre.
 */
const previsoesGuardadas = new Map<string, RespostaDoModelo>();

/** Teto de previsões guardadas — o mesmo padrão dos demais caches da API
 * (`MAXIMO_NO_CACHE`, `respostasDoMapa`): sem evicção, o espaço de chaves
 * (município × ano × sexo) cresce pelo que o cliente mandar no POST. */
const TETO_DE_PREVISOES = 400;

function guardarPrevisao(chave: string, corpo: RespostaDoModelo): void {
  /* O `Map` itera na ordem de inserção: o primeiro é o mais antigo. */
  while (previsoesGuardadas.size >= TETO_DE_PREVISOES) {
    previsoesGuardadas.delete(previsoesGuardadas.keys().next().value!);
  }
  previsoesGuardadas.set(chave, corpo);
}

/**
 * Semáforo de bolso: nº máximo de chamadas SIMULTÂNEAS ao serviço de predição.
 *
 * Sem ele, cada `/municipios/:id` do painel dispara 3 inferências e o teto
 * global de 120 pedidos/min permitia centenas de chamadas por segundo ao
 * modelo (serviço de um processo só) — martelada que degradava TUDO, não só a
 * tela que pediu. Quem esperar além do seu próprio prazo expira no `signal` do
 * `fetch` como antes: a espera conta no mesmo relógio.
 */
const CHAMADAS_SIMULTANEAS_NO_MODELO = 4;
let emUso = 0;
const fila = new Array<() => void>();

async function comVagaNoModelo<T>(rodar: () => Promise<T>): Promise<T> {
  if (emUso >= CHAMADAS_SIMULTANEAS_NO_MODELO) {
    await new Promise<void>((ok) => fila.push(ok));
  }
  emUso += 1;
  try {
    return await rodar();
  } finally {
    emUso -= 1;
    fila.shift()?.();
  }
}

export async function pedirPrevisao(
  codIbge: number,
  anoAlvo: number,
  sexo: "F" | "M" | "todos",
  prazoMs = 15_000,
): Promise<RespostaDoModelo | null> {
  if (config.urlModelo === null) return null;
  const chave = `${codIbge}|${anoAlvo}|${sexo}`;
  const guardada = previsoesGuardadas.get(chave);
  if (guardada) return guardada;
  try {
    const r = await comVagaNoModelo(() =>
      fetch(`${config.urlModelo!.replace(/\/$/, "")}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codIbge, ano_alvo: anoAlvo, sexo }),
        signal: AbortSignal.timeout(prazoMs),
      }),
    );
    if (!r.ok) return null;
    const corpo = (await r.json()) as Partial<RespostaDoModelo>;
    /* Shape conferido POR COMPLETO, e não só dois campos: um modelo meio
       malformado (sem `intervalo_95`, sem `anos_usados`) propagava `undefined`
       a quem lê `p.anos_usados[0]` e virava TypeError → 500. Resposta fora do
       shape inteiro é "sem previsão honesta" — a mesma falha fechada do resto. */
    if (!respostaModeloValida(corpo)) return null;
    guardarPrevisao(chave, corpo);
    return corpo;
  } catch {
    return null;
  }
}

/** O shape completo que o serviço `modelo/` promete em `POST /predict`. */
function respostaModeloValida(c: Partial<RespostaDoModelo>): c is RespostaDoModelo {
  return (
    typeof c.versao_modelo === "string" &&
    Number.isFinite(c.previsao_pct) &&
    c.intervalo_95 !== null &&
    typeof c.intervalo_95 === "object" &&
    Number.isFinite(c.intervalo_95.min) &&
    Number.isFinite(c.intervalo_95.max) &&
    Array.isArray(c.anos_usados) &&
    c.anos_usados.every((a) => typeof a === "number") &&
    Number.isFinite(c.erro_padrao_residual) &&
    typeof c.metodo === "string" &&
    typeof c.regime === "string"
  );
}

function exigirToken(req: Request): void {
  const cabecalho = req.headers.authorization;
  const token = cabecalho?.startsWith("Bearer ") ? cabecalho.slice(7) : null;
  // Sem segredo configurado, TODO token é recusado: falha fechada.
  if (!token || config.jwtSecret === null) throw naoAutenticado();
  try {
    // Algoritmo FIXO: sem isto, um token com `alg: none` passaria sem assinatura.
    jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
  } catch {
    throw naoAutenticado();
  }
}

rotasPredicoes.post("/predicoes", async (req, res) => {
  exigirToken(req);
  const pedido = validar(corpoPredicao, req.body ?? {});

  const municipio = buscarMunicipio(pedido.codIbge);
  if (!municipio) throw municipioNaoEncontrado(pedido.codIbge);

  const previsao = await pedirPrevisao(pedido.codIbge, pedido.ano_alvo, pedido.sexo);
  if (!previsao) throw modeloIndisponivel();

  res.json({
    municipio: municipioResumo(municipio),
    ano_alvo: pedido.ano_alvo,
    sexo: pedido.sexo,
    predicao_percentual: previsao.previsao_pct,
    intervalo_confianca: [previsao.intervalo_95.min, previsao.intervalo_95.max],
    versao_modelo: previsao.versao_modelo,
    features_usadas: [`cobertura 9–14 por ano de referência (${previsao.anos_usados.join(", ")})`],
    metodo: previsao.metodo,
    regime: previsao.regime,
  });
});
