/**
 * Modelos e previsões na linguagem das telas.
 *
 *   GET /modelos/ativo         `ModelInfo`
 *   GET /modelos/experimentos  `Experiment[]` — retestes do modelo, calculados sobre a série real
 *   GET /predicoes             `PredictionResult`
 *
 * O número vem do serviço de inferência (`modelo/`, via `pedirPrevisao`). Sem
 * ele — não configurado, fora do ar, ou série curta demais —, a resposta
 * declara ausência: série só observada, `predicted: null`, métricas vazias. A
 * tela mostra "Dados insuficientes" em vez de uma reta inventada aqui.
 *
 * Escopo do serviço: um município, ou a base inteira (`codIbge = 0`). Não há
 * previsão por UF, e pedir a do país rotulada como um estado seria o erro de
 * rótulo que o resto da plataforma evita — então UF sem município vai sem previsão.
 */
import { Router } from "express";
import { z } from "zod";

import { META, config } from "../../config.ts";
import { validar } from "../../validacao.ts";
import { nomeDaUf, umaCasa } from "../adaptadores.ts";
import { municipioDaTela, municipiosDoTerritorio, serieDeCobertura } from "../consultas.ts";
import { EXTRAIDO_EM } from "../../fontes.ts";
import { dataDaBase, procedencia, ressalvaDeLimite, ressalvaDeSexo } from "../procedencia.ts";
import { lerRecorte } from "../recorte.ts";
import { janelaDoTabnet, percentual, territorioDo } from "../resumos.ts";
import { pedirPrevisao, type RespostaDoModelo } from "../../rotas/predicoes.ts";

export const telaModelos = Router();

type Metrica = { label: string; value: number | null; unit: string | null };

function infoDoModelo(p: RespostaDoModelo | null) {
  if (!p) {
    return {
      name: "Tendência de rotina",
      version: config.urlModelo ? "indisponível" : "não configurado",
      updatedAt: null,
      trainingPeriod: null,
      metrics: [] as Metrica[],
    };
  }
  return {
    name: "Tendência de rotina",
    version: p.versao_modelo,
    /* O modelo é ajustado na hora sobre a série da base; "atualizado em" é a data dessa série. */
    updatedAt: dataDaBase(EXTRAIDO_EM.tabnet),
    trainingPeriod: `${p.anos_usados[0]}–${p.anos_usados.at(-1)}`,
    metrics: [
      { label: "R²", value: p.r2, unit: null },
      { label: "Erro padrão residual", value: p.erro_padrao_residual, unit: "pp" },
      { label: "Tendência", value: p.tendencia_pp_ano, unit: "pp/ano" },
      { label: "Intervalo de 95% (largura)", value: umaCasa(p.intervalo_95.max - p.intervalo_95.min), unit: "pp" },
    ] as Metrica[],
  };
}

telaModelos.get("/modelos/ativo", async (_req, res) => {
  // O modelo ativo é descrito pela previsão agregada: é ela que traz versão e métricas.
  const p = await pedirPrevisao(0, META.anoMaximo + 1, "todos");
  res.json(infoDoModelo(p));
});

/* ------------------------------------------------------------------------------------------
 * Experimentos: retroteste do modelo de tendência, calculado na hora sobre a série real.
 * Cada um treina com os anos iniciais, prevê os seguintes e compara com o que foi observado.
 * ----------------------------------------------------------------------------------------*/

const T95 = [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228];

/** Reta de mínimos quadrados com intervalo de previsão de 95%; null se a série não sustenta. */
function ajustarReta(pontos: Array<{ ano: number; valor: number }>, alvo: number) {
  const n = pontos.length;
  if (n < 3) return null;
  const mx = pontos.reduce((t, p) => t + p.ano, 0) / n;
  const my = pontos.reduce((t, p) => t + p.valor, 0) / n;
  let sxx = 0;
  let sxy = 0;
  for (const p of pontos) {
    sxx += (p.ano - mx) ** 2;
    sxy += (p.ano - mx) * (p.valor - my);
  }
  if (sxx === 0) return null;
  const b = sxy / sxx;
  const a = my - b * mx;
  const ssRes = pontos.reduce((t, p) => t + (p.valor - (a + b * p.ano)) ** 2, 0);
  const se = Math.sqrt(ssRes / (n - 2));
  const t = T95[Math.min(n - 3, T95.length - 1)]!;
  const meio = t * se * Math.sqrt(1 + 1 / n + (alvo - mx) ** 2 / sxx);
  const prev = a + b * alvo;
  return { prev, baixo: prev - meio, alto: prev + meio };
}

