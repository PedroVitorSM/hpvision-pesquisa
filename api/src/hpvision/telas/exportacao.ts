/**
 * Hub de exportação — dados sobre o HPV, não sobre a tela.
 *
 *   GET /exportacao        o catálogo de conjuntos (grupo, descrição, formatos, filtros)
 *   GET /exportacao/:id    o conjunto, já em linhas e colunas: `?periodo=A-B&uf=SP|todos&sexo=todos|feminino|masculino`
 *
 * Cada conjunto é uma tabela "arrumada" (uma linha por observação), pronta para planilha: nada de
 * JSON aninhado. O formato PDF só é oferecido quando o conjunto cabe em poucas páginas
 * (`pdfPossivel` e até 400 linhas); o resto é Excel. Todo número sai com a fonte e as ressalvas do
 * conjunto, e o período é recortado para 2014–2026.
 */
import { Router } from "express";

import { META } from "../../config.ts";
import { consultar, consultarUm } from "../../db.ts";
import { dataDaBase } from "../procedencia.ts";
import { EXTRAIDO_EM } from "../../fontes.ts";
import { ErroApi } from "../../erros.ts";
import { lerRecorte, type Recorte } from "../recorte.ts";
import { estrategiasDoTerritorio } from "../consultas.ts";
import { resumosDoTerritorio } from "../resumos.ts";

export const telaExportacao = Router();

type Valor = string | number | null;
interface Tabela {
  cabecalho: string[];
  linhas: Valor[][];
  ressalvas?: string[];
}

interface Conjunto {
  id: string;
  grupo: string;
  titulo: string;
  descricao: string;
  /** Pode virar PDF quando couber (até 400 linhas): conjuntos de resumo. */
  pdfPossivel: boolean;
  filtros: Array<"periodo" | "uf" | "sexo">;
  /** Colunas e o que cada uma significa — alimenta o dicionário de dados. */
  colunas: Array<[string, string]>;
  gerar: (r: Recorte) => Tabela;
}

const LIMITE_DE_LINHAS = 300_000;
const MAXIMO_NO_PDF = 400;
const marc = (n: number) => new Array(n).fill("?").join(",");
const pct = (parte: number | null, todo: number | null): number | null =>
  parte !== null && todo !== null && todo > 0 ? Math.round((1000 * parte) / todo) / 10 : null;
const territorioSql = (r: Recorte) => (r.uf ? { sql: "AND m.uf = ?", params: [r.uf] } : { sql: "", params: [] as unknown[] });
const anoParcial = (ano: number) => (ano >= META.anoParcial ? "Sim" : "Não");
const fonteDoAno = (ano: number) =>
  ano <= META.anoMaximo ? "TabNet/PNI (dose repartida por coorte)" : "Microdado RNDS/PNI (contado por pessoa)";
const ROTULO_SEVERIDADE: Record<string, string> = { critica: "Crítica", elevada: "Elevada", atencao: "Atenção", media: "Média", baixa: "Baixa" };
const legivel = (t: string) => {
  const x = t.replace(/_/g, " ").toLowerCase();
  return x.charAt(0).toUpperCase() + x.slice(1);
};
const ROTULO_TENDENCIA: Record<string, string> = { up: "Em alta", down: "Em queda", stable: "Estável", flat: "Estável" };
const ROTULO_RISCO: Record<string, string> = { baixo: "Baixo", moderado: "Moderado", elevado: "Elevado", critico: "Crítico" };
const NOMES_DE_SEXO: Record<string, string> = { F: "Feminino", M: "Masculino" };

/* ------------------------------------------------------------------ séries de cobertura */

type LinhaDeCobertura = {
  cod_ibge: number;
  nome: string;
  uf: string;
  porte: string | null;
  ano: number;
  vac: number | null;
  pop: number | null;
};

/** Cobertura de 1ª dose, 9 a 14 anos: TabNet até 2022 e microdado depois (a mesma régua das telas). */
function coberturaPorTerritorio(r: Recorte, nivel: "municipio" | "uf"): LinhaDeCobertura[] {
  const t = territorioSql(r);
  const chave = nivel === "municipio" ? "m.cod_ibge" : "m.uf";
  const sel = nivel === "municipio" ? "m.cod_ibge AS cod_ibge, m.nome AS nome, m.uf AS uf, m.porte AS porte" : "0 AS cod_ibge, m.uf AS nome, m.uf AS uf, NULL AS porte";
  const antigo = consultar<LinhaDeCobertura>(
    `SELECT ${sel}, c.ano_referencia AS ano, SUM(c.doses_estimadas) AS vac, SUM(c.pop_alvo) AS pop
       FROM cobertura c JOIN municipio m ON m.cod_ibge = c.cod_ibge
      WHERE c.ano_referencia BETWEEN ? AND ? AND c.ano_referencia <= ? AND c.sexo IN (${marc(r.sexos.length)}) ${t.sql}
      GROUP BY ${chave}, c.ano_referencia`,
    [r.inicio, r.fim, META.anoMaximo, ...r.sexos, ...t.params],
  );
  const novo = consultar<LinhaDeCobertura>(
    `SELECT ${sel}, l.ano_referencia AS ano, SUM(l.vacinados_est) AS vac, SUM(l.pop_alvo) AS pop
       FROM lacuna_vacinal l JOIN municipio m ON m.cod_ibge = l.cod_ibge
      WHERE l.ano_referencia BETWEEN ? AND ? AND l.ano_referencia > ? AND l.faixa = '9_14'
        AND l.coorte_nascimento IS NULL AND l.sexo IN (${marc(r.sexos.length)}) ${t.sql}
      GROUP BY ${chave}, l.ano_referencia`,
    [r.inicio, r.fim, META.anoMaximo, ...r.sexos, ...t.params],
  );
  return [...antigo, ...novo].sort((a, b) => a.uf.localeCompare(b.uf) || a.nome.localeCompare(b.nome, "pt-BR") || a.ano - b.ano);
}

