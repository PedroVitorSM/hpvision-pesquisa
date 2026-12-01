/**
 * O recorte: os filtros globais da tela, lidos UMA vez e do mesmo jeito.
 *
 * Toda tela do HPVISION manda o mesmo conjunto — `periodo`, `uf`, `municipio`,
 * `faixaEtaria`, `sexo`, `dose` — e cada rota precisa das mesmas respostas
 * sobre ele: que anos, que território, que sexos. Se cada rota lesse a query
 * sozinha, duas telas abertas com o mesmo filtro poderiam estar mostrando
 * recortes diferentes sem ninguém perceber.
 *
 * Duas regras que moram aqui e em nenhum outro lugar:
 *
 * 1. **`uf` ausente é São Paulo; `todos` é o país.** A ausência cai em SP
 *    porque é a UF de onde vem a série inteira — abrir no Brasil mostraria
 *    milhares de municípios sem numerador. `todos` é EXPLÍCITO, e é a única
 *    forma de pedir o país.
 * 2. **Um ano só não encolhe o gráfico.** Com `periodo=2025-2025` a série vem
 *    inteira até 2025 e o ano vira REFERÊNCIA (rótulo "Até 2025"). Encolher
 *    para um ponto só deixaria todo gráfico de linha com um ponto.
 */
import { z } from "zod";

import type { Sexo } from "../dados.ts";
import { validar } from "../validacao.ts";
import { META } from "../config.ts";
import {
  SIGLAS_UF,
  faixaDoBanco,
  sexosDoFiltro,
  type FaixaDaTela,
  type FaixaDoBanco,
  type SexoDaTela,
} from "./adaptadores.ts";

export type DoseDaTela = "primeira" | "segunda" | "esquema-completo" | "todas";

export type Recorte = {
  /** O período como veio, já validado. */
  inicio: number;
  fim: number;
  /** `periodo=A-A`: o ano é referência, não janela. Ver a regra 2 acima. */
  umAno: boolean;
  /** Sigla, ou `null` para o país inteiro. */
  uf: string | null;
  municipio: number | null;
  sexo: SexoDaTela;
  /** `todos` vira `["F", "M"]` — quem consulta decide se soma ou separa. */
  sexos: Sexo[];
  faixa: FaixaDaTela;
  faixaBanco: FaixaDoBanco;
  dose: DoseDaTela;
};

/** O padrão da tela quando nada vem: o mesmo `DEFAULT_FILTERS` do frontend. */
const PERIODO_PADRAO = "2025-2025";

const esquemaDoRecorte = z.object({
  periodo: z
    .string()
    .regex(/^\d{4}-\d{4}$/, "deve ter o formato AAAA-AAAA")
    .optional()
    .default(PERIODO_PADRAO),
  uf: z
    .string()
    .optional()
    .refine((v) => v === undefined || v === "" || v === "todos" || SIGLAS_UF.includes(v), {
      message: "sigla de unidade da federação inválida",
    }),
  municipio: z
    .string()
    .optional()
    .refine((v) => v === undefined || v === "" || /^\d{7}$/.test(v), {
      message: "deve ter 7 dígitos",
    }),
  faixaEtaria: z.enum(["9-14", "15-19", "20-45", "todas"]).optional().default("todas"),
  sexo: z.enum(["feminino", "masculino", "todos"]).optional().default("todos"),
  dose: z.enum(["primeira", "segunda", "esquema-completo", "todas"]).optional().default("todas"),
});

/**
 * Lê os filtros da query. Campo a mais é ignorado de propósito: a tela manda
 * paginação, busca e `cenario` na mesma query, e cada rota lê os seus.
 */
export function lerRecorte(query: unknown): Recorte {
  const q = validar(esquemaDoRecorte, query);

  const [a, b] = q.periodo.split("-").map(Number) as [number, number];
  /* A aplicação lista de 2014 (início do programa) a 2026: fora disso o período é recortado. */
  const noIntervalo = (ano: number) => Math.min(META.anoMaximoLacuna, Math.max(META.anoMinimo, ano));
  const inicio = noIntervalo(Math.min(a, b));
  const fim = noIntervalo(Math.max(a, b));

  const uf = q.uf === undefined || q.uf === "" ? "SP" : q.uf === "todos" ? null : q.uf;

  return {
    inicio,
    fim,
    umAno: inicio === fim,
    uf,
    municipio: q.municipio ? Number(q.municipio) : null,
    sexo: q.sexo,
    sexos: sexosDoFiltro(q.sexo),
    faixa: q.faixaEtaria,
    faixaBanco: faixaDoBanco(q.faixaEtaria),
    dose: q.dose,
  };
}

export type Janela = {
  /** Primeiro e último ano que a série vai de fato mostrar. */
  inicio: number;
  fim: number;
  /** O ano de referência das medidas pontuais (cobertura atual, ranking…). */
  referencia: number;
  /** O pedido passou do que a fonte cobre, e a resposta tem de dizer isso. */
  truncado: boolean;
  /** Rótulo pronto para o campo `period` — "2018 – 2022" ou "Até 2025". */
  rotulo: string;
};

/**
 * Encaixa o recorte na janela que UMA série cobre.
 *
 * As séries não terminam juntas — cobertura para em 2022, a lacuna vai a 2026,
 * o microdado começa em 2023 —, então a mesma pergunta vira janelas diferentes
 * em telas diferentes. O que não muda é a regra: nunca se extrapola, e quando
 * o pedido é cortado, `truncado` avisa para a procedência dizer.
 */
export function janelaDaSerie(recorte: Recorte, minimo: number, maximo: number): Janela {
  const limitar = (ano: number) => Math.min(Math.max(ano, minimo), maximo);
  const truncado = recorte.fim > maximo || recorte.inicio < minimo;

  if (recorte.umAno) {
    const referencia = limitar(recorte.fim);
    return { inicio: minimo, fim: referencia, referencia, truncado, rotulo: `Até ${referencia}` };
  }

  let inicio = limitar(recorte.inicio);
  const fim = limitar(recorte.fim);
  if (inicio > fim) inicio = fim;
  return {
    inicio,
    fim,
    referencia: fim,
    truncado,
    rotulo: inicio === fim ? String(fim) : `${inicio} – ${fim}`,
  };
}