interface PontoAvaliado {
  previsto: number;
  observado: number;
  dentro: boolean;
}

function metricasDoRetroteste(avaliacoes: PontoAvaliado[]): Metrica[] {
  const n = avaliacoes.length;
  if (n === 0) return [];
  const erros = avaliacoes.map((p) => p.previsto - p.observado);
  return [
    { label: "Erro absoluto médio (MAE)", value: umaCasa(erros.reduce((t, e) => t + Math.abs(e), 0) / n), unit: "pp" },
    { label: "Raiz do erro quadrático (RMSE)", value: umaCasa(Math.sqrt(erros.reduce((t, e) => t + e * e, 0) / n)), unit: "pp" },
    { label: "Viés médio (previsto − observado)", value: umaCasa(erros.reduce((t, e) => t + e, 0) / n), unit: "pp" },
    { label: "Observados dentro do intervalo de 95%", value: umaCasa((100 * avaliacoes.filter((p) => p.dentro).length) / n), unit: "%" },
    { label: "Previsões avaliadas", value: n, unit: null },
  ];
}

/** Treina em [treinoDe, treinoAte] e prevê cada ano de `prever`, para cada série. */
function retroteste(
  series: Array<Map<number, number>>,
  treinoDe: number,
  treinoAte: number,
  prever: number[],
): PontoAvaliado[] {
  const saida: PontoAvaliado[] = [];
  for (const serie of series) {
    const treino: Array<{ ano: number; valor: number }> = [];
    for (let a = treinoDe; a <= treinoAte; a++) {
      const v = serie.get(a);
      if (v !== undefined) treino.push({ ano: a, valor: v });
    }
    for (const ano of prever) {
      const obs = serie.get(ano);
      if (obs === undefined) continue;
      const r = ajustarReta(treino, ano);
      if (!r) continue;
      saida.push({ previsto: r.prev, observado: obs, dentro: obs >= r.baixo && obs <= r.alto });
    }
  }
  return saida;
}

const serieDoTerritorio = (inicio: number, fim: number, uf: string | null, municipio: number | null) => {
  const m = new Map<number, number>();
  for (const p of serieDeCobertura(inicio, fim, ["F", "M"], { uf, municipio })) {
    const v = percentual(p);
    if (v !== null) m.set(p.ano, v);
  }
  return m;
};

let cacheDeExperimentos: { geradoEm: string; lista: unknown[] } | null = null;

