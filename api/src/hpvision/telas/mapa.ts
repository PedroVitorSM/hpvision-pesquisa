/**
 * Tela do Mapa — `GET /mapa?indicador=`: o valor que pinta cada município.
 *
 * A geometria NÃO vai aqui: a tela já carrega a malha de `public/geo/`, e
 * mandar 5.570 polígonos a cada troca de indicador seria pagar a parte pesada
 * da resposta pela parte que nunca muda.
 *
 * Dois indicadores, duas séries, duas janelas:
 *   - lacuna (e por mil): 2014–2026 — é o padrão da tela, e é o único que
 *     pinta os anos nacionais do microdado;
 *   - cobertura: TabNet até 2022 e microdado depois, até o último ano do
 *     território (decisões/010).
 * Os que dependem de modelo (prevista, risco, variação) vão com valor `null`.
 */
import { Router } from "express";
import { z } from "zod";

import { META } from "../../config.ts";
import { alcanceDoNumerador, anosComNumeradorNacional } from "../../dados.ts";
import { consultar } from "../../db.ts";
import { lacunaPorMunicipioGuardada } from "../consultas.ts";
import { validar } from "../../validacao.ts";
import {
  procedencia,
  ressalvaDeAnoParcial,
  ressalvaDeLimite,
  ressalvaDeSexo,
  ressalvasDaCobertura,
} from "../procedencia.ts";
import { janelaDaSerie, lerRecorte } from "../recorte.ts";
import { fimDaCobertura, resumosDoTerritorio } from "../resumos.ts";

export const telaMapa = Router();

const INDICADORES = [
  "lacuna",
  "lacuna-por-mil",
  "cobertura-atual",
  "cobertura-prevista",
  "risco",
  "variacao",
  "populacao-alvo",
] as const;

const esquemaDoMapa = z.object({
  indicador: z.enum(INDICADORES).optional().default("lacuna"),
});

/** Cortes fixos da cobertura, ancorados na meta de 90%. */
const LIMIARES_DE_COBERTURA = [50, 65, 75, 85];

/**
 * Cortes por quintil, para medidas sem régua publicada (pessoas, população).
 *
 * Quintil e não escala linear: o maior município tem mil vezes o menor, e uma
 * escala linear pintaria o país inteiro de uma cor só com São Paulo de outra.
 */
function quintis(valores: number[]): number[] {
  if (valores.length === 0) return [];
  const ordenados = [...valores].sort((a, b) => a - b);
  return [0.2, 0.4, 0.6, 0.8].map((q) => {
    const v = ordenados[Math.min(ordenados.length - 1, Math.floor(q * ordenados.length))]!;
    return Math.round(v * 10) / 10;
  });
}

/*
 * Respostas já montadas, por URL. Cada troca de indicador refazia o mapa do
 * país (~1 s). Mesma régua de `guardado` em consultas.ts: o snapshot é só leitura.
 */
const respostasDoMapa = new Map<string, unknown>();

/* ---------------------------------------------------------------- centros dos municípios */

type Anel = number[][];

/** Centroide de um anel (média ponderada pela área) e a área, em graus². */
function centroDoAnel(anel: Anel): { lng: number; lat: number; area: number } {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < anel.length - 1; i++) {
    const [x0, y0] = anel[i]!;
    const [x1, y1] = anel[i + 1]!;
    const f = x0! * y1! - x1! * y0!;
    a += f;
    cx += (x0! + x1!) * f;
    cy += (y0! + y1!) * f;
  }
  if (a === 0) {
    const m = anel[0] ?? [0, 0];
    return { lng: m[0]!, lat: m[1]!, area: 0 };
  }
  return { lng: cx / (3 * a), lat: cy / (3 * a), area: Math.abs(a / 2) };
}

let centrosDosMunicipios: Map<string, { lat: number; lng: number }> | null = null;

/** Latitude e longitude do centro de cada município (do maior polígono), calculadas uma vez da geometria da base. */
function centros() {
  if (centrosDosMunicipios) return centrosDosMunicipios;
  const m = new Map<string, { lat: number; lng: number }>();
  for (const l of consultar<{ cod_ibge: number; geometria: string }>(
    "SELECT cod_ibge, geometria FROM municipio WHERE geometria IS NOT NULL",
  )) {
    try {
      const g = JSON.parse(l.geometria) as { type: string; coordinates: unknown };
      const aneis: Anel[] =
        g.type === "Polygon"
          ? [(g.coordinates as Anel[])[0]!]
          : g.type === "MultiPolygon"
            ? (g.coordinates as Anel[][]).map((p) => p[0]!)
            : [];
      const maior = aneis.map(centroDoAnel).sort((a, b) => b.area - a.area)[0];
      if (maior) m.set(String(l.cod_ibge), { lat: Math.round(maior.lat * 1e4) / 1e4, lng: Math.round(maior.lng * 1e4) / 1e4 });
    } catch {
      /* geometria ilegível: o município fica sem ponto no mapa de calor, nunca com ponto inventado */
    }
  }
  centrosDosMunicipios = m;
  return m;
}

