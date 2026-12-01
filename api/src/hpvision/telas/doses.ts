/**
 * Tela de Doses — `GET /doses` (`DoseOverview`) e `GET /doses-por-faixa`.
 *
 * Duas fontes, com uma fronteira em 2023:
 *   - até 2022, o TabNet: só 1ª dose, e a 2ª "não foi extraída";
 *   - de 2023 em diante, o microdado: 1ª, 2ª e dose única por PESSOA.
 *
 * `dropout` só é calculado em 2023, o único ano do microdado com calendário de
 * DUAS doses: lá, quem iniciou e não completou é abandono de fato. De 2024 em
 * diante o calendário virou DOSE ÚNICA (quem tem uma dose `Unica` está completo),
 * e chamar de abandono "só tomou a primeira" inventaria um problema no ano da
 * campanha; fica `null` e o número bruto vai em `apenasPrimeiraDose`. Até 2022
 * (TabNet, fora do ar) a 2ª dose não existe na base: `null`, nunca estimado.
 */
import { Router } from "express";

import { META } from "../../config.ts";
import { idDoMunicipio, umaCasa } from "../adaptadores.ts";
import {
  coberturaPorIdade,
  coberturaPorMunicipio,
  dosesPorFaixaDoTerritorio,
  esquemaPorFaixa,
  esquemaPorMunicipio,
  lacunaDoTerritorio,
  lacunaPorMunicipioGuardada,
  municipiosDoTerritorio,
  serieDeCobertura,
} from "../consultas.ts";
import {
  RESSALVA_SEGUNDA_DOSE,
  procedencia,
  ressalvaDeAnoParcial,
  ressalvaDeLimite,
  ressalvaDeSexo,
} from "../procedencia.ts";
import { janelaDaSerie, lerRecorte } from "../recorte.ts";
import { percentual, territorioDo } from "../resumos.ts";

export const telaDoses = Router();

const RESSALVA_DUAS_DOSES =
  "Em 2023 o calendário era de DUAS doses: o abandono é a parcela da população-alvo que iniciou o esquema e ainda não o completou. " +
  "Inclui quem está dentro do intervalo de seis meses entre as doses, então é um teto do abandono real";

const RESSALVA_DOSE_UNICA =
  "Desde 2024 o calendário é de DOSE UNICA: quem tem uma dose registrada como única está completo. " +
  "Por isso não há taxa de abandono — o número de quem tem só a 1ª dose vai em separado, sem esse rótulo";

const pctDe = (parte: number, todo: number | null) =>
  todo && todo > 0 ? umaCasa((100 * parte) / todo) : null;

