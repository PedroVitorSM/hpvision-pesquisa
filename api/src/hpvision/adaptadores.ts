/**
 * Tradução entre o vocabulário do banco e o das telas do HPVISION.
 *
 * O banco fala `F`/`M`, `9_14`, `QUEDA_DE_REGISTRO`, `critica`; as telas falam
 * `feminino`, `9-14`, `queda-abrupta`, `critico`. Toda tradução mora aqui, num
 * lugar só — espalhada pelas rotas, cada uma inventaria a própria e duas telas
 * mostrariam o mesmo achado com rótulos diferentes.
 *
 * Nada aqui consulta o banco. São tabelas fixas e funções puras.
 */
import type { Sexo } from "../dados.ts";

/* ------------------------------------------------------------------ UFs */

export type Regiao = "Norte" | "Nordeste" | "Sudeste" | "Sul" | "Centro-Oeste";

export type UnidadeFederativa = { sigla: string; nome: string; regiao: Regiao };

/**
 * As 27 unidades da federação.
 *
 * A região sai do primeiro dígito do código IBGE (1 Norte, 2 Nordeste, 3
 * Sudeste, 4 Sul, 5 Centro-Oeste) — é a mesma regra que o IBGE usa, e está
 * escrita por extenso para ninguém precisar lembrar dela.
 */
export const UFS: readonly UnidadeFederativa[] = [
  { sigla: "RO", nome: "Rondônia", regiao: "Norte" },
  { sigla: "AC", nome: "Acre", regiao: "Norte" },
  { sigla: "AM", nome: "Amazonas", regiao: "Norte" },
  { sigla: "RR", nome: "Roraima", regiao: "Norte" },
  { sigla: "PA", nome: "Pará", regiao: "Norte" },
  { sigla: "AP", nome: "Amapá", regiao: "Norte" },
  { sigla: "TO", nome: "Tocantins", regiao: "Norte" },
  { sigla: "MA", nome: "Maranhão", regiao: "Nordeste" },
  { sigla: "PI", nome: "Piauí", regiao: "Nordeste" },
  { sigla: "CE", nome: "Ceará", regiao: "Nordeste" },
  { sigla: "RN", nome: "Rio Grande do Norte", regiao: "Nordeste" },
  { sigla: "PB", nome: "Paraíba", regiao: "Nordeste" },
  { sigla: "PE", nome: "Pernambuco", regiao: "Nordeste" },
  { sigla: "AL", nome: "Alagoas", regiao: "Nordeste" },
  { sigla: "SE", nome: "Sergipe", regiao: "Nordeste" },
  { sigla: "BA", nome: "Bahia", regiao: "Nordeste" },
  { sigla: "MG", nome: "Minas Gerais", regiao: "Sudeste" },
  { sigla: "ES", nome: "Espírito Santo", regiao: "Sudeste" },
  { sigla: "RJ", nome: "Rio de Janeiro", regiao: "Sudeste" },
  { sigla: "SP", nome: "São Paulo", regiao: "Sudeste" },
  { sigla: "PR", nome: "Paraná", regiao: "Sul" },
  { sigla: "SC", nome: "Santa Catarina", regiao: "Sul" },
  { sigla: "RS", nome: "Rio Grande do Sul", regiao: "Sul" },
  { sigla: "MS", nome: "Mato Grosso do Sul", regiao: "Centro-Oeste" },
  { sigla: "MT", nome: "Mato Grosso", regiao: "Centro-Oeste" },
  { sigla: "GO", nome: "Goiás", regiao: "Centro-Oeste" },
  { sigla: "DF", nome: "Distrito Federal", regiao: "Centro-Oeste" },
];

export const SIGLAS_UF: readonly string[] = UFS.map((u) => u.sigla);

const POR_SIGLA = new Map(UFS.map((u) => [u.sigla, u]));

export const nomeDaUf = (sigla: string): string => POR_SIGLA.get(sigla)?.nome ?? sigla;
export const regiaoDaUf = (sigla: string): Regiao | null => POR_SIGLA.get(sigla)?.regiao ?? null;

/* ---------------------------------------------------------------- sexo */

/** O filtro da tela. `todos` não é um sexo: é a pergunta pelos dois. */
export type SexoDaTela = "feminino" | "masculino" | "todos";

