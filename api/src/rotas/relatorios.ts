/**
 * Relatórios que produzem ARQUIVO, e não aviso.
 *
 *   GET /relatorios                 o catálogo (`ReportDefinition[]`)
 *   GET /relatorios/:id/arquivo     o CSV, com `?ano=` (e `?uf=` opcional)
 *
 * Três regras, todas cobradas em teste:
 *   - o catálogo só cita o formato que a API entrega (CSV) — prometer PDF e
 *     XLSX que não baixam é a promessa vazia que esta rota substituiu;
 *   - a procedência vai DENTRO do arquivo: uma planilha é aberta seis meses
 *     depois, anexada a um ofício, sem ninguém por perto para explicar;
 *   - célula sem medida sai VAZIA, nunca zero. Zero numa planilha diz "não
 *     falta ninguém", e alguém vai somar a coluna.
 */
import { Router } from "express";
import { z } from "zod";

import { META } from "../config.ts";
import { lacunaPorMunicipio, fonteDoNumerador } from "../dados.ts";
import { ErroApi } from "../erros.ts";
import { URL_DA_FONTE } from "../fontes.ts";
import { SIGLAS_UF } from "../hpvision/adaptadores.ts";
import { coortesDoTerritorio, unidadesDoTerritorio } from "../hpvision/consultas.ts";
import { validar } from "../validacao.ts";

export const rotasRelatorios = Router();

type Celula = string | number | null | undefined;

type Relatorio = {
  id: string;
  name: string;
  description: string;
  anoMinimo: number;
  anoMaximo: number;
  metodo: string;
  fonte: (ano: number) => string;
  colunas: string[];
  linhas: (ano: number, uf: string | null) => Celula[][];
};

const RELATORIOS: Relatorio[] = [
  {
    id: "lacuna-por-municipio",
    name: "Lacuna vacinal por município",
    description: "Quantas pessoas de 9 a 14 anos faltam vacinar em cada município, com a faixa de incerteza e a confiabilidade.",
    anoMinimo: META.anoMinimo,
    anoMaximo: META.anoMaximoLacuna,
    metodo: "população-alvo menos vacinados estimados, separando a dose aplicada em não residente (excesso_registro)",
    fonte: (ano) => `${fonteDoNumerador(ano) ?? "sem numerador"} — ${ano <= META.anoMaximo ? URL_DA_FONTE.tabnet : URL_DA_FONTE.microdado}`,
    colunas: [
      "cod_ibge", "municipio", "uf", "ano_referencia", "faixa", "pop_alvo", "vacinados_est",
      "faltam", "faltam_min", "faltam_max", "excesso_registro", "confiabilidade", "metodo_calculo",
    ],
    linhas: (ano, uf) =>
      lacunaPorMunicipio(ano, undefined, "9_14", null, uf).map((l) => [
        l.cod_ibge, l.nome, l.uf, l.ano_referencia, l.faixa, l.pop_alvo, l.vacinados_est,
        // INDETERMINADA: vazio, e é essa a razão de a coluna existir assim.
        l.confiabilidade === "INDETERMINADA" ? null : l.faltam_est,
        l.faltam_min, l.faltam_max, l.excesso_registro, l.confiabilidade, l.metodo_calculo,
      ]),
  },
  {
    id: "cobertura-por-coorte",
    name: "Cobertura por coorte de nascimento",
    description: "Cobertura de 1ª dose de cada coorte de 9 a 14 anos, por município e sexo, no ano de referência.",
    anoMinimo: META.anoMinimo,
    anoMaximo: META.anoMaximo,
    metodo: "soma das 1ªs doses da coorte até o ano de referência sobre a população dela; idade alocada pela proporção do estado",
    fonte: () => `TABNET — ${URL_DA_FONTE.tabnet}`,
    colunas: [
      "cod_ibge", "municipio", "uf", "ano_referencia", "sexo", "ano_nascimento", "idade",
      "doses_estimadas", "pop_alvo", "cobertura_pct", "acima_de_100", "metodo_calculo",
    ],
    linhas: (ano, uf) =>
      coortesDoTerritorio(ano, uf).map((c) => [
        c.cod_ibge, c.nome, c.uf, c.ano_referencia, c.sexo, c.ano_nascimento, c.idade_em_referencia,
        c.doses_estimadas, c.pop_alvo, c.cobertura_pct, c.acima_de_100, c.metodo_calculo,
      ]),
  },
  {
    id: "unidades-aplicadoras",
    name: "Unidades que aplicaram HPV",
    description: "Cada estabelecimento (CNES) que aplicou HPV no ano, com doses e pessoas — do microdado, de 2023 em diante.",
    anoMinimo: META.anoMinimoMicrodado,
    anoMaximo: META.anoMaximoLacuna,
    metodo: "contagem de doses e de pessoas distintas por estabelecimento aplicador no ano",
    fonte: () => `RNDS_MICRODADO — ${URL_DA_FONTE.microdado}`,
    colunas: ["cnes", "estabelecimento", "cod_ibge", "municipio", "uf", "tipo_cnes", "natureza", "doses", "pessoas"],
    linhas: (ano, uf) =>
      unidadesDoTerritorio(ano, ano, { uf, municipio: null }).map((u) => [
        u.cnes, u.nome, u.cod_ibge, u.municipio, u.uf, u.tipo, u.natureza, u.doses_no_ano, u.pessoas_no_ano,
      ]),
  },
];