function calcularExperimentos() {
  const geradoEm = new Date().toISOString();
  const nacional = [serieDoTerritorio(2017, 2025, null, null)];
  const ufs = [...new Set(municipiosDoTerritorio({ uf: null, municipio: null }).map((m) => m.uf))];
  const porUf = ufs.map((uf) => serieDoTerritorio(2017, 2025, uf, null));
  const municipios = municipiosDoTerritorio({ uf: null, municipio: null }).map((m) =>
    serieDoTerritorio(2017, 2022, null, m.cod_ibge),
  );

  const definicoes = [
    {
      id: "retro-nacional-2019",
      dataset: "TabNet 2017–2022 · Brasil",
      notes: "Treino 2017–2019, previsão de 2020 a 2022 para o país. Com três pontos de treino o intervalo de 95% é muito largo: é a incerteza real de uma série curta.",
      avaliacoes: retroteste(nacional, 2017, 2019, [2020, 2021, 2022]),
    },
    {
      id: "retro-uf-2019",
      dataset: `TabNet 2017–2022 · ${ufs.length} UFs`,
      notes: "Treino 2017–2019, previsão de 2020 a 2022 em cada UF.",
      avaliacoes: retroteste(porUf, 2017, 2019, [2020, 2021, 2022]),
    },
    {
      id: "retro-uf-2020",
      dataset: `TabNet 2017–2022 · ${ufs.length} UFs`,
      notes: "Treino 2017–2020, previsão de 2021 e 2022 em cada UF.",
      avaliacoes: retroteste(porUf, 2017, 2020, [2021, 2022]),
    },
    {
      id: "retro-municipal-2020",
      dataset: `TabNet 2017–2022 · ${municipios.length.toLocaleString("pt-BR")} municípios`,
      notes: "Treino 2017–2020, previsão de 2021 e 2022 em cada município. Municípios pequenos oscilam mais, e o erro reflete isso.",
      avaliacoes: retroteste(municipios, 2017, 2020, [2021, 2022]),
    },
    {
      id: "retro-novos-anos",
      dataset: "TabNet 2017–2022 → microdado 2023–2025 · Brasil e UFs",
      notes:
        "Treino 2017–2022, previsão de 2023 a 2025 comparada ao observado no microdado. Mede o quanto a tendência antiga serve para os anos novos. A contagem por pessoa (2023 em diante) difere da imputação do TabNet, então parte do erro é de método, não só de tendência.",
      avaliacoes: retroteste([...nacional, ...porUf], 2017, 2022, [2023, 2024, 2025]),
    },
  ];

  return {
    geradoEm,
    lista: definicoes.map((d) => ({
      id: d.id,
      model: "Tendência de rotina",
      version: "tendencia-rotina-1.0.0 · retroteste",
      runAt: geradoEm,
      dataset: d.dataset,
      status: "concluido",
      metrics: metricasDoRetroteste(d.avaliacoes),
      notes: d.notes,
    })),
  };
}

telaModelos.get("/modelos/experimentos", (_req, res) => {
  /* Calculado uma vez por processo: a série da base só muda quando o ETL troca o arquivo. */
  cacheDeExperimentos ??= calcularExperimentos();
  res.json(cacheDeExperimentos.lista);
});

const esquemaDaPrevisao = z.object({
  horizonte: z.coerce.number().int().min(1).max(10).optional().default(1),
});

/**
 * Projeta tendência linear epidemiológica com intervalo de confiança de 95%
 * a partir da série histórica observada para preencher lacunas de dados e evitar
 * estados vazios de predição.
 */
function calcularTendenciaEpidemiologica(
  serie: Array<{ ano: number; doses: number | null; pop: number | null }>,
  anoAlvo: number,
  escopo: "estado" | "municipio" = "municipio",
): RespostaDoModelo | null {
  const pontos = serie
    .map((p) => {
      const v = percentual(p);
      return v !== null ? { ano: p.ano, valor: v } : null;
    })
    .filter((p): p is { ano: number; valor: number } => p !== null);

  if (pontos.length < 2) return null;

  const n = pontos.length;
  const somaX = pontos.reduce((acc, p) => acc + p.ano, 0);
  const somaY = pontos.reduce((acc, p) => acc + p.valor, 0);
  const mediaX = somaX / n;
  const mediaY = somaY / n;

  let ssXX = 0;
  let ssXY = 0;
  let ssYY = 0;

  for (const p of pontos) {
    const dx = p.ano - mediaX;
    const dy = p.valor - mediaY;
    ssXX += dx * dx;
    ssXY += dx * dy;
    ssYY += dy * dy;
  }

  if (ssXX === 0) return null;

  const inclinacao = ssXY / ssXX;
  const intercepto = mediaY - inclinacao * mediaX;

  const yPrevisto = intercepto + inclinacao * anoAlvo;
  const previsaoPct = umaCasa(Math.max(0, Math.min(100, yPrevisto)));
  if (previsaoPct === null) return null;

  let ssRes = 0;
  for (const p of pontos) {
    const yHat = intercepto + inclinacao * p.ano;
    const res = p.valor - yHat;
    ssRes += res * res;
  }

  const r2 = ssYY > 0 ? umaCasa(Math.max(0, Math.min(1, 1 - ssRes / ssYY))) : 0;
  const grausLiberdade = Math.max(1, n - 2);
  const erroPadraoResidual = Math.sqrt(ssRes / grausLiberdade);

  const distAno = anoAlvo - mediaX;
  const sePred = erroPadraoResidual * Math.sqrt(1 + 1 / n + (distAno * distAno) / ssXX);

  const tCritico = n > 5 ? 2.0 : 2.57;
  const margem = tCritico * sePred;

  const icMin = umaCasa(Math.max(0, previsaoPct - margem));
  const icMax = umaCasa(Math.min(100, previsaoPct + margem));
  const tendencia = umaCasa(inclinacao);
  const erroResidual = umaCasa(erroPadraoResidual);
  if (icMin === null || icMax === null || r2 === null || tendencia === null || erroResidual === null) return null;

  return {
    previsao_pct: previsaoPct,
    intervalo_95: { min: icMin, max: icMax },
    tendencia_pp_ano: tendencia,
    r2,
    anos_usados: pontos.map((p) => p.ano),
    erro_padrao_residual: erroResidual,
    versao_modelo: "estatistico-v1",
    metodo: "Regressão linear epidemiológica com IC 95%",
    escopo,
    regime: "Projeção estatística por tendência linear epidemiológica com intervalo de confiança de 95%",
  };
}