telaMapa.get("/mapa", (req, res) => {
  const achada = respostasDoMapa.get(req.originalUrl);
  if (achada !== undefined) return void res.json(achada);

  const recorte = lerRecorte(req.query);
  const { indicador } = validar(esquemaDoMapa, req.query);
  const ehLacuna = indicador === "lacuna" || indicador === "lacuna-por-mil";

  const maximo = ehLacuna ? META.anoMaximoLacuna : fimDaCobertura(recorte);
  const janela = janelaDaSerie(recorte, META.anoMinimo, maximo);

  // O resumo carrega cobertura, risco e tendência do ano de cobertura (até `fimDaCobertura`).
  const { resumos } = resumosDoTerritorio(recorte);

  const lacunas = new Map<string, { faltam: number | null; pop: number | null }>();
  if (ehLacuna && recorte.faixaBanco !== "20_45") {
    const sexo = recorte.sexos.length === 1 ? recorte.sexos[0] : undefined;
    for (const l of lacunaPorMunicipioGuardada(janela.referencia, sexo, recorte.faixaBanco, null, recorte.uf)) {
      const indeterminada = l.confiabilidade === "INDETERMINADA";
      lacunas.set(String(l.cod_ibge), { faltam: indeterminada ? null : l.faltam_est, pop: l.pop_alvo });
    }
  }

  const valorDe = (r: (typeof resumos)[number]): number | null => {
    switch (indicador) {
      case "cobertura-atual":
        return r.coverage;
      case "populacao-alvo":
        return r.targetPopulation;
      case "lacuna":
        return lacunas.get(r.id)?.faltam ?? null;
      case "lacuna-por-mil": {
        const l = lacunas.get(r.id);
        return l && l.faltam !== null && l.pop ? Math.round((1000 * l.faltam) / l.pop) : null;
      }
      default:
        // Prevista, risco e variação são saída de modelo. Sem modelo, null.
        return null;
    }
  };

  const centrosPorId = centros();
  const items = resumos.map((r) => ({
    municipalityId: r.id,
    lat: centrosPorId.get(r.id)?.lat ?? null,
    lng: centrosPorId.get(r.id)?.lng ?? null,
    name: r.name,
    uf: r.uf,
    value: valorDe(r),
    risk: r.risk,
    trend: r.trend,
    coverage: r.coverage,
    prediction: null,
    targetPopulation: r.targetPopulation,
  }));

  const pintados = items.filter((i) => i.value !== null);
  const siglas = [...new Set(pintados.map((i) => i.uf))].sort();
  const valores = pintados.map((i) => i.value as number);

  const corpo = {
    items,
    thresholds: indicador.startsWith("cobertura") ? LIMIARES_DE_COBERTURA : quintis(valores),
    alcance: {
      ano: janela.referencia,
      // As siglas são as UFs de fato PINTADAS — nunca uma lista escrita.
      ufs: siglas.length,
      municipios: pintados.length,
      nacional: alcanceDoNumerador(janela.referencia).nacional,
      siglas,
      anosNacionais: anosComNumeradorNacional(),
      ultimoAnoDoIndicador: maximo,
    },
    ...procedencia(janela, [
      ...(ehLacuna
        ? [ressalvaDeLimite(janela, recorte, maximo), ressalvaDeAnoParcial(janela.referencia)]
        : ressalvasDaCobertura(janela, recorte, maximo)),
      ressalvaDeSexo(recorte, janela.referencia),
      (indicador === "cobertura-prevista" || indicador === "risco" || indicador === "variacao") &&
        "Este indicador depende do modelo de previsão, que ainda não foi treinado: os valores vão vazios em vez de estimados",
    ]),
  };
  /* Teto com evicção FIFO no padrão de `consultas.ts` (que também deixou de ter
     `clear()`): chaves de query lixo não podem apagar de uma vez a resposta
     carrega de todo mundo — cada nova entrada expulsa só a mais antiga. */
  while (respostasDoMapa.size >= 400) {
    respostasDoMapa.delete(respostasDoMapa.keys().next().value!);
  }
  respostasDoMapa.set(req.originalUrl, corpo);
  res.json(corpo);
});
