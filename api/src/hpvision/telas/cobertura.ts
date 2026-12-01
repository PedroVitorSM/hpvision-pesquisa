/**
 * Tela de Cobertura — `GET /cobertura` (`CoverageOverview`).
 *
 * A série é a da 1ª dose (9 a 14 anos): TabNet de 2014 a 2022, microdado da
 * RNDS de 2023 em diante (decisões/010). Tudo que o filtro pedir além do que
 * o território tem é recortado, e a procedência diz onde e por quê.
 */
import { Router } from "express";

import { META } from "../../config.ts";
import { rotuloDoSexo, umaCasa } from "../adaptadores.ts";
import {
  coberturaPorFaixa,
  coberturaPorIdade,
  coberturaPorRegiao,
  coberturaPorSexo,
  esquemaPorMunicipio,
  lacunaPorMunicipioGuardada,
  serieDeCobertura,
  type Soma,
} from "../consultas.ts";
import {
  RESSALVA_SEGUNDA_DOSE,
  fonteDaCobertura,
  procedencia,
  ressalvaDeSexo,
  ressalvasDaCobertura,
} from "../procedencia.ts";
import { lerRecorte, type Recorte } from "../recorte.ts";
import { doseForaDaSerie, fimDaCobertura, janelaDeCobertura, percentual, territorioDo } from "../resumos.ts";

export const telaCobertura = Router();

const fatia = (rotulo: string, s: Soma | undefined, semDado: boolean) => ({
  label: rotulo,
  coverage: semDado ? null : umaCasa(percentual(s)),
  target: META.metaPercentual,
  population: s?.pop != null ? Math.round(s.pop) : null,
});

const ROTULO_DA_FAIXA: Record<string, string> = { "9_14": "9 a 14 anos", "15_19": "15 a 19 anos" };

/**
 * O que a tela precisa dizer EM VOZ ALTA quando o recorte pedido não existe.
 *
 * A mesma informação já vai nas ressalvas de `source`, mas ali ela mora dentro
 * do botão "Fonte" — e a tela cheia de "—" parecia defeito (decisões/011).
 * `null` quando o recorte existe: o cartão só aparece quando há o que avisar.
 */
function avisoDoRecorte(recorte: Recorte, doMicrodado: boolean): string | null {
  if (doseForaDaSerie(recorte)) {
    return (
      "A cobertura desta base é a da 1ª dose — a 2ª dose e o esquema completo não entram nesta conta, " +
      "por isso os números aparecem vazios. O esquema completo (de 2023 em diante) está na tela Doses e Esquema."
    );
  }
  if (recorte.faixa === "15-19") {
    return doMicrodado
      ? "A cobertura mostrada é a de 9 a 14 anos, a população-alvo do calendário. A faixa de 15 a 19 anos está na aba Por idade."
      : "A faixa de 15 a 19 anos só tem dado de 2023 em diante. A cobertura mostrada é a de 9 a 14 anos.";
  }
  if (recorte.faixa === "20-45") {
    return "A faixa de 20 a 45 anos não tem população-alvo nesta base. A cobertura mostrada é a de 9 a 14 anos.";
  }
  return null;
}

telaCobertura.get("/cobertura", (req, res) => {
  const recorte = lerRecorte(req.query);
  const janela = janelaDeCobertura(recorte);
  const territorio = territorioDo(recorte);
  const semDado = doseForaDaSerie(recorte);
  const doMicrodado = janela.referencia > META.anoMaximo;

  const serie = serieDeCobertura(janela.inicio, janela.fim, recorte.sexos, territorio);
  const porAno = new Map(serie.map((p) => [p.ano, p]));
  const atual = porAno.get(janela.referencia);
  const anterior = porAno.get(janela.referencia - 1);

  const cobertura = semDado ? null : percentual(atual);
  const coberturaAnterior = semDado ? null : percentual(anterior);

  /*
   * 2ª dose: só existe a partir de 2023, no microdado por pessoa (acumulado desde 2023).
   * Mesmo cuidado de `doses.ts`: numerador e denominador do MESMO conjunto de municípios.
   * Antes de 2023 (TabNet) a 2ª dose não foi extraída: fica `null`, nunca estimada.
   */
  let segundaDose: number | null = null;
  if (doMicrodado && !semDado) {
    const sexoUnico = recorte.sexos.length === 1 ? recorte.sexos[0] : undefined;
    const popPorMunicipio = new Map(
      lacunaPorMunicipioGuardada(janela.referencia, sexoUnico, "9_14", recorte.municipio, recorte.uf)
        .filter((l) => l.pop_alvo !== null && l.pop_alvo > 0)
        .map((l) => [l.cod_ibge, l.pop_alvo as number]),
    );
    const casados = esquemaPorMunicipio(janela.referencia, recorte.sexos, territorio).filter((m) =>
      popPorMunicipio.has(m.cod_ibge),
    );
    const pop = casados.reduce((t, m) => t + popPorMunicipio.get(m.cod_ibge)!, 0);
    const com2 = casados.reduce((t, m) => t + (m.com_segunda ?? 0), 0);
    segundaDose = pop > 0 ? umaCasa((100 * com2) / pop) : null;
  }

  const porSexo = new Map(coberturaPorSexo(janela.referencia, territorio).map((s) => [s.sexo, s]));

  // Idade simples só existe no TabNet; de 2023 em diante o microdado vem por faixa.
  const porIdade = doMicrodado
    ? coberturaPorFaixa(janela.referencia, recorte.sexos, territorio).map((f) =>
        fatia(ROTULO_DA_FAIXA[f.faixa] ?? f.faixa, f, semDado),
      )
    : coberturaPorIdade(janela.referencia, recorte.sexos, territorio).map((i) =>
        fatia(`${i.idade} anos`, i, semDado),
      );

  res.json({
    aviso: avisoDoRecorte(recorte, doMicrodado),
    coverage: umaCasa(cobertura),
    target: META.metaPercentual,
    // Esta série É de 1ª dose: a primeira dose e a cobertura são o mesmo número.
    firstDose: semDado ? null : umaCasa(percentual(atual)),
    secondDose: segundaDose,
    targetPopulation: atual?.pop != null ? Math.round(atual.pop) : null,
    yearlyChange:
      cobertura !== null && coberturaAnterior !== null ? umaCasa(cobertura - coberturaAnterior) : null,
    byAgeGroup: porIdade,
    bySex: (["F", "M"] as const).map((s) => fatia(rotuloDoSexo(s), porSexo.get(s), semDado)),
    byRegion: coberturaPorRegiao(janela.referencia, recorte.sexos, recorte.uf).map((r) =>
      fatia(r.rotulo, r, semDado),
    ),
    // Só o observado: esta rota não extrapola nenhum ano além da fonte.
    history: serie.map((p) => ({
      year: p.ano,
      value: semDado ? null : umaCasa(percentual(p)),
      predicted: false,
    })),
    ...procedencia(
      janela,
      [
        ...ressalvasDaCobertura(janela, recorte, fimDaCobertura(recorte)),
        ressalvaDeSexo(recorte, janela.referencia),
        doMicrodado &&
          "Por idade: o microdado vem agrupado por faixa, então a aba mostra 9 a 14 e 15 a 19 anos, e não cada idade",
        semDado && RESSALVA_SEGUNDA_DOSE,
        doMicrodado &&
          !semDado &&
          "A 2ª dose é contada por pessoa no microdado, acumulada desde 2023, sobre a população de 9 a 14 anos dos municípios com população medida; antes de 2023 a fonte não a traz",
      ],
      fonteDaCobertura(janela),
    ),
  });
});
