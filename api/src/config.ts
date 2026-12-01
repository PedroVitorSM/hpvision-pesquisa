/**
 * Configuração vinda do ambiente. Nenhum segredo tem valor padrão embutido:
 * o que falta desliga a funcionalidade em vez de cair num modo inseguro.
 */
import { fileURLToPath } from "node:url";
import path from "node:path";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ_REPO = path.resolve(AQUI, "..", "..");

function inteiro(nome: string, padrao: number): number {
  const cru = process.env[nome];
  if (cru === undefined || cru === "") return padrao;
  const n = Number(cru);
  if (!Number.isInteger(n) || n <= 0) {
    throw new Error(`${nome} deve ser inteiro positivo — recebido: ${JSON.stringify(cru)}`);
  }
  return n;
}

function lista(nome: string, padrao: string[]): string[] {
  const cru = process.env[nome];
  if (cru === undefined || cru.trim() === "") return padrao;
  return cru.split(",").map((s) => s.trim()).filter(Boolean);
}

export const config = {
  ambiente: process.env.NODE_ENV ?? "development",
  porta: inteiro("PORT", 3000),
  // 127.0.0.1 por padrão: não expõe a API na rede sem alguém decidir isso.
  host: process.env.HOST ?? "127.0.0.1",

  // O banco é aberto SOMENTE LEITURA (ver db.ts). A API não escreve nada.
  caminhoBanco:
    process.env.DB_PATH ?? path.join(RAIZ_REPO, "data", "processed", "hpvision.sqlite"),

  // CORS restritivo: allowlist explícita. Código gerado tende a vir com "*",
  // que aqui seria um erro de segurança (seção 14 do CONTEXTO-PROJETO.md).
  origensPermitidas: lista("CORS_ORIGINS", ["http://localhost:5173", "http://localhost:3000"]),

  rateLimit: {
    janelaMs: inteiro("RATE_LIMIT_JANELA_MS", 60_000),
    max: inteiro("RATE_LIMIT_MAX", 120),
  },

  // Sem segredo configurado, /predicoes recusa TODO token (falha fechada).
  jwtSecret: process.env.JWT_SECRET ?? null,

  // Serviço de inferência FastAPI (Fase 4). Ausente => /predicoes responde 503.
  urlModelo: process.env.MODELO_URL ?? null,
} as const;

export const META = {
  metaPercentual: 90.0,
  anoMinimo: 2014,
  anoMaximo: 2022,
  idadeMinima: 9,
  idadeMaxima: 14,
  /**
   * Primeiro ano em que o código 94 (masculino) registra de fato o público-alvo.
   * Antes disso o mesmo código carrega OUTRA população (em 2016 a faixa
   * dominante é "27 anos e mais"). Ausência é NULL, nunca zero.
   */
  primeiroAnoMasculino: 2017,

  /**
   * Até onde vai a LACUNA, que é outra série.
   *
   * `anoMaximo` (2022) é o limite do TabNet, e continua valendo para cobertura,
   * coortes e doses. A lacuna vai além porque tem outra fonte: o microdado da
   * RNDS, ingerido mês a mês de 2023 até agosto de 2026.
   *
   * Um limite só forçaria a escolha entre truncar a lacuna em 2022 — jogando
   * fora quatro anos de dado que existe — ou anunciar cobertura de 2026 que
   * não existe. São duas séries com dois fins.
   */
  anoMaximoLacuna: 2026,
  /**
   * O primeiro ano do microdado individual da RNDS.
   *
   * Antes dele a fonte e o TabNet agregado, que nao diz qual unidade aplicou a
   * dose. Toda medida que dependa do estabelecimento comeca aqui — pedir 2019
   * nao devolve lista curta, devolve lista de 2023, e a resposta diz isso no
   * campo `period`.
   */
  anoMinimoMicrodado: 2023,

  /**
   * O último ano da lacuna está INCOMPLETO, e isso muda a leitura.
   *
   * 2026 tem 8 meses ingeridos (janeiro a agosto); setembro em diante ainda não
   * foi publicado. A cobertura de 2026 aparece mais baixa que a de 2025 — 69,3%
   * contra 73,2% — e isso NÃO é queda de vacinação: são doses que ainda vão ser
   * aplicadas e registradas no ano.
   *
   * Sem esta declaração, o gráfico mostra uma piora inventada bem no ano da
   * campanha de resgate.
   */
  anoParcial: 2026,
  mesesDoAnoParcial: 8,
} as const;

/**
 * A régua de risco, ancorada na meta e não em número escolhido a esmo.
 *
 * ## Por que ela existe agora, e não antes
 *
 * `risk` ia `null` em todo município, com a justificativa de que "risco é saída
 * de modelo" e inventar régua seria apresentar regra arbitrária como resultado
 * científico. A parte certa disso continua valendo — o que mudou é que agora há
 * onde ancorar.
 *
 * ## O que a régua mede
 *
 * A distância até a **meta de 90%** do PNI, que é referência publicada e não
 * escolha nossa. Os cortes intermediários são convenção declarada:
 *
 * | cobertura | risco | leitura |
 * |---|---|---|
 * | ≥ 90% | baixo | na meta |
 * | 75 a 90% | moderado | perto, mas abaixo |
 * | 60 a 75% | elevado | um quarto do público sem dose |
 * | < 60% | crítico | mais de 40% sem dose |
 *
 * Os 75% e 60% dividem em três a distância entre a meta e a metade do público —
 * é partição regular, não limiar epidemiológico. Está dito aqui para ninguém
 * citar "risco elevado" como se fosse classificação de literatura.
 *
 * ## O que ela NÃO classifica
 *
 * Cobertura acima de 100% e cobertura ausente saem como `null`. Acima de 100%
 * o numerador não descreve a população daquele município — chamar isso de
 * "risco baixo" seria premiar o erro de registro.
 */
export const REGUA_DE_RISCO = {
  baixo: 90,
  moderado: 75,
  elevado: 60,
} as const;

export type NivelDeRisco = "baixo" | "moderado" | "elevado" | "critico";

export function classificarRisco(coberturaPct: number | null): NivelDeRisco | null {
  if (coberturaPct === null || coberturaPct > 100) return null;
  if (coberturaPct >= REGUA_DE_RISCO.baixo) return "baixo";
  if (coberturaPct >= REGUA_DE_RISCO.moderado) return "moderado";
  if (coberturaPct >= REGUA_DE_RISCO.elevado) return "elevado";
  return "critico";
}
