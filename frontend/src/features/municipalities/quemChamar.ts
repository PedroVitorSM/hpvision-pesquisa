import type { HealthUnit, VaccinationGap } from '@/types/domain'

/** Uma linha da lista: o município, quanto falta nele e as unidades que vacinam lá. */
export interface LinhaDeChamada {
  lacuna: VaccinationGap
  /** Cobertura do recorte: vacinados sobre a população-alvo; `null` sem população. */
  cobertura: number | null
  ativas: HealthUnit[]
  semRegistro: HealthUnit[]
  /** A rede de unidades da API cobre a UF deste município? Sem cobertura, zero unidades é falta de dado. */
  redeCobre: boolean
}

/* Os dois primeiros dígitos do código IBGE do município são a UF. */
const ufDoCodigo = (id: string) => id.slice(0, 2)

/**
 * Junta a lacuna por município (`/api/lacuna`) com a rede de unidades
 * (`/api/unidades`), maior lacuna primeiro. Município indeterminado vai para o
 * fim, sem virar zero. A lacuna é do MUNICÍPIO: a API não a reparte por unidade.
 */
export function montarListaDeChamada(
  lacunas: VaccinationGap[],
  unidades: HealthUnit[],
): LinhaDeChamada[] {
  const porMunicipio = new Map<string, HealthUnit[]>()
  const ufsDaRede = new Set(unidades.map((u) => ufDoCodigo(u.municipalityId)))
  for (const u of unidades) {
    const lista = porMunicipio.get(u.municipalityId) ?? []
    lista.push(u)
    porMunicipio.set(u.municipalityId, lista)
  }
  return lacunas
    .map((lacuna) => {
      const daqui = (porMunicipio.get(lacuna.municipalityId) ?? []).toSorted(
        (a, b) => b.dosesInPeriod - a.dosesInPeriod,
      )
      return {
        lacuna,
        cobertura: lacuna.popAlvo > 0 ? (lacuna.vacinados / lacuna.popAlvo) * 100 : null,
        ativas: daqui.filter((u) => u.status === 'ativa'),
        semRegistro: daqui.filter((u) => u.status === 'sem-registro'),
        redeCobre: ufsDaRede.has(ufDoCodigo(lacuna.municipalityId)),
      }
    })
    .toSorted((a, b) => (b.lacuna.faltam ?? -1) - (a.lacuna.faltam ?? -1))
}

/** Prioridade de quem chamar primeiro. Limites em pessoas; ver docs/PRIORIDADE-DE-CHAMADA.md. */
export const LIMITE_PRIORIDADE_ALTA = 10_000
export const LIMITE_PRIORIDADE_MEDIA = 1_000

export type Prioridade = 'alta' | 'media' | 'baixa'

/**
 * Alta ou média: faltam pelo menos o limite E a cobertura está abaixo da meta.
 * Sem dado de cobertura ou de faltantes, a linha fica como baixa (não se inventa prioridade).
 */
export function prioridadeDaLinha(
  cobertura: number | null,
  faltam: number | null,
  meta: number,
): Prioridade {
  if (cobertura === null || faltam === null || cobertura >= meta) return 'baixa'
  if (faltam >= LIMITE_PRIORIDADE_ALTA) return 'alta'
  if (faltam >= LIMITE_PRIORIDADE_MEDIA) return 'media'
  return 'baixa'
}
