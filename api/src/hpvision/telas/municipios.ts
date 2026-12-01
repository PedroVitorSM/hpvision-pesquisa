/**
 * Tela de Municípios — lista, busca e ficha.
 *
 *   GET /municipios          `MunicipalityListResult` (paginado)
 *   GET /municipios/busca    `MunicipalitySummary[]`, ou só a identidade com `campos=lista`
 *   GET /municipios/:id      `MunicipalityDetail`
 *
 * `/busca` é declarada ANTES de `/:id` — senão "busca" seria lido como código.
 */
import { Router } from "express";
import { z } from "zod";

import { META } from "../../config.ts";
import { municipioNaoEncontrado } from "../../erros.ts";
import { validar } from "../../validacao.ts";
import { idDoMunicipio, nomeDaUf, regiaoDaUf, rotuloDoSexo, umaCasa } from "../adaptadores.ts";
import {
  anoDePopulacao,
  coberturaPorMunicipio,
  municipioDaTela,
  municipiosDoTerritorio,
  populacaoPorIdade,
  qualidadeRegistroDoMunicipio,
  serieDeCobertura,
  type LinhaMunicipioTela,
} from "../consultas.ts";
import {
  fonteDaCobertura,
  procedencia,
  ressalvaDeSexo,
  ressalvasDaCobertura,
  RESSALVA_SEGUNDA_DOSE,
} from "../procedencia.ts";
import { lerRecorte } from "../recorte.ts";
import { pedirPrevisao } from "../../rotas/predicoes.ts";
import {
  doseForaDaSerie,
  fimDaCobertura,
  janelaDeCobertura,
  ordenarPor,
  percentual,
  resumoDe,
  resumosDoTerritorio,
  semInternos,
  type ResumoInterno,
} from "../resumos.ts";
export const telaMunicipios = Router();

/**
 * Os fatores que pesam na LEITURA do número do município.
 *
 * Não são fatores de risco epidemiológico — esses dependem de modelo, que não
 * existe. São os que a base mede e que mudam o quanto se pode confiar na
 * cobertura mostrada: dose em não residente e porte do município.
 */
function fatoresDeLeitura(m: LinhaMunicipioTela) {
  const fatores: { label: string; description: string; direction: "aumenta" | "reduz" | "neutro" }[] = [];
  for (const q of qualidadeRegistroDoMunicipio(m.cod_ibge)) {
    if (q.classificacao === "ENTRADA_DE_FORA") {
      fatores.push({
        label: `Dose em não residente (${rotuloDoSexo(q.sexo).toLowerCase()})`,
        description:
          `O município registrou ${umaCasa((q.razao_registro ?? 0) * 100)}% das primeiras doses esperadas para quem mora nele: ` +
          "parte foi aplicada em moradores de outros municípios, e a cobertura aparece inflada.",
        direction: "neutro",
      });
    }
  }
  if (m.porte === "MUITO_PEQUENO" || m.porte === "PEQUENO") {
    fatores.push({
      label: "Município de pequeno porte",
      description:
        "A dose é distribuída entre as idades pela proporção do estado; quanto menor o município, mais essa aproximação erra.",
      direction: "aumenta",
    });
  }
  return fatores;
}

/** Sem acento e em minúsculas — "sao bernardo" acha "São Bernardo do Campo". */
const normalizar = (s: string) =>
  s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

const ORDENS = {
  "maior-cobertura": (r: ResumoInterno[]) => ordenarPor(r, (x) => x.__cobertura, "desc"),
  "menor-cobertura": (r: ResumoInterno[]) => ordenarPor(r, (x) => x.__cobertura, "asc"),
  "maior-risco": (r: ResumoInterno[]) => ordenarPor(r, (x) => (x.risk === null ? null : x.__cobertura), "asc"),
  "maior-queda": (r: ResumoInterno[]) => ordenarPor(r, (x) => x.__delta, "asc"),
  "maior-crescimento": (r: ResumoInterno[]) => ordenarPor(r, (x) => x.__delta, "desc"),
} as const;