const RESSALVA_COBERTURA =
  "Cobertura da 1ª dose em 9 a 14 anos. Até 2022 a dose do TabNet é repartida por coorte (estimada); de 2023 em diante é contada por pessoa no microdado. Acima de 100% é real e indica dose aplicada em quem não mora no município.";

/* ------------------------------------------------------------------ conjuntos */

const CONJUNTOS: Conjunto[] = [
  {
    id: "panorama",
    grupo: "Resumos",
    titulo: "Panorama do HPV por estado",
    descricao: "Um resumo de uma página: cobertura, pessoas que faltam e esquema completo por estado, no último ano com dado.",
    pdfPossivel: true,
    filtros: ["sexo"],
    colunas: [
      ["UF", "Sigla da unidade da federação"],
      ["Ano de referência", "Último ano com dado completo no país"],
      ["Cobertura da 1ª dose (%)", "Pessoas de 9 a 14 anos com 1ª dose sobre a população-alvo"],
      ["Faltam vacinar", "Pessoas de 9 a 14 anos sem a 1ª dose (estimativa)"],
      ["Esquema completo (%)", "Dose única ou 1ª e 2ª doses, sobre a população-alvo (acumulado desde 2023)"],
      ["Municípios abaixo de 70%", "Quantidade de municípios com cobertura abaixo de 70%"],
    ],
    gerar: (r) => {
      const ano = META.anoMaximoLacuna - 1; // último ano fechado
      const t = { ...r, inicio: ano, fim: ano, uf: null as string | null };
      const cob = coberturaPorTerritorio(t, "uf");
      const lac = consultar<{ uf: string; faltam: number | null }>(
        `SELECT m.uf AS uf, SUM(l.faltam_est) AS faltam FROM lacuna_vacinal l JOIN municipio m ON m.cod_ibge = l.cod_ibge
          WHERE l.ano_referencia = ? AND l.faixa = '9_14' AND l.coorte_nascimento IS NULL AND l.confiabilidade <> 'INDETERMINADA'
            AND l.sexo IN (${marc(r.sexos.length)}) GROUP BY m.uf`,
        [ano, ...r.sexos],
      );
      const esq = consultar<{ uf: string; completaram: number }>(
        `SELECT m.uf AS uf, SUM(e.completaram) AS completaram FROM esquema_vacinal e JOIN municipio m ON m.cod_ibge = e.cod_ibge
          WHERE e.ano = ? AND e.sexo IN (${marc(r.sexos.length)}) GROUP BY m.uf`,
        [ano, ...r.sexos],
      );
      const abaixo = consultar<{ uf: string; n: number }>(
        `SELECT m.uf AS uf, COUNT(*) AS n FROM (
            SELECT l.cod_ibge AS cod_ibge, SUM(l.vacinados_est) AS v, SUM(l.pop_alvo) AS p FROM lacuna_vacinal l
             WHERE l.ano_referencia = ? AND l.faixa = '9_14' AND l.coorte_nascimento IS NULL AND l.sexo IN (${marc(r.sexos.length)})
             GROUP BY l.cod_ibge) x JOIN municipio m ON m.cod_ibge = x.cod_ibge WHERE x.p > 0 AND 100.0 * x.v / x.p < 70 GROUP BY m.uf`,
        [ano, ...r.sexos],
      );
      const porUf = <T extends { uf: string }>(l: T[]) => new Map(l.map((x) => [x.uf, x]));
      const lacuna = porUf(lac);
      const esquema = porUf(esq);
      const abx = porUf(abaixo);
      return {
        cabecalho: ["UF", "Ano de referência", "Cobertura da 1ª dose (%)", "Faltam vacinar", "Esquema completo (%)", "Municípios abaixo de 70%"],
        linhas: cob.map((c) => [
          c.uf,
          ano,
          pct(c.vac, c.pop),
          lacuna.get(c.uf)?.faltam ?? null,
          pct(esquema.get(c.uf)?.completaram ?? null, c.pop),
          abx.get(c.uf)?.n ?? 0,
        ]),
        ressalvas: [RESSALVA_COBERTURA, "Faltam vacinar é a estimativa central; municípios com confiança indeterminada não entram no total."],
      };
    },
  },
  {
    id: "cobertura-uf-ano",
    grupo: "Cobertura e doses",
    titulo: "Cobertura por estado e ano",
    descricao: "A série histórica de cobertura da 1ª dose (9 a 14 anos) de cada estado, de 2014 a 2026.",
    pdfPossivel: true,
    filtros: ["periodo", "uf", "sexo"],
    colunas: [
      ["UF", "Sigla da unidade da federação"],
      ["Ano", "Ano de referência"],
      ["Ano parcial", "Sim quando o ano ainda está em andamento"],
      ["População-alvo", "Pessoas de 9 a 14 anos"],
      ["Vacinados (1ª dose)", "Pessoas com ao menos a 1ª dose"],
      ["Cobertura (%)", "Vacinados sobre a população-alvo"],
      ["Fonte", "Origem do número no ano"],
    ],
    gerar: (r) => ({
      cabecalho: ["UF", "Ano", "Ano parcial", "População-alvo", "Vacinados (1ª dose)", "Cobertura (%)", "Fonte"],
      linhas: coberturaPorTerritorio(r, "uf").map((c) => [c.uf, c.ano, anoParcial(c.ano), c.pop === null ? null : Math.round(c.pop), c.vac === null ? null : Math.round(c.vac), pct(c.vac, c.pop), fonteDoAno(c.ano)]),
      ressalvas: [RESSALVA_COBERTURA],
    }),
  },
  {
    id: "cobertura-municipio-ano",
    grupo: "Cobertura e doses",
    titulo: "Cobertura por município e ano",
    descricao: "Cobertura da 1ª dose de cada um dos 5.571 municípios, ano a ano. A base para qualquer análise territorial.",
    pdfPossivel: false,
    filtros: ["periodo", "uf", "sexo"],
    colunas: [
      ["Código IBGE", "Código do município no IBGE (7 dígitos)"],
      ["Município", "Nome do município"],
      ["UF", "Sigla da unidade da federação"],
      ["Porte", "Porte do município pela população"],
      ["Ano", "Ano de referência"],
      ["Ano parcial", "Sim quando o ano ainda está em andamento"],
      ["População-alvo", "Pessoas de 9 a 14 anos"],
      ["Vacinados (1ª dose)", "Pessoas com ao menos a 1ª dose"],
      ["Cobertura (%)", "Vacinados sobre a população-alvo; pode passar de 100%"],
      ["Fonte", "Origem do número no ano"],
    ],
    gerar: (r) => ({
      cabecalho: ["Código IBGE", "Município", "UF", "Porte", "Ano", "Ano parcial", "População-alvo", "Vacinados (1ª dose)", "Cobertura (%)", "Fonte"],
      linhas: coberturaPorTerritorio(r, "municipio").map((c) => [String(c.cod_ibge), c.nome, c.uf, c.porte, c.ano, anoParcial(c.ano), c.pop === null ? null : Math.round(c.pop), c.vac === null ? null : Math.round(c.vac), pct(c.vac, c.pop), fonteDoAno(c.ano)]),
      ressalvas: [RESSALVA_COBERTURA],
    }),
  },
  {
    id: "esquema-uf-ano",
    grupo: "Cobertura e doses",
    titulo: "Esquema vacinal por estado e ano",
    descricao: "Quem iniciou, quem completou, quem só tem a 1ª dose e quem tem a 2ª, por estado (2023 em diante).",
    pdfPossivel: true,
    filtros: ["periodo", "uf", "sexo"],
    colunas: [
      ["UF", "Sigla da unidade da federação"],
      ["Ano", "Ano de referência (acumulado desde 2023)"],
      ["Iniciaram", "Pessoas de 9 a 14 anos com alguma dose"],
      ["Completaram", "Dose única, ou 1ª e 2ª doses"],
      ["Só a 1ª dose", "Pessoas com a 1ª dose e sem a 2ª nem dose única"],
      ["Com a 2ª dose", "Pessoas com a 2ª dose"],
      ["Esquema completo (%)", "Completaram sobre quem iniciou"],
    ],
    gerar: (r) => {
      const t = territorioSql(r);
      const l = consultar<{ uf: string; ano: number; i: number; c: number; s: number; d: number }>(
        `SELECT m.uf AS uf, e.ano AS ano, SUM(e.iniciaram) AS i, SUM(e.completaram) AS c, SUM(e.so_primeira) AS s, SUM(e.com_segunda) AS d
           FROM esquema_vacinal e JOIN municipio m ON m.cod_ibge = e.cod_ibge
          WHERE e.ano BETWEEN ? AND ? AND e.sexo IN (${marc(r.sexos.length)}) ${t.sql} GROUP BY m.uf, e.ano ORDER BY m.uf, e.ano`,
        [r.inicio, r.fim, ...r.sexos, ...t.params],
      );
      return {
        cabecalho: ["UF", "Ano", "Iniciaram", "Completaram", "Só a 1ª dose", "Com a 2ª dose", "Esquema completo (%)"],
        linhas: l.map((x) => [x.uf, x.ano, x.i, x.c, x.s, x.d, pct(x.c, x.i)]),
        ressalvas: ["Contado por pessoa no microdado da RNDS, acumulado desde janeiro de 2023. Desde 2024 o calendário é de dose única: quem tem dose única está com o esquema completo. Antes de 2023 a 2ª dose não existe na base (o TabNet não a trouxe)."],
      };
    },
  },
  {
    id: "esquema-municipio-ano",
    grupo: "Cobertura e doses",
    titulo: "Esquema vacinal por município e ano",
    descricao: "O mesmo esquema (iniciaram, completaram, só 1ª, 2ª dose) para cada município.",
    pdfPossivel: false,
    filtros: ["periodo", "uf", "sexo"],
    colunas: [
      ["Código IBGE", "Código do município no IBGE"],
      ["Município", "Nome do município"],
      ["UF", "Sigla da unidade da federação"],
      ["Ano", "Ano de referência (acumulado desde 2023)"],
      ["Iniciaram", "Pessoas de 9 a 14 anos com alguma dose"],
      ["Completaram", "Dose única, ou 1ª e 2ª doses"],
      ["Só a 1ª dose", "Pessoas com a 1ª dose e sem a 2ª nem dose única"],
      ["Com a 2ª dose", "Pessoas com a 2ª dose"],
      ["Esquema completo (%)", "Completaram sobre quem iniciou"],
    ],
    gerar: (r) => {
      const t = territorioSql(r);
      const l = consultar<{ cod: number; nome: string; uf: string; ano: number; i: number; c: number; s: number; d: number }>(
        `SELECT m.cod_ibge AS cod, m.nome AS nome, m.uf AS uf, e.ano AS ano, SUM(e.iniciaram) AS i, SUM(e.completaram) AS c, SUM(e.so_primeira) AS s, SUM(e.com_segunda) AS d
           FROM esquema_vacinal e JOIN municipio m ON m.cod_ibge = e.cod_ibge
          WHERE e.ano BETWEEN ? AND ? AND e.sexo IN (${marc(r.sexos.length)}) ${t.sql} GROUP BY m.cod_ibge, e.ano ORDER BY m.uf, m.nome, e.ano`,
        [r.inicio, r.fim, ...r.sexos, ...t.params],
      );
      return {
        cabecalho: ["Código IBGE", "Município", "UF", "Ano", "Iniciaram", "Completaram", "Só a 1ª dose", "Com a 2ª dose", "Esquema completo (%)"],
        linhas: l.map((x) => [String(x.cod), x.nome, x.uf, x.ano, x.i, x.c, x.s, x.d, pct(x.c, x.i)]),
        ressalvas: ["Contado por pessoa no microdado da RNDS, acumulado desde janeiro de 2023."],
      };
    },
  },
  {
    id: "coortes-brasil",
    grupo: "Coortes",
    titulo: "Coortes de nascimento (país)",
    descricao: "Para cada ano de nascimento: população, 1ª dose, 2ª dose, esquema completo e só 1ª dose (2023 em diante).",
    pdfPossivel: true,
    filtros: ["periodo", "uf", "sexo"],
    colunas: [
      ["Ano", "Ano de referência"],
      ["Coorte (ano de nascimento)", "Ano de nascimento (±1 ano: o microdado traz a idade na dose)"],
      ["Idade no ano", "Ano de referência menos a coorte"],
      ["População", "Pessoas da coorte (Censo 2022 envelhecido)"],
      ["Com dose registrada", "Pessoas com alguma dose desde 2023 (piso: não inclui quem se vacinou antes)"],
      ["Só a 1ª dose", "Pessoas com a 1ª dose e sem a 2ª nem dose única"],
      ["Com a 2ª dose", "Pessoas com a 2ª dose"],
      ["Esquema completo", "Dose única, ou 1ª e 2ª doses"],
      ["Esquema completo (%)", "Esquema completo sobre a população da coorte"],
    ],
    gerar: (r) => {
      const t = territorioSql(r);
      const e = consultar<{ ano: number; coorte: number; i: number; s: number; d: number; c: number }>(
        `SELECT e.ano AS ano, e.coorte AS coorte, SUM(e.iniciaram) AS i, SUM(e.so_primeira) AS s, SUM(e.com_segunda) AS d, SUM(e.completaram) AS c
           FROM esquema_por_coorte e JOIN municipio m ON m.cod_ibge = e.cod_ibge
          WHERE e.ano BETWEEN ? AND ? AND e.sexo IN (${marc(r.sexos.length)}) ${t.sql} GROUP BY e.ano, e.coorte ORDER BY e.ano, e.coorte`,
        [Math.max(r.inicio, META.anoMinimoMicrodado), r.fim, ...r.sexos, ...t.params],
      );
      const pop = consultar<{ ano: number; idade: number; p: number }>(
        `SELECT p.ano AS ano, p.idade AS idade, SUM(p.quantidade) AS p FROM populacao p JOIN municipio m ON m.cod_ibge = p.cod_ibge
          WHERE p.ano BETWEEN ? AND ? AND p.sexo IN (${marc(r.sexos.length)}) ${t.sql} GROUP BY p.ano, p.idade`,
        [Math.max(r.inicio, META.anoMinimoMicrodado), r.fim, ...r.sexos, ...t.params],
      );
      const populacao = new Map(pop.map((x) => [`${x.ano}-${x.idade}`, x.p]));
      return {
        cabecalho: ["Ano", "Coorte (ano de nascimento)", "Idade no ano", "População", "Com dose registrada", "Só a 1ª dose", "Com a 2ª dose", "Esquema completo", "Esquema completo (%)"],
        linhas: e
          .filter((x) => x.ano - x.coorte >= 9 && x.ano - x.coorte <= 19)
          .map((x) => {
            const idade = x.ano - x.coorte;
            const p = populacao.get(`${x.ano}-${idade}`) ?? null;
            return [x.ano, x.coorte, idade, p === null ? null : Math.round(p), x.i, x.s, x.d, x.c, pct(x.c, p)];
          }),
        ressalvas: ["Coortes contadas por pessoa no microdado, acumuladas desde janeiro de 2023. A coorte tem ±1 ano de ambiguidade. Para coortes mais velhas é um piso: quem se vacinou antes de 2023 não tem identificador na base."],
      };
    },
  },
  {
    id: "doses-mensais",
    grupo: "Cobertura e doses",
    titulo: "Doses aplicadas por mês",
    descricao: "A série mensal de doses e pessoas, por estado, faixa etária e sexo (janeiro de 2023 em diante).",
    pdfPossivel: false,
    filtros: ["periodo", "uf", "sexo"],
    colunas: [
      ["UF", "Sigla da unidade da federação"],
      ["Ano", "Ano da dose"],
      ["Mês", "Mês da dose (1 a 12)"],
      ["Faixa etária", "9 a 14, 15 a 19 ou 20 a 45 anos"],
      ["Sexo", "Feminino ou masculino"],
      ["Doses", "Doses aplicadas"],
      ["Pessoas", "Pessoas distintas vacinadas no mês"],
    ],
    gerar: (r) => {
      const t = territorioSql(r);
      const l = consultar<{ uf: string; ano: number; mes: number; faixa: string; sexo: string; d: number; p: number }>(
        `SELECT m.uf AS uf, p.ano AS ano, p.mes AS mes, p.faixa AS faixa, p.sexo AS sexo, SUM(p.doses) AS d, SUM(p.pessoas) AS p
           FROM doses_por_mes p JOIN municipio m ON m.cod_ibge = p.cod_ibge
          WHERE p.ano BETWEEN ? AND ? AND p.sexo IN (${marc(r.sexos.length)}) ${t.sql} GROUP BY m.uf, p.ano, p.mes, p.faixa, p.sexo ORDER BY m.uf, p.ano, p.mes`,
        [Math.max(r.inicio, META.anoMinimoMicrodado), r.fim, ...r.sexos, ...t.params],
      );
      return {
        cabecalho: ["UF", "Ano", "Mês", "Faixa etária", "Sexo", "Doses", "Pessoas"],
        linhas: l.map((x) => [x.uf, x.ano, x.mes, x.faixa.replace("_", " a ") + " anos", NOMES_DE_SEXO[x.sexo] ?? x.sexo, x.d, x.p]),
        ressalvas: ["Microdado da RNDS/PNI. O último mês publicado pode ser parcial: veja o aviso de completude."],
      };
    },
  },
  {
    id: "lacuna-uf",
    grupo: "Quem falta vacinar",
    titulo: "Pessoas que faltam vacinar por estado",
    descricao: "A estimativa de quantas pessoas ainda não têm a 1ª dose, por estado e ano, com a faixa provável.",
    pdfPossivel: true,
    filtros: ["periodo", "uf", "sexo"],
    colunas: [
      ["UF", "Sigla da unidade da federação"],
      ["Ano", "Ano de referência"],
      ["Faixa etária", "9 a 14 ou 15 a 19 anos"],
      ["População-alvo", "Pessoas da faixa"],
      ["Vacinados (estimado)", "Pessoas com a 1ª dose"],
      ["Faltam (estimado)", "Estimativa central de quem falta"],
      ["Faltam (mínimo)", "Limite inferior da faixa provável"],
      ["Faltam (máximo)", "Limite superior da faixa provável"],
    ],
    gerar: (r) => {
      const t = territorioSql(r);
      const l = consultar<{ uf: string; ano: number; faixa: string; pop: number; v: number; f: number; mi: number; ma: number }>(
        `SELECT m.uf AS uf, l.ano_referencia AS ano, l.faixa AS faixa, SUM(l.pop_alvo) AS pop, SUM(l.vacinados_est) AS v,
                SUM(l.faltam_est) AS f, SUM(l.faltam_min) AS mi, SUM(l.faltam_max) AS ma
           FROM lacuna_vacinal l JOIN municipio m ON m.cod_ibge = l.cod_ibge
          WHERE l.ano_referencia BETWEEN ? AND ? AND l.coorte_nascimento IS NULL AND l.confiabilidade <> 'INDETERMINADA'
            AND l.sexo IN (${marc(r.sexos.length)}) ${t.sql} GROUP BY m.uf, l.ano_referencia, l.faixa ORDER BY m.uf, l.ano_referencia, l.faixa`,
        [r.inicio, r.fim, ...r.sexos, ...t.params],
      );
      return {
        cabecalho: ["UF", "Ano", "Faixa etária", "População-alvo", "Vacinados (estimado)", "Faltam (estimado)", "Faltam (mínimo)", "Faltam (máximo)"],
        linhas: l.map((x) => [x.uf, x.ano, x.faixa.replace("_", " a ") + " anos", Math.round(x.pop), Math.round(x.v), Math.round(x.f), Math.round(x.mi), Math.round(x.ma)]),
        ressalvas: ["Estimativa com faixa provável. Municípios com confiança indeterminada ficam de fora dos totais (nunca entram como zero)."],
      };
    },
  },
  {
    id: "lacuna-municipio",
    grupo: "Quem falta vacinar",
    titulo: "Pessoas que faltam vacinar por município",
    descricao: "A lacuna de cada município, com a confiança do número: a base da lista de quem chamar.",
    pdfPossivel: false,
    filtros: ["periodo", "uf", "sexo"],
    colunas: [
      ["Código IBGE", "Código do município no IBGE"],
      ["Município", "Nome do município"],
      ["UF", "Sigla da unidade da federação"],
      ["Ano", "Ano de referência"],
      ["Faixa etária", "9 a 14 ou 15 a 19 anos"],
      ["População-alvo", "Pessoas da faixa"],
      ["Vacinados (estimado)", "Pessoas com a 1ª dose"],
      ["Faltam (estimado)", "Estimativa central; vazio quando indeterminada"],
      ["Faltam (mínimo)", "Limite inferior da faixa provável"],
      ["Faltam (máximo)", "Limite superior da faixa provável"],
      ["Confiança", "Alta, média, baixa ou indeterminada"],
    ],
    gerar: (r) => {
      const t = territorioSql(r);
      const l = consultar<{ cod: number; nome: string; uf: string; ano: number; faixa: string; pop: number; v: number; f: number | null; mi: number; ma: number; conf: string }>(
        `SELECT m.cod_ibge AS cod, m.nome AS nome, m.uf AS uf, l.ano_referencia AS ano, l.faixa AS faixa, SUM(l.pop_alvo) AS pop,
                SUM(l.vacinados_est) AS v, SUM(l.faltam_est) AS f, SUM(l.faltam_min) AS mi, SUM(l.faltam_max) AS ma, MIN(l.confiabilidade) AS conf
           FROM lacuna_vacinal l JOIN municipio m ON m.cod_ibge = l.cod_ibge
          WHERE l.ano_referencia BETWEEN ? AND ? AND l.coorte_nascimento IS NULL AND l.sexo IN (${marc(r.sexos.length)}) ${t.sql}
          GROUP BY m.cod_ibge, l.ano_referencia, l.faixa ORDER BY m.uf, m.nome, l.ano_referencia, l.faixa`,
        [r.inicio, r.fim, ...r.sexos, ...t.params],
      );
      return {
        cabecalho: ["Código IBGE", "Município", "UF", "Ano", "Faixa etária", "População-alvo", "Vacinados (estimado)", "Faltam (estimado)", "Faltam (mínimo)", "Faltam (máximo)", "Confiança"],
        linhas: l.map((x) => [String(x.cod), x.nome, x.uf, x.ano, x.faixa.replace("_", " a ") + " anos", Math.round(x.pop), Math.round(x.v), x.conf === "INDETERMINADA" ? null : x.f === null ? null : Math.round(x.f), Math.round(x.mi), Math.round(x.ma), x.conf.charAt(0) + x.conf.slice(1).toLowerCase()]),
        ressalvas: ["Estimativa com faixa provável. Onde a confiança é indeterminada, o número central fica em branco."],
      };
    },
  },
  {
    id: "unidades",
    grupo: "Rede de vacinação",
    titulo: "Unidades que aplicaram a vacina",
    descricao: "Cada estabelecimento (CNES) que aplicou dose de HPV, por ano, com doses e pessoas.",
    pdfPossivel: false,
    filtros: ["periodo", "uf"],
    colunas: [
      ["CNES", "Código do estabelecimento de saúde"],
      ["Unidade", "Nome fantasia do estabelecimento no CNES (ou a razão social, sem cadastro)"],
      ["Razão social", "Nome jurídico, como vem no microdado"],
      ["Endereço", "Endereço no cadastro do CNES"],
      ["Telefone", "Telefone no cadastro do CNES"],
      ["Código IBGE", "Município do estabelecimento"],
      ["Município", "Nome do município"],
      ["UF", "Sigla da unidade da federação"],
      ["Tipo", "Tipo do estabelecimento"],
      ["Natureza", "Natureza jurídica"],
      ["Ano", "Ano da dose"],
      ["Doses", "Doses aplicadas no ano"],
      ["Pessoas", "Pessoas vacinadas no ano"],
    ],
    gerar: (r) => {
      const t = territorioSql(r);
      const cad = consultarUm<{ n: number }>("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'unidade_cadastro'")?.n === 1;
      /* LIMIT ? no SELECT: o corte em `LIMITE_DE_LINHAS` do endpoint acontece
         DEPOIS, sobre o array pronto — sem teto no SQL, uma exportação de país
         inteira construía milhões de linhas de memória ANTES de ser cortada. */
      const l = consultar<{ cnes: string; fant: string | null; nome: string; end: string | null; tel: string | null; cod: number; mun: string; uf: string; tipo: string; nat: string; ano: number; d: number; p: number }>(
        `SELECT u.cnes AS cnes, ${cad ? "c.fantasia AS fant, c.endereco AS end, c.telefone AS tel" : "NULL AS fant, NULL AS end, NULL AS tel"}, u.nome AS nome, m.cod_ibge AS cod, m.nome AS mun, m.uf AS uf, u.tipo AS tipo, u.natureza AS nat, u.ano AS ano, u.doses AS d, u.pessoas AS p
           FROM unidade_aplicadora u JOIN municipio m ON m.cod_ibge = u.cod_ibge ${cad ? "LEFT JOIN unidade_cadastro c ON c.cnes = u.cnes" : ""}
          WHERE u.ano BETWEEN ? AND ? ${t.sql} ORDER BY m.uf, m.nome, u.ano, u.doses DESC LIMIT ?`,
        [Math.max(r.inicio, META.anoMinimoMicrodado), r.fim, ...t.params, LIMITE_DE_LINHAS],
      );
      return {
        cabecalho: ["CNES", "Unidade", "Razão social", "Endereço", "Telefone", "Código IBGE", "Município", "UF", "Tipo", "Natureza", "Ano", "Doses", "Pessoas"],
        linhas: l.map((x) => [String(x.cnes), x.fant ?? x.nome, x.nome, x.end, x.tel, String(x.cod), x.mun, x.uf, x.tipo, x.nat, x.ano, x.d, x.p]),
        ressalvas: ["Microdado da RNDS/PNI (2023 em diante). A unidade é a do local de aplicação, não a de residência da pessoa."],
      };
    },
  },
  {
    id: "estrategias",
    grupo: "Cobertura e doses",
    titulo: "Doses por estratégia de vacinação",
    descricao: "Doses e pessoas por estratégia (rotina, campanha, intensificação…), estado, ano, faixa e sexo.",
    pdfPossivel: false,
    filtros: ["periodo", "uf", "sexo"],
    colunas: [
      ["UF", "Sigla da unidade da federação"],
      ["Ano", "Ano da dose"],
      ["Faixa etária", "9 a 14, 15 a 19 ou 20 a 45 anos"],
      ["Estratégia", "Estratégia de vacinação registrada"],
      ["Sexo", "Feminino ou masculino"],
      ["Doses", "Doses aplicadas"],
      ["Pessoas", "Pessoas vacinadas"],
    ],
    gerar: (r) => {
      const t = territorioSql(r);
      const l = consultar<{ uf: string; ano: number; faixa: string; est: string; sexo: string; d: number; p: number }>(
        `SELECT m.uf AS uf, e.ano AS ano, e.faixa AS faixa, e.estrategia AS est, e.sexo AS sexo, SUM(e.doses) AS d, SUM(e.pessoas) AS p
           FROM doses_por_estrategia e JOIN municipio m ON m.cod_ibge = e.cod_ibge
          WHERE e.ano BETWEEN ? AND ? AND e.sexo IN (${marc(r.sexos.length)}) ${t.sql} GROUP BY m.uf, e.ano, e.faixa, e.estrategia, e.sexo ORDER BY m.uf, e.ano`,
        [Math.max(r.inicio, META.anoMinimoMicrodado), r.fim, ...r.sexos, ...t.params],
      );
      return {
        cabecalho: ["UF", "Ano", "Faixa etária", "Estratégia", "Sexo", "Doses", "Pessoas"],
        linhas: l.map((x) => [x.uf, x.ano, x.faixa.replace("_", " a ") + " anos", x.est, NOMES_DE_SEXO[x.sexo] ?? x.sexo, x.d, x.p]),
      };
    },
  },
  {
    id: "populacao-alvo",
    grupo: "Cobertura e doses",
    titulo: "População-alvo por estado, idade e ano",
    descricao: "O denominador de tudo: a população de 9 a 19 anos de cada estado (Censo 2022 envelhecido).",
    pdfPossivel: false,
    filtros: ["periodo", "uf", "sexo"],
    colunas: [
      ["UF", "Sigla da unidade da federação"],
      ["Ano", "Ano de referência"],
      ["Idade", "Idade simples (9 a 19)"],
      ["Sexo", "Feminino ou masculino"],
      ["Pessoas", "População estimada"],
    ],
    gerar: (r) => {
      const t = territorioSql(r);
      const l = consultar<{ uf: string; ano: number; idade: number; sexo: string; q: number }>(
        `SELECT m.uf AS uf, p.ano AS ano, p.idade AS idade, p.sexo AS sexo, SUM(p.quantidade) AS q
           FROM populacao p JOIN municipio m ON m.cod_ibge = p.cod_ibge
          WHERE p.ano BETWEEN ? AND ? AND p.sexo IN (${marc(r.sexos.length)}) ${t.sql} GROUP BY m.uf, p.ano, p.idade, p.sexo ORDER BY m.uf, p.ano, p.idade`,
        [r.inicio, r.fim, ...r.sexos, ...t.params],
      );
      return {
        cabecalho: ["UF", "Ano", "Idade", "Sexo", "Pessoas"],
        linhas: l.map((x) => [x.uf, x.ano, x.idade, NOMES_DE_SEXO[x.sexo] ?? x.sexo, Math.round(x.q)]),
        ressalvas: ["Estimativa por envelhecimento de coorte do Censo 2022 (IBGE). Não há censo depois de 2022."],
      };
    },
  },
  {
    id: "qualidade-municipio",
    grupo: "Qualidade dos dados",
    titulo: "Qualidade do registro por município",
    descricao: "Quão bem o município registra a vacinação frente ao esperado: razão de registro e classificação.",
    pdfPossivel: false,
    filtros: ["uf", "sexo"],
    colunas: [
      ["Código IBGE", "Código do município no IBGE"],
      ["Município", "Nome do município"],
      ["UF", "Sigla da unidade da federação"],
      ["Sexo", "Feminino ou masculino"],
      ["Doses registradas", "Doses registradas no período avaliado"],
      ["Elegíveis estimados", "Pessoas elegíveis esperadas"],
      ["Razão de registro", "Doses registradas sobre elegíveis estimados"],
      ["Classificação", "Classificação do registro"],
    ],
    gerar: (r) => {
      const t = territorioSql(r);
      const l = consultar<{ cod: number; nome: string; uf: string; sexo: string; d: number; e: number; razao: number | null; cls: string }>(
        `SELECT m.cod_ibge AS cod, m.nome AS nome, m.uf AS uf, q.sexo AS sexo, q.doses_registradas AS d, q.elegiveis_estimados AS e, q.razao_registro AS razao, q.classificacao AS cls
           FROM qualidade_registro q JOIN municipio m ON m.cod_ibge = q.cod_ibge
          WHERE q.sexo IN (${marc(r.sexos.length)}) ${t.sql} ORDER BY m.uf, m.nome, q.sexo`,
        [...r.sexos, ...t.params],
      );
      return {
        cabecalho: ["Código IBGE", "Município", "UF", "Sexo", "Doses registradas", "Elegíveis estimados", "Razão de registro", "Classificação"],
        linhas: l.map((x) => [String(x.cod), x.nome, x.uf, NOMES_DE_SEXO[x.sexo] ?? x.sexo, x.d, x.e === null ? null : Math.round(x.e), x.razao === null ? null : Math.round(x.razao * 100) / 100, legivel(x.cls)]),
      };
    },
  },
  {
    id: "anomalias",
    grupo: "Qualidade dos dados",
    titulo: "Anomalias detectadas",
    descricao: "Registros atípicos que merecem conferência antes de virar leitura epidemiológica, com a severidade.",
    pdfPossivel: false,
    filtros: ["periodo", "uf"],
    colunas: [
      ["Código IBGE", "Código do município no IBGE"],
      ["Município", "Nome do município"],
      ["UF", "Sigla da unidade da federação"],
      ["Ano", "Ano da anomalia"],
      ["Tipo", "Tipo da anomalia"],
      ["Severidade", "Crítica, alta ou média"],
      ["Valor", "Valor que disparou a regra"],
      ["Descrição", "O que a regra encontrou"],
    ],
    gerar: (r) => {
      const t = territorioSql(r);
      const l = consultar<{ cod: number; nome: string; uf: string; ano: number; tipo: string; sev: string; valor: number | null; desc: string }>(
        `SELECT m.cod_ibge AS cod, m.nome AS nome, m.uf AS uf, a.ano AS ano, a.tipo AS tipo, a.severidade AS sev, a.valor AS valor, a.descricao AS desc
           FROM anomalia a JOIN municipio m ON m.cod_ibge = a.cod_ibge
          WHERE a.ano BETWEEN ? AND ? ${t.sql} ORDER BY a.severidade, m.uf, m.nome`,
        [r.inicio, r.fim, ...t.params],
      );
      return {
        cabecalho: ["Código IBGE", "Município", "UF", "Ano", "Tipo", "Severidade", "Valor", "Descrição"],
        linhas: l.map((x) => [String(x.cod), x.nome, x.uf, x.ano, legivel(x.tipo), ROTULO_SEVERIDADE[x.sev.toLowerCase()] ?? legivel(x.sev), x.valor, x.desc]),
      };
    },
  },
  {
    id: "municipios-situacao",
    grupo: "Telas do site",
    titulo: "Municípios: situação de cada um",
    descricao: "O que a tela Municípios mostra: cobertura, tendência, população-alvo, distância da meta e risco, município a município.",
    pdfPossivel: false,
    filtros: ["periodo", "uf", "sexo"],
    colunas: [
      ["Código IBGE", "Código do município no IBGE"],
      ["Município", "Nome do município"],
      ["UF", "Sigla da unidade da federação"],
      ["Região", "Grande região"],
      ["Ano de referência", "Último ano do período escolhido"],
      ["Cobertura (%)", "1ª dose em 9 a 14 anos"],
      ["Distância da meta (p.p.)", "Cobertura menos a meta de 90%"],
      ["Tendência", "Comparação com o ano anterior"],
      ["Risco", "Classe pela distância da meta; vazio quando acima de 100% ou sem dado"],
      ["População-alvo", "Pessoas de 9 a 14 anos"],
    ],
    gerar: (r) => {
      const { janela, resumos } = resumosDoTerritorio(r);
      return {
        cabecalho: ["Código IBGE", "Município", "UF", "Região", "Ano de referência", "Cobertura (%)", "Distância da meta (p.p.)", "Tendência", "Risco", "População-alvo"],
        linhas: resumos.map((x) => [
          x.id.replace(/\D/g, ""),
          x.name,
          x.uf,
          x.region,
          janela.referencia,
          x.coverage,
          x.coverage === null ? null : Math.round((x.coverage - META.metaPercentual) * 10) / 10,
          x.trend === null ? null : (ROTULO_TENDENCIA[String(x.trend)] ?? legivel(String(x.trend))),
          x.risk === null ? null : (ROTULO_RISCO[x.risk] ?? legivel(x.risk)),
          x.targetPopulation,
        ]),
        ressalvas: [RESSALVA_COBERTURA],
      };
    },
  },
  {
    id: "risco-municipios",
    grupo: "Telas do site",
    titulo: "Risco: municípios do menos ao mais coberto",
    descricao: "O ranking da tela Risco: cada município com a classe de risco pela distância até a meta de 90%.",
    pdfPossivel: false,
    filtros: ["periodo", "uf", "sexo"],
    colunas: [
      ["Posição", "Do menos coberto (1) para o mais coberto"],
      ["Código IBGE", "Código do município no IBGE"],
      ["Município", "Nome do município"],
      ["UF", "Sigla da unidade da federação"],
      ["Cobertura (%)", "1ª dose em 9 a 14 anos"],
      ["Risco", "Baixo ≥ 90, moderado 75–90, elevado 60–75, crítico < 60"],
    ],
    gerar: (r) => {
      const { resumos } = resumosDoTerritorio(r);
      const com = resumos.filter((x) => x.coverage !== null).sort((a, b) => (a.coverage ?? 0) - (b.coverage ?? 0));
      return {
        cabecalho: ["Posição", "Código IBGE", "Município", "UF", "Cobertura (%)", "Risco"],
        linhas: com.map((x, i) => [i + 1, x.id.replace(/\D/g, ""), x.name, x.uf, x.coverage, x.risk === null ? "Não classificado (acima de 100%)" : (ROTULO_RISCO[x.risk] ?? legivel(x.risk))]),
        ressalvas: ["Risco é a distância até a meta de 90%, não saída de modelo. Cobertura acima de 100% não é classificada."],
      };
    },
  },
  {
    id: "campanhas-acoes",
    grupo: "Telas do site",
    titulo: "Campanhas e ações de vacinação",
    descricao: "As ações dirigidas (campanha, intensificação, busca ativa…) por município, com doses e pessoas — a tela Campanhas.",
    pdfPossivel: false,
    filtros: ["periodo", "uf"],
    colunas: [
      ["Código IBGE", "Código do município no IBGE"],
      ["Município", "Nome do município"],
      ["UF", "Sigla da unidade da federação"],
      ["Ano", "Ano da ação"],
      ["Estratégia", "Estratégia registrada na dose"],
      ["Doses", "Doses aplicadas"],
      ["Pessoas", "Pessoas vacinadas"],
    ],
    gerar: (r) => {
      const linhas: Valor[][] = [];
      /* Cada consulta por ano já sai com `LIMITE_DE_LINHAS` de teto do endpoint,
         e o laço para de empilhar quando o conjunto fecha: sem isto, o corte em
         300 mil acontecia DEPOIS de montar o país inteiro em memória. */
      for (let ano = Math.max(r.inicio, META.anoMinimoMicrodado); ano <= r.fim && linhas.length < LIMITE_DE_LINHAS; ano++) {
        for (const e of estrategiasDoTerritorio(ano, ["Rotina", "Serviço Privado"], { uf: r.uf, municipio: null }, LIMITE_DE_LINHAS)) {
          if (linhas.length >= LIMITE_DE_LINHAS) break;
          linhas.push([String(e.cod_ibge), e.nome, e.uf, ano, e.estrategia, e.doses, e.pessoas]);
        }
      }
      return {
        cabecalho: ["Código IBGE", "Município", "UF", "Ano", "Estratégia", "Doses", "Pessoas"],
        linhas,
        ressalvas: ["Campanha é a estratégia registrada na dose; Rotina e Serviço Privado ficam de fora por não serem ação dirigida. O microdado é agregado por ano."],
      };
    },
  },
  {
    id: "dicionario",
    grupo: "Documentação",
    titulo: "Dicionário de dados",
    descricao: "Cada coluna de cada conjunto do hub: o que é, de onde vem e como ler.",
    pdfPossivel: true,
    filtros: [],
    colunas: [
      ["Conjunto", "Nome do conjunto"],
      ["Coluna", "Nome da coluna"],
      ["Significado", "O que a coluna guarda"],
    ],
    gerar: () => ({
      cabecalho: ["Conjunto", "Coluna", "Significado"],
      linhas: CONJUNTOS.filter((c) => c.id !== "dicionario").flatMap((c) => c.colunas.map(([n, d]): Valor[] => [c.titulo, n, d])),
    }),
  },
];

