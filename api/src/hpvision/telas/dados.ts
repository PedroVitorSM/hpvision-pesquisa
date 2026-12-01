/**
 * Tela de Dados — de onde vem cada número e o quanto ele aguenta.
 *
 *   GET /dados/fontes        `DataSource[]` — as cinco fontes, com limitações
 *   GET /dados/qualidade     `DataQuality`  — o que é contável, contado
 *   GET /dados/procedencia   `ProcedenciaDaBase` — a cadeia de custódia gravada no banco
 *   GET /dados/margem-erro   `MargemDeErro` — `null` com o motivo até o Gate 2
 */
import { Router } from "express";

import { META } from "../../config.ts";
import { EXTRAIDO_EM, FONTES, METODOLOGIA } from "../../fontes.ts";
import {
  contagensDeQualidade,
  procedenciaDaBase,
  qualidadePorAno,
  registrosPorTabela,
} from "../consultas.ts";

export const telaDados = Router();

telaDados.get("/dados/fontes", (_req, res) => {
  const registros = registrosPorTabela();
  // Quantas linhas cada fonte sustenta na base. O painel do Ministério não
  // alimenta tabela nenhuma — ele é conferência, não fonte — e vai `null`.
  const registrosDa: Record<string, number | null> = {
    TABNET: registros.doses_municipio_ano ?? null,
    IBGE_SIDRA: registros.populacao ?? null,
    RNDS_MICRODADO: registros.doses_por_mes ?? null,
    IBGE_MALHAS: registros.municipio ?? null,
    PAINEL_MS: null,
  };

  res.json(
    FONTES.map((f) => ({
      id: f.nome.toLowerCase(),
      name: f.nome,
      status: "atualizado",
      updatedAt: f.extraido_em,
      records: registrosDa[f.nome] ?? null,
      // As limitações vão NO TEXTO, inteiras: resumidas, deixariam de ser
      // conferíveis contra os relatórios de validação.
      description: `${f.descricao} Período: ${f.periodo_coberto}. Limitações conhecidas: ${f.limitacoes.join(" ")}`,
    })),
  );
});

telaDados.get("/dados/qualidade", (_req, res) => {
  const c = contagensDeQualidade(META.primeiroAnoMasculino);
  const porAno = qualidadePorAno();

  res.json({
    total: c.total,
    valid: c.total - c.acimaDe100,
    missing: c.masculinoAusente,
    // Impossível pela chave primária de `cobertura` — e é por isso que é zero,
    // não por falta de conferência.
    duplicated: 0,
    inconsistent: c.acimaDe100,
    rejected: c.dosesRejeitadas,
    history: porAno.map((a) => ({
      period: String(a.ano),
      validRate: a.total > 0 ? Math.round((1000 * (a.total - a.acima)) / a.total) / 10 : 0,
    })),
    issues: [
      {
        source: "TABNET",
        field: "inconsistent",
        kind: "Cobertura acima de 100% — dose em não residente ou denominador subestimado; não truncada",
        records: c.acimaDe100,
      },
      {
        source: "TABNET",
        field: "missing",
        kind: `Série masculina anterior a ${META.primeiroAnoMasculino} — o calendário ainda não incluía os meninos`,
        records: c.masculinoAusente,
      },
      {
        source: "TABNET",
        field: "rejected",
        kind: `Doses masculinas de ${META.anoMinimo} a ${META.primeiroAnoMasculino - 1} descartadas: o código 94 registrava outro público`,
        records: c.dosesRejeitadas,
      },
    ],
    updatedAt: procedenciaDaBase()?.gerado_em ?? EXTRAIDO_EM.tabnet,
  });
});

telaDados.get("/dados/procedencia", (_req, res) => {
  const p = procedenciaDaBase();
  if (!p) {
    // Instalação que não declara origem: `null` — diferente de origem desconhecida.
    res.json(null);
    return;
  }
  res.json({
    generatedAt: p.gerado_em,
    origin: p.origem_do_insumo,
    // DERIVADA do rótulo, nunca comparada na tela: se o ETL passar a escrever
    // outro rótulo, a bandeira acompanha em vez de mentir em silêncio.
    isPrimaryDownload: p.origem_do_insumo.startsWith("DOWNLOAD_"),
    finalYear: p.ano_final,
    note: p.observacao,
  });
});

telaDados.get("/dados/margem-erro", (_req, res) => {
  res.json({
    municipal_pp: METODOLOGIA.margem_erro_municipal_pp,
    motivo: METODOLOGIA.margem_erro_municipal_motivo,
  });
});
