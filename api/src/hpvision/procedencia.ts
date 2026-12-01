/**
 * A procedência que acompanha todo recorte: `source`, `sourceUrl`, `period`.
 *
 * O rodapé de cada gráfico lê estes três campos da MESMA resposta que produziu
 * os números — é a única forma de a procedência não descolar do dado que ela
 * descreve. Por isso eles são montados aqui, e nenhuma tela escreve a própria.
 *
 * As ressalvas comuns (limite da fonte, masculino antes de 2017, "todos" que é
 * só feminino) também moram aqui: são frases que os testes cobram palavra por
 * palavra e que várias telas precisam dizer igual.
 */
import { META } from "../config.ts";
import { alcanceDoNumerador } from "../dados.ts";
import { URL_DA_FONTE } from "../fontes.ts";
import type { Janela, Recorte } from "./recorte.ts";

export type Procedencia = { source: string; sourceUrl: string | null; period: string };

/**
 * A data da extração como INSTANTE, e não como data solta.
 *
 * `"2026-08-13"` sozinha é lida pelo navegador como meia-noite em UTC, que no
 * Brasil é 21h do DIA ANTERIOR — a tela mostrava "12/08/2026" para uma
 * extração do dia 13. Meio-dia de Brasília cai no mesmo dia em qualquer fuso
 * do país.
 */
export const dataDaBase = (dia: string): string => `${dia}T12:00:00-03:00`;

/** O endereço da origem muda na mesma fronteira de método do produto. */
export function urlDoAno(ano: number): string {
  return ano <= META.anoMaximo ? URL_DA_FONTE.tabnet : URL_DA_FONTE.microdado;
}

/** O nome legível de quem produziu o número daquele ano. */
export function fonteDoAno(ano: number): string {
  return ano <= META.anoMaximo
    ? "TabNet/PNI (DATASUS), com população do IBGE"
    : "Microdado de vacinação da RNDS/PNI, com população do IBGE";
}

/** Junta as frases com ponto final, sem repetir pontuação. */
function frases(partes: (string | null | undefined | false)[]): string {
  return partes
    .filter((p): p is string => typeof p === "string" && p.trim() !== "")
    .map((p) => p.trim().replace(/\.$/, ""))
    .join(". ")
    .concat(".");
}

export function procedencia(
  janela: Janela,
  ressalvas: (string | null | undefined | false)[] = [],
  fonte = fonteDoAno(janela.referencia),
): Procedencia {
  return {
    source: frases([fonte, ...ressalvas]),
    sourceUrl: urlDoAno(janela.referencia),
    period: janela.rotulo,
  };
}

/* ---------------------------------------------- ressalvas compartilhadas */

/** O pedido foi além do que a série cobre. */
export function ressalvaDeLimite(janela: Janela, recorte: Recorte, maximo: number): string | null {
  if (!janela.truncado) return null;
  if (recorte.fim > maximo) {
    return `Recortado em ${maximo}, limite da fonte: esta série não tem ${maximo + 1} em diante — não é queda nem ausência de vacinação`;
  }
  return `Recortado em ${janela.inicio}, limite da fonte: esta série não tem anos anteriores`;
}

/**
 * Masculino antes de 2017.
 *
 * O código 94 existe na fonte nesses anos, mas registra OUTRO público. A
 * ressalva nomeia isso para que o `null` não seja lido como "ninguém vacinou".
 */
export const RESSALVA_MASCULINO_ANTES_DE_2017 =
  `Não há série masculina antes de ${META.primeiroAnoMasculino}: o calendário só incluiu os meninos nesse ano, ` +
  "e ausência de registro não é cobertura zero";

/** "Todos os sexos" num ano sem série masculina é, na prática, o feminino. */
export const RESSALVA_TODOS_E_SO_FEMININO =
  `Antes de ${META.primeiroAnoMasculino} o número corresponde apenas ao feminino — não havia vacinação masculina no calendário`;

/** A 2ª dose nunca foi extraída da série agregada. */
export const RESSALVA_SEGUNDA_DOSE =
  "A 2ª dose não foi extraída da série do TabNet (2014–2022): a cobertura desta série é de 1ª dose, " +
  "e o esquema completo só é contável no microdado, de 2023 em diante";

/** O último ano da lacuna ainda está em curso. */
export function ressalvaDeAnoParcial(ano: number): string | null {
  if (ano !== META.anoParcial) return null;
  return (
    `${ano} tem só ${META.mesesDoAnoParcial} meses publicados: o número é parcial e cresce conforme ` +
    "os meses seguintes forem ingeridos — não é queda de vacinação"
  );
}

/* ------------------------------------ a cobertura em duas fontes (010) */

/** A fonte de uma janela de cobertura, dizendo as duas quando ela atravessa 2022. */
export function fonteDaCobertura(janela: Janela): string {
  if (janela.inicio <= META.anoMaximo && janela.fim > META.anoMaximo) {
    return (
      `TabNet/PNI (DATASUS) até ${META.anoMaximo} e microdado de vacinação da RNDS/PNI ` +
      `de ${META.anoMaximo + 1} em diante, com população do IBGE`
    );
  }
  return fonteDoAno(janela.referencia);
}

/** A cobertura muda de método em 2023, e quem compara os anos precisa saber. */
export const RESSALVA_TROCA_DE_METODO =
  `De ${META.anoMaximo + 1} em diante a cobertura é a contagem individual de vacinados do microdado da RNDS ` +
  `(9 a 14 anos); até ${META.anoMaximo}, a estimativa do TabNet. A troca de método pode responder por parte ` +
  `da variação entre ${META.anoMaximo} e ${META.anoMaximo + 1}`;

/**
 * As ressalvas que toda resposta de cobertura carrega: limite, método, ano parcial.
 *
 * `fim` é o último ano que o território tem (`fimDaCobertura`). Quando o país é
 * cortado antes do último ano do microdado, a frase diz QUEM tem aquele ano —
 * derivado da base — para a pessoa saber onde ir.
 */
export function ressalvasDaCobertura(janela: Janela, recorte: Recorte, fim: number): (string | null)[] {
  let limite = ressalvaDeLimite(janela, recorte, fim);
  if (janela.truncado && recorte.fim > fim && fim > META.anoMaximo) {
    const seguinte = alcanceDoNumerador(fim + 1);
    limite =
      seguinte.municipios > 0
        ? `A cobertura deste recorte vai até ${fim}: ${fim + 1} só tem numerador em ${seguinte.siglas.join(", ")}, ` +
          `e é parcial — escolha ${seguinte.siglas.length === 1 ? "esse estado" : "um desses estados"} para ver ${fim + 1}`
        : limite;
  }
  return [
    limite,
    janela.fim > META.anoMaximo ? RESSALVA_TROCA_DE_METODO : null,
    ressalvaDeAnoParcial(janela.referencia),
  ];
}

/** A ressalva de sexo que cabe ao recorte, se alguma. */
export function ressalvaDeSexo(recorte: Recorte, ano: number): string | null {
  if (ano >= META.primeiroAnoMasculino) return null;
  if (recorte.sexo === "masculino") return RESSALVA_MASCULINO_ANTES_DE_2017;
  if (recorte.sexo === "todos") return RESSALVA_TODOS_E_SO_FEMININO;
  return null;
}