telaDoses.get("/doses", (req, res) => {
  const recorte = lerRecorte(req.query);
  const janela = janelaDaSerie(recorte, META.anoMinimo, META.anoMaximoLacuna);
  const ano = janela.referencia;
  const territorio = territorioDo(recorte);
  const atualizadoEm = new Date().toISOString();

  /* ---------------- até 2022: TabNet, 1ª dose e mais nada ---------------- */
  if (ano < META.anoMinimoMicrodado) {
    const atual = serieDeCobertura(ano, ano, recorte.sexos, territorio)[0];
    const porMunicipio = coberturaPorMunicipio(ano, recorte.sexos, { uf: recorte.uf, municipio: null });
    const nomes = new Map(
      municipiosDoTerritorio({ uf: recorte.uf, municipio: null }).map((m) => [m.cod_ibge, `${m.nome} (${m.uf})`]),
    );
    res.json({
      updatedAt: atualizadoEm,
      firstDose: umaCasa(percentual(atual)),
      secondDose: null,
      completeSchedule: null,
      dropout: null,
      pessoasQueIniciaram: null,
      pessoasQueCompletaram: null,
      apenasPrimeiraDose: null,
      // Uma linha por idade (9 a 14): a 1ª dose existe, a 2ª nunca foi extraída.
      byAgeGroup: coberturaPorIdade(ano, recorte.sexos, territorio).map((i) => ({
        id: String(i.idade),
        label: `${i.idade} anos`,
        firstDose: umaCasa(percentual(i)),
        secondDose: null,
        dropout: null,
      })),
      worstMunicipalities: [...porMunicipio.entries()]
        .map(([cod, s]) => ({ cod, pct: percentual(s) }))
        .filter((x) => x.pct !== null && x.pct <= 100)
        .sort((a, b) => a.pct! - b.pct!)
        .slice(0, 10)
        .map((x) => ({
          id: idDoMunicipio(x.cod),
          label: nomes.get(x.cod) ?? idDoMunicipio(x.cod),
          firstDose: umaCasa(x.pct),
          secondDose: null,
          dropout: null,
        })),
      ...procedencia(janela, [ressalvaDeSexo(recorte, ano), RESSALVA_SEGUNDA_DOSE]),
    });
    return;
  }

  /* ---------------- 2023 em diante: o microdado por pessoa ---------------- */
  /*
   * Numerador e denominador do MESMO conjunto de municípios.
   *
   * `esquema_vacinal` é ACUMULADO desde 2023 e cobre os 27 estados em todo
   * ano; a população-alvo da lacuna só existe onde o numerador do ano foi
   * ingerido (em 2026, só SP). Somar os dois lados sem casar município dividia
   * 11,5 milhões do país pela população de São Paulo — mais de 300%.
   */
  const calendarioDeDuasDoses = ano === META.anoMinimoMicrodado;
  const sexoUnico = recorte.sexos.length === 1 ? recorte.sexos[0] : undefined;
  const popPorMunicipio = new Map(
    lacunaPorMunicipioGuardada(ano, sexoUnico, "9_14", recorte.municipio, recorte.uf)
      .filter((l) => l.pop_alvo !== null && l.pop_alvo > 0)
      .map((l) => [l.cod_ibge, l.pop_alvo as number]),
  );
  const casados = esquemaPorMunicipio(ano, recorte.sexos, territorio).filter((m) => popPorMunicipio.has(m.cod_ibge));

  const soma = (campo: "iniciaram" | "completaram" | "so_primeira" | "com_segunda") =>
    casados.reduce((t, m) => t + (m[campo] ?? 0), 0);
  const pop = casados.reduce((t, m) => t + popPorMunicipio.get(m.cod_ibge)!, 0);
  const temDado = casados.length > 0 && pop > 0;

  /* As faixas do calendário com denominador: 9–14 (rotina) e 15–19 (resgate). */
  const esquemaDasFaixas = esquemaPorFaixa(ano, recorte.sexos, territorio);
  const faixas = (["9_14", "15_19"] as const).map((faixa) => {
    const l = lacunaDoTerritorio(ano, faixa, recorte.sexos, territorio);
    const e = esquemaDasFaixas?.find((x) => x.faixa === faixa) ?? null;
    const pop = l.pop && l.pop > 0 ? l.pop : null;
    return {
      id: faixa,
      label: faixa === "9_14" ? "9 a 14 anos" : "15 a 19 anos",
      firstDose: l.vacinados !== null && l.pop ? umaCasa((100 * l.vacinados) / l.pop) : null,
      /* Esquema contado por pessoa no microdado (tabela `esquema_por_faixa`), na faixa da 1ª dose. */
      secondDose: e && pop ? pctDe(e.com_segunda, pop) : null,
      completeSchedule: e && pop ? pctDe(e.completaram, pop) : null,
      onlyFirstDose: e && pop ? pctDe(e.so_primeira, pop) : null,
      pessoasQueIniciaram: e ? e.iniciaram : null,
      pessoasQueCompletaram: e ? e.completaram : null,
      /* Abandono só no ano de duas doses (2023): iniciaram e não completaram, sobre a população da faixa. */
      dropout: calendarioDeDuasDoses && e && pop ? pctDe(e.iniciaram - e.completaram, pop) : null,
    };
  });

  /* Os municípios com MENOR fração de esquema completo entre quem iniciou. */
  const municipios = casados
    .filter((m) => m.iniciaram >= 50) // piso: município de cinco doses não é "pior" de nada
    .map((m) => ({ m, completo: m.completaram / m.iniciaram }))
    .sort((a, b) => a.completo - b.completo)
    .slice(0, 10)
    .map(({ m }) => {
      const popM = popPorMunicipio.get(m.cod_ibge) ?? null;
      return {
        id: idDoMunicipio(m.cod_ibge),
        label: `${m.nome} (${m.uf})`,
        firstDose: pctDe(m.iniciaram, popM),
        secondDose: pctDe(m.com_segunda, popM),
        completeSchedule: pctDe(m.completaram, popM),
        onlyFirstDose: pctDe(m.so_primeira, popM),
        dropout: calendarioDeDuasDoses ? pctDe(m.iniciaram - m.completaram, popM) : null,
      };
    });

  res.json({
    updatedAt: atualizadoEm,
    // Percentuais sobre a população-alvo de 9 a 14 anos (o tooltip da tela diz isso).
    firstDose: temDado ? pctDe(soma("iniciaram"), pop) : null,
    secondDose: temDado ? pctDe(soma("com_segunda"), pop) : null,
    completeSchedule: temDado ? pctDe(soma("completaram"), pop) : null,
    dropout: calendarioDeDuasDoses && temDado ? pctDe(soma("iniciaram") - soma("completaram"), pop) : null,
    pessoasQueIniciaram: temDado ? soma("iniciaram") : null,
    pessoasQueCompletaram: temDado ? soma("completaram") : null,
    apenasPrimeiraDose: temDado ? soma("so_primeira") : null,
    byAgeGroup: temDado ? faixas : [],
    worstMunicipalities: municipios,
    ...procedencia(janela, [
      ressalvaDeLimite(janela, recorte, META.anoMaximoLacuna),
      ressalvaDeAnoParcial(ano),
      `Pessoas contadas no microdado, acumuladas de ${META.anoMinimoMicrodado} até ${ano}, sobre a população de 9 a 14 anos` +
        (temDado ? ` dos ${casados.length.toLocaleString("pt-BR")} municípios com população medida no ano` : ""),
      calendarioDeDuasDoses ? RESSALVA_DUAS_DOSES : RESSALVA_DOSE_UNICA,
      !temDado && "O microdado não tem registro de esquema vacinal com população medida para este recorte",
    ]),
  });
});