const esquemaDaLista = z.object({
  busca: z.string().optional(),
  ordem: z.enum(Object.keys(ORDENS) as [keyof typeof ORDENS]).optional().default("menor-cobertura"),
  pagina: z.coerce.number().int().min(1).optional().default(1),
  tamanho: z.coerce.number().int().min(1).max(6000).optional().default(20),
});

telaMunicipios.get("/municipios", (req, res) => {
  const recorte = lerRecorte(req.query);
  const { busca, ordem, pagina, tamanho } = validar(esquemaDaLista, req.query);
  const { janela, resumos } = resumosDoTerritorio(recorte);

  const termo = busca ? normalizar(busca) : "";
  const filtrados = termo ? resumos.filter((r) => normalizar(r.name).includes(termo)) : resumos;
  const ordenados = ORDENS[ordem](filtrados);
  const inicio = (pagina - 1) * tamanho;

  res.json({
    items: ordenados.slice(inicio, inicio + tamanho).map(semInternos),
    total: ordenados.length,
    page: pagina,
    pageSize: tamanho,
    ...procedencia(janela, [
      ...ressalvasDaCobertura(janela, recorte, fimDaCobertura(recorte)),
      ressalvaDeSexo(recorte, janela.referencia),
      doseForaDaSerie(recorte) && RESSALVA_SEGUNDA_DOSE,
    ], fonteDaCobertura(janela)),
  });
});

const esquemaDaBusca = z.object({
  termo: z.string().optional().default(""),
  limite: z.coerce.number().int().min(1).max(100).optional().default(20),
  campos: z.enum(["lista"]).optional(),
});

telaMunicipios.get("/municipios/busca", (req, res) => {
  const recorte = lerRecorte(req.query);
  const { termo, limite, campos } = validar(esquemaDaBusca, req.query);
  const t = normalizar(termo);

  /*
   * `campos=lista`: identidade e nada mais, SEM teto.
   *
   * É a lista de escolha do seletor, e um seletor precisa mostrar o conjunto
   * inteiro de onde se escolhe. Nenhuma medida é consultada, o que torna os
   * 5.571 municípios baratos.
   */
  if (campos === "lista") {
    const todos = municipiosDoTerritorio({ uf: recorte.uf, municipio: null });
    res.json(
      todos
        .filter((m) => !t || normalizar(m.nome).includes(t))
        .map((m) => ({ id: idDoMunicipio(m.cod_ibge), name: m.nome, uf: m.uf })),
    );
    return;
  }

  const { resumos } = resumosDoTerritorio(recorte);
  const achados = resumos
    .filter((r) => !t || normalizar(r.name).includes(t))
    // Quem começa com o termo vem antes de quem só o contém.
    .sort((a, b) => Number(!normalizar(a.name).startsWith(t)) - Number(!normalizar(b.name).startsWith(t)))
    .slice(0, limite)
    .map(semInternos);
  res.json(achados);
});

/** Quantos anos à frente a ficha projeta — o mesmo teto curto da tela de Predições. */
const ANOS_PROJETADOS = 3;

