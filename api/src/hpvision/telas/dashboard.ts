/**
 * Dashboard — `GET /dashboard` (`DashboardSummary`).
 *
 * Junta as duas séries sem misturá-las:
 *   - a COBERTURA e o que dela deriva (risco, ranking, curva): TabNet até 2022,
 *     microdado da RNDS depois (decisões/010), até o último ano do território;
 *   - as medidas de ATIVIDADE (doses por mês, esquema, unidades) são do
 *     microdado e valem para o ano pedido, de 2023 em diante.
 * Cada bloco usa o ano que a SUA fonte tem, e a procedência diz os dois.
 */
import { Router } from "express";
import { cacheResposta } from '../cacheResposta.ts';

import { META, type NivelDeRisco } from "../../config.ts";
import { EXTRAIDO_EM } from "../../fontes.ts";
import { umaCasa } from "../adaptadores.ts";
import {
  dosesDoAnoTabnet,
  dosesPorMes,
  esquemaDoTerritorio,
  serieDeCobertura,
  unidadesDoTerritorio,
} from "../consultas.ts";
import {
  RESSALVA_SEGUNDA_DOSE,
  dataDaBase,
  fonteDaCobertura,
  procedencia,
  ressalvaDeAnoParcial,
  ressalvaDeSexo,
  ressalvasDaCobertura,
} from "../procedencia.ts";
import { janelaDaSerie, lerRecorte } from "../recorte.ts";
import {
  doseForaDaSerie,
  fimDaCobertura,
  ordenarPor,
  percentual,
  resumosDoTerritorio,
  semInternos,
  territorioDo,
} from "../resumos.ts";

export const telaDashboard = Router();

const NIVEIS: NivelDeRisco[] = ["baixo", "moderado", "elevado", "critico"];

telaDashboard.get("/dashboard", cacheResposta(), (req, res) => {
  const recorte = lerRecorte(req.query);
  const territorio = territorioDo(recorte);
  const semDado = doseForaDaSerie(recorte);

  /* ------------------------------------------------ cobertura (TabNet) */
  const { janela, resumos } = resumosDoTerritorio(recorte);
  const serie = serieDeCobertura(janela.inicio, janela.fim, recorte.sexos, territorio);
  const porAno = new Map(serie.map((p) => [p.ano, p]));
  const cobertura = semDado ? null : percentual(porAno.get(janela.referencia));
  const anterior = semDado ? null : percentual(porAno.get(janela.referencia - 1));

  const comCobertura = resumos.filter((r) => r.__cobertura !== null);

  /* ------------------------------------------ atividade (microdado) */
  const ano = janelaDaSerie(recorte, META.anoMinimo, META.anoMaximoLacuna).referencia;
  const temMicrodado = ano >= META.anoMinimoMicrodado;

  // "Todas as faixas" conta TODA dose aplicada, inclusive 15–19 e 20–45.
  const faixaDasDoses = recorte.faixa === "todas" ? null : recorte.faixaBanco;
  const meses = temMicrodado ? dosesPorMes(ano, faixaDasDoses, recorte.sexos, territorio) : [];
  const esquema = temMicrodado ? esquemaDoTerritorio(ano, recorte.sexos, territorio) : null;
  const dosesNoAno = temMicrodado
    ? meses.length
      ? meses.reduce((t, m) => t + m.doses, 0)
      : null
    : dosesDoAnoTabnet(ano, recorte.sexos, territorio);

  res.json({
    coverage: umaCasa(cobertura),
    coverageDelta: cobertura !== null && anterior !== null ? umaCasa(cobertura - anterior) : null,
    target: META.metaPercentual,
    analysedMunicipalities: comCobertura.length,
    belowReference: comCobertura.filter((r) => r.__cobertura! < META.metaPercentual).length,
    highRisk: resumos.filter((r) => r.risk === "elevado" || r.risk === "critico").length,
    // Sem modelo treinado não há previsão — `null`, nunca a última observação repetida.
    predictedCoverage: null,
    predictedCoverageDelta: null,
    coverageSeries: serie.map((p) => ({
      year: p.ano,
      value: semDado ? null : umaCasa(percentual(p)),
      predicted: false,
    })),
    // Por mês só com UM ano pedido: com vários, a série anual é a leitura certa.
    monthlyDoses:
      temMicrodado && recorte.umAno && meses.length
        ? meses.map((m) => ({ month: m.mes, doses: m.doses, people: m.pessoas }))
        : null,
    completeSchedule:
      esquema && esquema.iniciaram > 0 ? umaCasa((100 * esquema.completaram) / esquema.iniciaram) : null,
    peopleStarted: esquema?.iniciaram ?? null,
    peopleCompleted: esquema?.completaram ?? null,
    dosesInYear: dosesNoAno,
    activeUnits: temMicrodado
      ? unidadesDoTerritorio(ano, ano, territorio).filter((u) => u.doses_no_ano > 0).length
      : null,
    riskDistribution: resumos.length
      ? NIVEIS.map((level) => ({ level, municipalities: resumos.filter((r) => r.risk === level).length }))
      : null,
    attentionRanking: ordenarPor(
      resumos.filter((r) => r.risk !== null),
      (r) => r.__cobertura,
      "asc",
    )
      .slice(0, 10)
      .map(semInternos),
    updatedAt: dataDaBase(EXTRAIDO_EM.tabnet),
    ...procedencia(
      janela,
      [
        ...ressalvasDaCobertura(janela, recorte, fimDaCobertura(recorte)),
        ressalvaDeSexo(recorte, janela.referencia),
        semDado && RESSALVA_SEGUNDA_DOSE,
        temMicrodado &&
          `Doses, esquema vacinal e unidades são de ${ano}, contados no microdado da RNDS` +
            (ano !== janela.referencia ? `; a cobertura vai até ${janela.referencia}` : ""),
        temMicrodado && ano !== janela.referencia && ressalvaDeAnoParcial(ano),
      ],
      fonteDaCobertura(janela),
    ),
  });
});