/**
 * Doses por faixa e estratégia — CONTAGEM, nunca percentual.
 *
 * A faixa de 20 a 45 anos é de grupos especiais (HIV, transplante,
 * oncologia): o denominador seria o número de pessoas com essas condições, e
 * ele não existe publicado. Dividir pela população geral daria uma
 * "cobertura" perto de zero que não descreve nada.
 */
telaDoses.get("/doses-por-faixa", (req, res) => {
  const recorte = lerRecorte(req.query);
  const janela = janelaDaSerie(recorte, META.anoMinimoMicrodado, META.anoMaximoLacuna);
  const ano = janela.referencia;
  const linhas = dosesPorFaixaDoTerritorio(ano, recorte.faixaBanco, territorioDo(recorte)).filter(
    (l) => recorte.sexos.includes(l.sexo as "F" | "M") || recorte.sexo === "todos",
  );

  const porEstrategia = new Map<string, { doses: number; pessoas: number }>();
  for (const l of linhas) {
    const acc = porEstrategia.get(l.estrategia) ?? { doses: 0, pessoas: 0 };
    acc.doses += l.doses;
    acc.pessoas += l.pessoas;
    porEstrategia.set(l.estrategia, acc);
  }

  const semDenominador = recorte.faixaBanco === "20_45";
  let cobertura: number | null = null;
  if (!semDenominador) {
    const lacuna = lacunaDoTerritorio(ano, recorte.faixaBanco, recorte.sexos, territorioDo(recorte));
    cobertura = lacuna.vacinados !== null && lacuna.pop ? umaCasa((100 * lacuna.vacinados) / lacuna.pop) : null;
  }

  res.json({
    faixa: recorte.faixa,
    ano,
    doses: linhas.reduce((t, l) => t + l.doses, 0),
    pessoas: linhas.reduce((t, l) => t + l.pessoas, 0),
    // `null` EXPLÍCITO, e não ausente: a tela precisa saber que não há, e não
    // que esqueceram de mandar.
    cobertura,
    porEstrategia: [...porEstrategia].map(([estrategia, v]) => ({ estrategia, ...v })),
    ...procedencia(janela, [
      ressalvaDeLimite(janela, recorte, META.anoMaximoLacuna),
      ressalvaDeAnoParcial(ano),
      semDenominador &&
        "Grupos especiais (HIV, transplante, oncologia): a cobertura nao e calculavel porque nao existe estimativa publica do numero de pessoas com essas condicoes",
    ]),
  });
});