/** O catálogo, sem linhas: o que a tela do hub mostra nos cartões. */
telaExportacao.get("/exportacao", (_req, res) => {
  res.json({
    anoInicial: META.anoMinimo,
    anoFinal: META.anoMaximoLacuna,
    atualizadoEm: dataDaBase(EXTRAIDO_EM.tabnet),
    conjuntos: CONJUNTOS.map(({ id, grupo, titulo, descricao, pdfPossivel, filtros, colunas }) => ({
      id,
      grupo,
      titulo,
      descricao,
      filtros,
      colunas: colunas.length,
      formatos: pdfPossivel ? ["xlsx", "pdf"] : ["xlsx"],
    })),
  });
});

/** Um conjunto pronto para planilha. */
telaExportacao.get("/exportacao/:id", (req, res) => {
  const conjunto = CONJUNTOS.find((c) => c.id === req.params.id);
  if (!conjunto) throw new ErroApi(404, "conjunto-inexistente", `Não há conjunto de exportação "${req.params.id}".`);
  const recorte = lerRecorte(req.query);
  const tabela = conjunto.gerar(recorte);
  const total = tabela.linhas.length;
  const truncado = total > LIMITE_DE_LINHAS;
  const linhas = truncado ? tabela.linhas.slice(0, LIMITE_DE_LINHAS) : tabela.linhas;
  res.json({
    id: conjunto.id,
    titulo: conjunto.titulo,
    cabecalho: tabela.cabecalho,
    linhas,
    totalLinhas: total,
    truncado,
    /* PDF só quando o conjunto é de resumo E o recorte pedido cabe em poucas páginas. */
    formatos: conjunto.pdfPossivel && total <= MAXIMO_NO_PDF ? ["xlsx", "pdf"] : ["xlsx"],
    recorte: { inicio: recorte.inicio, fim: recorte.fim, uf: recorte.uf ?? "todos", sexo: recorte.sexo },
    fonte: "HPVISION — RNDS/PNI (microdado), TabNet/PNI (2014–2022) e IBGE",
    ressalvas: [...(tabela.ressalvas ?? []), ...(truncado ? [`Mostrando as primeiras ${LIMITE_DE_LINHAS.toLocaleString("pt-BR")} de ${total.toLocaleString("pt-BR")} linhas: restrinja por estado ou período.`] : [])],
    geradoEm: new Date().toISOString(),
  });
});