telaMunicipios.get("/municipios/:id", async (req, res) => {
  const recorte = lerRecorte(req.query);
  const id = req.params.id;
  const cod = /^\d{7}$/.test(id) ? Number(id) : NaN;
  const m = Number.isNaN(cod) ? null : municipioDaTela(cod);
  if (!m) throw municipioNaoEncontrado(id);

  const janela = janelaDeCobertura(recorte);
  const semDado = doseForaDaSerie(recorte);
  const soMunicipio = { uf: null, municipio: cod };

  const atual = coberturaPorMunicipio(janela.referencia, recorte.sexos, soMunicipio).get(cod);
  const anterior = coberturaPorMunicipio(janela.referencia - 1, recorte.sexos, soMunicipio).get(cod);
  const resumo = resumoDe(m, atual, anterior, semDado);

  const pct = (s: Parameters<typeof percentual>[0]) => (semDado ? null : umaCasa(percentual(s)));
  const serieNaoVazia = (uf: string | null) =>
    serieDeCobertura(janela.referencia, janela.referencia, recorte.sexos, { uf, municipio: null })[0];

  /* População 9–14 do ano mais recente que o IBGE tem para ele. */
  const anoPop = anoDePopulacao(cod, janela.referencia);
  const pop = anoPop ? populacaoPorIdade(cod, anoPop, recorte.sexos) : [];
  const somaPor = <K extends string | number>(chave: (l: (typeof pop)[number]) => K) => {
    const acc = new Map<K, number>();
    for (const l of pop) acc.set(chave(l), (acc.get(chave(l)) ?? 0) + l.quantidade);
    return acc;
  };

  /*
   * A projeção vem do serviço de inferência (`modelo/`), um ano por chamada.
   * Sem ele — ou com série curta demais —, a lista fica vazia: nunca uma reta
   * inventada aqui. Com filtro de 2ª dose não há série, e não há projeção.
   */
  const sexoDoModelo = recorte.sexo === "feminino" ? "F" : recorte.sexo === "masculino" ? "M" : "todos";
  const projecoes = semDado
    ? []
    : await Promise.all(
        Array.from({ length: ANOS_PROJETADOS }, (_, i) => janela.referencia + 1 + i).map(async (ano) => ({
          ano,
          p: await pedirPrevisao(cod, ano, sexoDoModelo),
        })),
      );
  /*
   * Projeção que a tendência de 2017–2022 leva a 0% é artefato da reta (o modelo não
   * conhece 2023–2025, quando muitos municípios voltaram a subir): mostrar "0,0%" ao lado
   * de uma cobertura em alta desinformaria. Esses pontos saem da série, e a tela mostra
   * "Sem dado" em vez de um número que não é previsão de nada.
   */
  const descartadas = projecoes.filter((x) => x.p !== null && x.p.previsao_pct <= 0).length;
  const predictionSeries = projecoes
    .filter((x) => x.p !== null && x.p.previsao_pct > 0)
    .map((x) => ({ year: x.ano, value: x.p!.previsao_pct, predicted: true }));

  res.json({
    ...semInternos(resumo),
    prediction: predictionSeries[0]?.value ?? null,
    coverageHistory: serieDeCobertura(META.anoMinimo, janela.referencia, recorte.sexos, soMunicipio).map((p) => ({
      year: p.ano,
      value: pct(p),
      predicted: false,
    })),
    predictionSeries,
    regionalComparison: [
      { scope: "municipio", label: m.nome, coverage: resumo.coverage },
      { scope: "estado", label: nomeDaUf(m.uf), coverage: pct(serieNaoVazia(m.uf)) },
      { scope: "brasil", label: "Brasil", coverage: pct(serieNaoVazia(null)) },
    ],
    demographics: {
      population: m.pop_total,
      byAgeGroup: [...somaPor((l) => l.idade)].map(([idade, v]) => ({ label: `${idade} anos`, value: Math.round(v) })),
      bySex: [...somaPor((l) => l.sexo)].map(([sexo, v]) => ({ label: rotuloDoSexo(sexo as "F" | "M"), value: Math.round(v) })),
      // Escolaridade e indicadores socioeconômicos não estão na base: listas
      // vazias, que a tela mostra como ausência — nunca números de exemplo.
      schooling: [],
      socioeconomic: [],
    },
    riskFactors: fatoresDeLeitura(m),
    campaigns: [],
    ufName: nomeDaUf(m.uf),
    region: regiaoDaUf(m.uf) ?? "",
    ...procedencia(janela, [
      ...ressalvasDaCobertura(janela, recorte, fimDaCobertura(recorte)),
      ressalvaDeSexo(recorte, janela.referencia),
      semDado && RESSALVA_SEGUNDA_DOSE,
      descartadas > 0 &&
        "A projeção deste município foi omitida: a tendência de 2017–2022 chega a 0%, o que contradiz a cobertura observada desde 2023 e não é previsão utilizável",
      predictionSeries.length > 0 &&
        `Projeção de ${predictionSeries[0]!.year} a ${predictionSeries.at(-1)!.year}: tendência da série de rotina (2017–2022), modelo ${projecoes.find((x) => x.p)!.p!.versao_modelo}. É estimativa, não observação`,
    ], fonteDaCobertura(janela)),
  });
});
