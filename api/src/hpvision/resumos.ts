/**
 * O resumo de município (`MunicipalitySummary`) e a cobertura como número.
 *
 * Quatro telas mostram o mesmo resumo — lista de municípios, ranking de risco,
 * dashboard e mapa. Montado em cada uma, o mesmo município apareceria com
 * tendência calculada de dois jeitos. Aqui ele é montado uma vez.
 */
import { META, classificarRisco, type NivelDeRisco } from "../config.ts";
import { alcanceDoNumerador, anosComNumeradorNacional } from "../dados.ts";
import { EXTRAIDO_EM } from "../fontes.ts";
import { idDoMunicipio, nomeDaUf, regiaoDaUf, umaCasa } from "./adaptadores.ts";
import {
  coberturaPorMunicipio,
  municipiosDoTerritorio,
  type LinhaMunicipioTela,
  type Soma,
  type Territorio,
} from "./consultas.ts";
import { dataDaBase } from "./procedencia.ts";
import { janelaDaSerie, type Janela, type Recorte } from "./recorte.ts";

export type Tendencia = "up" | "down" | "stable";

export type ResumoDeMunicipio = {
  id: string;
  name: string;
  uf: string;
  ufName: string;
  region: string;
  immediateRegion: string | null;
  coverage: number | null;
  prediction: number | null;
  trend: Tendencia | null;
  risk: NivelDeRisco | null;
  targetPopulation: number | null;
  updatedAt: string | null;
};

/** A cobertura de uma soma, sem arredondar e sem truncar em 100. */
export function percentual(s: Soma | undefined | null): number | null {
  if (!s || s.doses === null || s.pop === null || s.pop <= 0) return null;
  return (100 * s.doses) / s.pop;
}

/**
 * Tendência entre dois anos, com uma zona morta de 1 ponto.
 *
 * Sem a zona morta, uma oscilação de 0,1pp — ruído do denominador estimado —
 * viraria seta para cima ou para baixo, e a tela afirmaria movimento que o dado
 * não sustenta.
 */
export function tendencia(atual: number | null, anterior: number | null): Tendencia | null {
  if (atual === null || anterior === null) return null;
  const delta = atual - anterior;
  if (Math.abs(delta) < 1) return "stable";
  return delta > 0 ? "up" : "down";
}

/**
 * Até onde a cobertura vai para ESTE território (decisões/010).
 *
 * O último ano do microdado pode ser de um estado só (2026 é só SP hoje).
 * Então: no país, o último ano com numerador nacional; num estado, o último
 * ano em que ele tem numerador. Derivado da base, nunca escrito — no dia em
 * que 2026 ficar nacional, nenhuma linha daqui muda.
 */
const fimCalculado = new Map<string, number>();
export function fimDaCobertura(recorte: Recorte): number {
  const chave = recorte.uf ?? "";
  const achado = fimCalculado.get(chave);
  if (achado !== undefined) return achado;

  let fim: number = META.anoMaximo;
  if (recorte.uf === null) {
    fim = Math.max(fim, ...anosComNumeradorNacional().filter((a) => a <= META.anoMaximoLacuna));
  } else {
    for (let ano = META.anoMaximoLacuna; ano > META.anoMaximo; ano--) {
      if (alcanceDoNumerador(ano, recorte.uf).municipios > 0) {
        fim = ano;
        break;
      }
    }
  }
  fimCalculado.set(chave, fim); // o snapshot é somente leitura: o fim não muda sem reiniciar
  return fim;
}

/** A janela da série de cobertura: TabNet até 2022, microdado da RNDS depois. */
export const janelaDeCobertura = (recorte: Recorte): Janela =>
  janelaDaSerie(recorte, META.anoMinimo, fimDaCobertura(recorte));

/** A janela só do TabNet — para o que o microdado não tem (coorte, modelo). */
export const janelaDoTabnet = (recorte: Recorte): Janela =>
  janelaDaSerie(recorte, META.anoMinimo, META.anoMaximo);

/**
 * A série do TabNet só tem a 1ª dose.
 *
 * Com o filtro em 2ª dose ou esquema completo, a cobertura desta série não
 * existe — e responder a de 1ª dose com o rótulo de outra seria o erro mais
 * caro possível.
 */
export const doseForaDaSerie = (recorte: Recorte): boolean =>
  recorte.dose === "segunda" || recorte.dose === "esquema-completo";

export function territorioDo(recorte: Recorte): Territorio {
  return { uf: recorte.uf, municipio: recorte.municipio };
}

export function resumoDe(
  m: LinhaMunicipioTela,
  atual: Soma | undefined,
  anterior: Soma | undefined,
  semDado: boolean,
): ResumoDeMunicipio & { __cobertura: number | null; __delta: number | null } {
  const cobertura = semDado ? null : percentual(atual);
  const antes = semDado ? null : percentual(anterior);
  return {
    id: idDoMunicipio(m.cod_ibge),
    name: m.nome,
    uf: m.uf,
    ufName: nomeDaUf(m.uf),
    region: regiaoDaUf(m.uf) ?? "",
    immediateRegion: m.regiao_imediata,
    coverage: umaCasa(cobertura),
    // A previsão é chamada ao serviço de inferência por município: pagá-la para
    // montar uma página de lista seria trocar a tela por uma espera.
    prediction: null,
    trend: tendencia(cobertura, antes),
    risk: classificarRisco(cobertura),
    targetPopulation: atual?.pop != null ? Math.round(atual.pop) : null,
    updatedAt: dataDaBase(EXTRAIDO_EM.tabnet),
    // Campos internos, com a precisão cheia, para ORDENAR sem o arredondamento
    // da tela. Saem da resposta em `semInternos`.
    __cobertura: cobertura,
    __delta: cobertura !== null && antes !== null ? cobertura - antes : null,
  };
}

export type ResumoInterno = ReturnType<typeof resumoDe>;

export function semInternos({ __cobertura, __delta, ...resto }: ResumoInterno): ResumoDeMunicipio {
  void __cobertura;
  void __delta;
  return resto;
}

/**
 * Todos os municípios do território, com a medida do ano de referência.
 *
 * O filtro de município NÃO restringe esta lista — o território dela é a UF.
 * Quem escolheu um município ainda quer ver onde ele está entre os vizinhos.
 */
export function resumosDoTerritorio(recorte: Recorte): { janela: Janela; resumos: ResumoInterno[] } {
  const janela = janelaDeCobertura(recorte);
  const territorio: Territorio = { uf: recorte.uf, municipio: null };
  const semDado = doseForaDaSerie(recorte);

  const atual = coberturaPorMunicipio(janela.referencia, recorte.sexos, territorio);
  const anterior =
    janela.referencia > META.anoMinimo
      ? coberturaPorMunicipio(janela.referencia - 1, recorte.sexos, territorio)
      : new Map<number, Soma>();

  const resumos = municipiosDoTerritorio(territorio).map((m) =>
    resumoDe(m, atual.get(m.cod_ibge), anterior.get(m.cod_ibge), semDado),
  );
  return { janela, resumos };
}

/** Ordena com o sem-dado SEMPRE no fim — nunca como zero no topo nem no pé. */
export function ordenarPor(
  resumos: ResumoInterno[],
  chave: (r: ResumoInterno) => number | null,
  sentido: "asc" | "desc",
): ResumoInterno[] {
  return [...resumos].sort((a, b) => {
    const va = chave(a);
    const vb = chave(b);
    if (va === null && vb === null) return a.name.localeCompare(b.name, "pt-BR");
    if (va === null) return 1;
    if (vb === null) return -1;
    return sentido === "asc" ? va - vb : vb - va;
  });
}
