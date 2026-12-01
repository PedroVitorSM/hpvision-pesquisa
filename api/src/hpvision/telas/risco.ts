/**
 * Tela de Risco — `GET /risco`: distribuição pela régua da meta e ranking.
 *
 * A régua é a de `config.ts` (distância até a meta de 90% do PNI), não saída de
 * modelo. Município acima de 100% ou sem dado NÃO é classificado: é contado à
 * parte em `unclassified`, e as faixas + os sem classificação fecham o total.
 * Distribuí-los inventaria classificação; omiti-los faria a soma não fechar.
 */
import { Router } from "express";

import { type NivelDeRisco } from "../../config.ts";
import {
  fonteDaCobertura,
  procedencia,
  ressalvaDeSexo,
  ressalvasDaCobertura,
  RESSALVA_SEGUNDA_DOSE,
} from "../procedencia.ts";
import { lerRecorte } from "../recorte.ts";
import { doseForaDaSerie, fimDaCobertura, ordenarPor, resumosDoTerritorio, semInternos } from "../resumos.ts";

export const telaRisco = Router();

const NIVEIS: NivelDeRisco[] = ["baixo", "moderado", "elevado", "critico"];

telaRisco.get("/risco", (req, res) => {
  const recorte = lerRecorte(req.query);
  const { janela, resumos } = resumosDoTerritorio(recorte);

  const distribution = NIVEIS.map((level) => ({
    level,
    municipalities: resumos.filter((r) => r.risk === level).length,
  }));
  const classificados = distribution.reduce((t, f) => t + f.municipalities, 0);

  /*
   * O ranking devolve TODOS os que têm cobertura — a tela pagina. O corte em
   * 20 era a API decidindo o que a tela mostra, e quem filtrava por um
   * município fora do top 20 recebia lista vazia.
   */
  const ranking = ordenarPor(
    resumos.filter((r) => r.__cobertura !== null),
    (r) => r.__cobertura,
    "asc",
  ).map(semInternos);

  res.json({
    // Território sem município nenhum não tem distribuição — `null`, não quatro zeros.
    distribution: resumos.length > 0 ? distribution : null,
    unclassified: resumos.length - classificados,
    total: resumos.length,
    ranking,
    ...procedencia(
      janela,
      [
        ...ressalvasDaCobertura(janela, recorte, fimDaCobertura(recorte)),
        ressalvaDeSexo(recorte, janela.referencia),
        doseForaDaSerie(recorte) && RESSALVA_SEGUNDA_DOSE,
        "Risco é a distância até a meta de 90%: baixo ≥ 90, moderado 75–90, elevado 60–75, crítico < 60. " +
          "Cobertura acima de 100% não é classificada, porque ali o numerador não descreve a população do município",
      ],
      fonteDaCobertura(janela),
    ),
  });
});
