/**
 * Tela de Coortes — `GET /coortes` (`CohortOverview`).
 *
 * As seis coortes de nascimento que estão na faixa de 9 a 14 anos no ano de
 * referência, cada uma com a cobertura de 1ª dose acumulada até ali. É o
 * produto da Fase 2 exposto: a cobertura por COORTE, e não doses ÷ população
 * do ano (essa conta dá 21% onde o oficial dá 82%).
 */
import { Router } from "express";

import { META } from "../../config.ts";
import { EXTRAIDO_EM } from "../../fontes.ts";
import { umaCasa } from "../adaptadores.ts";
import { coberturaPorIdade, coortesDoMicrodado } from "../consultas.ts";
import {
  RESSALVA_SEGUNDA_DOSE,
  dataDaBase,
  procedencia,
  ressalvaDeAnoParcial,
  ressalvaDeLimite,
  ressalvaDeSexo,
} from "../procedencia.ts";
import { janelaDaSerie, lerRecorte } from "../recorte.ts";
import { doseForaDaSerie, janelaDoTabnet, percentual, territorioDo } from "../resumos.ts";

export const telaCoortes = Router();

telaCoortes.get("/coortes", (req, res) => {
  const recorte = lerRecorte(req.query);

  /* De 2023 em diante: coortes CONTADAS por pessoa, com 1ª dose, 2ª dose e esquema completo. */
  const anoDeReferencia = janelaDaSerie(recorte, META.anoMinimo, META.anoMaximoLacuna).referencia;
  if (anoDeReferencia >= META.anoMinimoMicrodado && !doseForaDaSerie(recorte)) {
    const linhas = coortesDoMicrodado(anoDeReferencia, recorte.sexos, territorioDo(recorte));
    if (linhas && linhas.length > 0) {
      const janelaMicro = janelaDaSerie(recorte, META.anoMinimoMicrodado, META.anoMaximoLacuna);
      const pct = (parte: number, todo: number) => (todo > 0 ? umaCasa((100 * parte) / todo) : null);
      res.json({
        updatedAt: new Date().toISOString(),
        referenceCoverage: META.metaPercentual,
        cohorts: linhas.map((c) => ({
          birthYear: c.coorte,
          ageLabel: `${c.idade} anos`,
          targetPopulation: Math.round(c.pop),
          /* Pessoas com dose registrada desde 2023 sobre a população da coorte: é um piso. */
          firstDose: pct(c.iniciaram, c.pop),
          secondDose: pct(c.com_segunda, c.pop),
          completeSchedule: pct(c.completaram, c.pop),
          onlyFirstDose: pct(c.so_primeira, c.pop),
          startedCount: c.iniciaram,
          status: c.idade >= META.idadeMaxima ? ("encerrada" as const) : ("em-vacinacao" as const),
          imputacaoInstavel: false,
        })),
        ...procedencia(janelaMicro, [
          ressalvaDeSexo(recorte, janelaMicro.referencia),
          "Coortes contadas por pessoa no microdado da RNDS, acumuladas de janeiro de 2023 até o ano de referência, sobre a população estimada de cada coorte (Censo 2022 envelhecido). A coorte tem ±1 ano de ambiguidade (o microdado traz a idade na dose, não a data de nascimento).",
          "Quem se vacinou antes de 2023 não tem identificador de pessoa na base, então a cobertura de coortes mais velhas é um piso, não o valor total. Em 2024 o calendário passou a dose única: quem tem dose única está com o esquema completo.",
          ressalvaDeAnoParcial(janelaMicro.referencia),
        ]),
      });
      return;
    }
  }

  // Coorte é idade simples, que só o TabNet tem: esta tela para em 2022 (decisões/010).
  const janela = janelaDoTabnet(recorte);
  const semDado = doseForaDaSerie(recorte);

  const cohorts = coberturaPorIdade(janela.referencia, recorte.sexos, territorioDo(recorte))
    .sort((a, b) => a.ano_nascimento - b.ano_nascimento)
    .map((c) => {
      const pct = semDado ? null : percentual(c);
      return {
        birthYear: c.ano_nascimento,
        ageLabel: `${c.idade} anos`,
        targetPopulation: Math.round(c.pop ?? 0),
        firstDose: umaCasa(pct),
        // A 2ª dose nunca foi extraída do TabNet — em nenhuma coorte.
        secondDose: null,
        // Aos 14 a coorte vive o último ano da janela: dali em diante não entra
        // mais dose nela. Antes disso ela ainda está sendo vacinada.
        status: c.idade >= META.idadeMaxima ? ("encerrada" as const) : ("em-vacinacao" as const),
        // Acima de 100% POR COORTE é quase sempre artefato da repartição da dose
        // pela proporção do estado — a tela mostra "acima de 100%" e a causa.
        imputacaoInstavel: pct !== null && pct > 100,
      };
    });

  res.json({
    updatedAt: dataDaBase(EXTRAIDO_EM.tabnet),
    referenceCoverage: META.metaPercentual,
    cohorts,
    ...procedencia(janela, [
      ressalvaDeLimite(janela, recorte, META.anoMaximo),
      ressalvaDeSexo(recorte, janela.referencia),
      RESSALVA_SEGUNDA_DOSE,
    ]),
  });
});