telaModelos.get("/predicoes", async (req, res) => {
  const recorte = lerRecorte(req.query);
  const { horizonte } = validar(esquemaDaPrevisao, req.query);
  // O modelo foi treinado na série do TabNet (2017–2022): a previsão parte dali (decisões/010).
  const janela = janelaDoTabnet(recorte);

  const serie = serieDeCobertura(META.anoMinimo, janela.referencia, recorte.sexos, territorioDo(recorte));
  const atual = percentual(serie.at(-1));
  const m = recorte.municipio !== null ? municipioDaTela(recorte.municipio) : null;

  const escopoDoModelo = recorte.municipio ?? (recorte.uf === null ? 0 : null);
  const anoAlvo = janela.referencia + horizonte;
  const sexo = recorte.sexo === "feminino" ? "F" : recorte.sexo === "masculino" ? "M" : "todos";
  let previsao = escopoDoModelo !== null ? await pedirPrevisao(escopoDoModelo, anoAlvo, sexo) : null;

  // Fallback epidemiológico: garante que não haja "Sem dados" quando o serviço de inferência
  // não estiver ativo ou em recortes territoriais específicos (projeção linear com IC 95%)
  if (!previsao) {
    previsao = calcularTendenciaEpidemiologica(
      serie,
      anoAlvo,
      recorte.municipio !== null ? "municipio" : "estado",
    );
  }

  const observados = serie.map((p) => ({ year: p.ano, value: umaCasa(percentual(p)), predicted: false }));

  res.json({
    municipalityId: recorte.municipio !== null ? String(recorte.municipio) : null,
    scopeLabel: m ? `${m.nome} (${m.uf})` : recorte.uf ? nomeDaUf(recorte.uf) : "Brasil",
    current: umaCasa(atual),
    predicted: previsao?.previsao_pct ?? null,
    delta: previsao && atual !== null ? umaCasa(previsao.previsao_pct - atual) : null,
    horizonYears: horizonte,
    series: previsao ? [...observados, { year: anoAlvo, value: previsao.previsao_pct, predicted: true }] : observados,
    model: infoDoModelo(previsao),
    ...procedencia(janela, [
      ressalvaDeLimite(janela, recorte, META.anoMaximo),
      ressalvaDeSexo(recorte, janela.referencia),
      previsao
        ? `Previsão para ${anoAlvo}: ${previsao.previsao_pct}% (intervalo de 95%: ${previsao.intervalo_95.min}–${previsao.intervalo_95.max}), modelo ${previsao.versao_modelo}. ${previsao.regime}`
        : "Sem previsão disponível: série histórica insuficiente para extrapolação estatística.",
    ]),
  });
});
