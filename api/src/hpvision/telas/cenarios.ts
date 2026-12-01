/**
 * Tela de Cenários — `GET /cenarios`: três curvas de PREMISSA, não previsão.
 *
 * As três partem do mesmo ponto observado — a cobertura de 9 a 14 anos do
 * último ano completo do microdado — e o que muda daí em diante é o ritmo que
 * cada premissa declara. Previsão, com modelo, versão e intervalo, vive em
 * `/predicoes`; confundir as duas faria uma conta de lápis passar por ciência.
 */
import { Router } from "express";

import { META } from "../../config.ts";
import { umaCasa } from "../adaptadores.ts";
import { lacunaDoTerritorio } from "../consultas.ts";
import { procedencia } from "../procedencia.ts";
import { janelaDaSerie, lerRecorte } from "../recorte.ts";
import { territorioDo } from "../resumos.ts";

export const telaCenarios = Router();

/** Ganho anual, em pontos percentuais, de cada premissa. Declarado, não medido. */
const PREMISSAS = [
  {
    id: "base",
    label: "Base",
    ganho: 0.5,
    description: "O ritmo de rotina continua: +0,5 ponto por ano, sem ação adicional.",
  },
  {
    id: "moderado",
    label: "Moderado",
    ganho: 2,
    description: "Busca ativa e vacinação escolar em parte dos municípios: +2 pontos por ano.",
  },
  {
    id: "intensivo",
    label: "Intensivo",
    ganho: 4,
    description: "Campanha de resgate e escola em todo o território: +4 pontos por ano.",
  },
] as const;

const ANOS_A_FRENTE = 5;

telaCenarios.get("/cenarios", (req, res) => {
  const recorte = lerRecorte(req.query);

  // O ponto de partida é o último ano COMPLETO: o parcial puxaria a base para
  // baixo com meses que ainda não foram publicados.
  const ultimoCompleto = META.anoParcial - 1;
  const janela = janelaDaSerie(recorte, META.anoMinimoMicrodado, ultimoCompleto);
  const baseline = janela.referencia;

  const l = lacunaDoTerritorio(baseline, "9_14", recorte.sexos, territorioDo(recorte));
  const cobertura = l.vacinados !== null && l.pop ? (100 * l.vacinados) / l.pop : null;

  // Teto em 100: acima disso a curva deixaria de ser cobertura possível.
  const projetar = (ganho: number, anos: number) =>
    cobertura === null ? 0 : umaCasa(Math.min(100, cobertura + ganho * anos))!;

  const series =
    cobertura === null
      ? []
      : Array.from({ length: ANOS_A_FRENTE + 1 }, (_, i) => ({
          year: baseline + i,
          base: projetar(PREMISSAS[0].ganho, i),
          moderado: projetar(PREMISSAS[1].ganho, i),
          intensivo: projetar(PREMISSAS[2].ganho, i),
        }));

  res.json({
    updatedAt: new Date().toISOString(),
    baselineYear: baseline,
    baselineCoverage: umaCasa(cobertura),
    referenceCoverage: META.metaPercentual,
    series,
    assumptions: PREMISSAS.map(({ id, label, description }) => ({ id, label, description })),
    ...procedencia(janela, [
      `Os cenários NÃO são previsão: são três premissas de ritmo aplicadas à cobertura observada de ${baseline} (9 a 14 anos, microdado da RNDS)`,
      cobertura === null && "Sem cobertura observada para este recorte, não há ponto de partida para os cenários",
    ]),
  });
});