rotasRelatorios.get("/relatorios", (_req, res) => {
  res.json(
    RELATORIOS.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      // Não há histórico de geração: inventar uma data seria decoração.
      lastGeneratedAt: null,
      formats: ["csv"],
      anoMaximo: r.anoMaximo,
    })),
  );
});

const esquemaDoArquivo = z.object({
  ano: z.coerce.number().int().optional(),
  uf: z.enum(SIGLAS_UF as [string, ...string[]]).optional(),
});

/** Uma célula CSV com `;`: aspas quando precisa, vazio quando não há medida. */
export function celula(v: Celula): string {
  if (v === null || v === undefined) return "";
  let texto = typeof v === "number" ? String(v) : v;
  // Injeção de fórmula: texto (não número) que começa com = + - @ tab ou CR vira fórmula no Excel. O apóstrofo neutraliza.
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`;
  return /[;"\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

rotasRelatorios.get("/relatorios/:id/arquivo", (req, res) => {
  const relatorio = RELATORIOS.find((r) => r.id === req.params.id);
  if (!relatorio) throw new ErroApi(404, "RELATORIO_NAO_ENCONTRADO", `Relatório '${req.params.id}' não existe`);

  const q = validar(esquemaDoArquivo, req.query);
  const pedido = q.ano ?? relatorio.anoMaximo;
  /*
   * Ano fora do que o relatório cobre NÃO devolve planilha vazia — arquivo
   * vazio parece resposta. Cai no limite mais próximo, e o cabeçalho diz qual.
   */
  const ano = Math.min(Math.max(pedido, relatorio.anoMinimo), relatorio.anoMaximo);
  const uf = q.uf ?? null;

  const cabecalho = [
    `# HPVISION — ${relatorio.name}`,
    `# Recorte: ano de referencia ${ano}${ano !== pedido ? ` (pedido ${pedido}; esta serie vai de ${relatorio.anoMinimo} a ${relatorio.anoMaximo})` : ""}; territorio ${uf ?? "Brasil"}`,
    `# Metodo: ${relatorio.metodo}`,
    `# Fonte: ${relatorio.fonte(ano)}`,
    "# Celula vazia = medida inexistente para o recorte; NUNCA zero.",
    `# Gerado em: ${new Date().toISOString()}`,
  ];
  const corpo = relatorio.linhas(ano, uf).map((l) => l.map(celula).join(";"));
  const texto = [...cabecalho, relatorio.colunas.join(";"), ...corpo].join("\n") + "\n";

  const nome = `hpvision-${relatorio.id}-${ano}${uf ? `-${uf.toLowerCase()}` : ""}.csv`;
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${nome}"`);
  // BOM na frente: sem ele o Excel do Windows abre em ANSI e "São" vira "SÃ£o".
  res.send(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(texto, "utf8")]));
});