/** `todos` vira a LISTA dos dois — quem consulta decide se soma ou separa. */
export function sexosDoFiltro(sexo: SexoDaTela): Sexo[] {
  if (sexo === "feminino") return ["F"];
  if (sexo === "masculino") return ["M"];
  return ["F", "M"];
}

export const rotuloDoSexo = (sexo: Sexo): string => (sexo === "F" ? "Feminino" : "Masculino");

/* --------------------------------------------------------------- faixa */

/** A faixa etária da tela e a do banco. `todas` cai na rotina (9 a 14). */
export type FaixaDaTela = "9-14" | "15-19" | "20-45" | "todas";
export type FaixaDoBanco = "9_14" | "15_19" | "20_45";

export function faixaDoBanco(faixa: FaixaDaTela): FaixaDoBanco {
  if (faixa === "15-19") return "15_19";
  if (faixa === "20-45") return "20_45";
  return "9_14";
}

/* ----------------------------------------------------------- anomalias */

export type TipoDeAnomalia =
  | "entrada-de-fora"
  | "denominador-suspeito"
  | "queda-abrupta"
  | "fonte-incompleta"
  | "duplicidade"
  | "dose-fora-de-faixa"
  | "sem-envio";

const TIPO_DE_ANOMALIA: Record<string, TipoDeAnomalia> = {
  ENTRADA_DE_FORA: "entrada-de-fora",
  DENOMINADOR_SUSPEITO: "denominador-suspeito",
  QUEDA_DE_REGISTRO: "queda-abrupta",
  FONTE_INCOMPLETA: "fonte-incompleta",
  SEM_ENVIO: "sem-envio",
  DUPLICIDADE: "duplicidade",
  DOSE_FORA_DE_FAIXA: "dose-fora-de-faixa",
};

/** Tipo desconhecido não some: vira `fonte-incompleta`, o mais conservador. */
export const tipoDaAnomalia = (tipo: string): TipoDeAnomalia =>
  TIPO_DE_ANOMALIA[tipo] ?? "fonte-incompleta";

export type Severidade = "informativo" | "atencao" | "elevado" | "critico";

const SEVERIDADE: Record<string, Severidade> = {
  critica: "critico",
  elevada: "elevado",
  atencao: "atencao",
  informativa: "informativo",
};

export const severidadeDaTela = (severidade: string): Severidade =>
  SEVERIDADE[severidade] ?? "informativo";

/* ------------------------------------------------------------ unidades */

export type TipoDeUnidade =
  | "ubs"
  | "posto"
  | "clinica"
  | "hospital"
  | "imunizacao"
  | "movel"
  | "apoio"
  | "outro";

/**
 * Os 35 tipos do CNES em sete famílias.
 *
 * A ordem das regras importa: `UNIDADE MOVEL` vem antes de qualquer outra
 * porque "móvel de urgência" é móvel antes de ser pronto-socorro. O texto
 * original vai junto na resposta (`kindLabel`), para a tradução ser conferível.
 */
export function tipoDaUnidade(tipoCnes: string | null): TipoDeUnidade {
  const t = (tipoCnes ?? "").toUpperCase();
  if (t.includes("UNIDADE MOVEL")) return "movel";
  if (t.includes("CENTRO DE SAUDE/UNIDADE BASICA")) return "ubs";
  if (t.includes("POSTO DE SAUDE")) return "posto";
  if (t.includes("CENTRO DE IMUNIZACAO")) return "imunizacao";
  if (t.includes("HOSPITAL") || t.includes("PRONTO") || t.includes("UNIDADE MISTA")) return "hospital";
  if (
    t.includes("CLINICA") ||
    t.includes("POLICLINICA") ||
    t.includes("CONSULTORIO") ||
    t.includes("FARMACIA")
  )
    return "clinica";
  if (
    t.includes("APOIO") ||
    t.includes("CENTRAL") ||
    t.includes("VIGILANCIA") ||
    t.includes("LABORATORIO")
  )
    return "apoio";
  return "outro";
}

/* ------------------------------------------------------------ utilidade */

/** Uma casa decimal — a precisão que a tela exibe. Nulo continua nulo. */
export function umaCasa(n: number | null | undefined): number | null {
  if (n === null || n === undefined || !Number.isFinite(n)) return null;
  return Math.round(n * 10) / 10;
}

/** O código IBGE como a tela o usa: texto de 7 dígitos, chave do GeoJSON. */
export const idDoMunicipio = (cod: number): string => String(cod);
