import { useQuery } from '@tanstack/react-query'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { useAppliedFilters } from '@/hooks/useGlobalFilters'
import { cohortService } from '@/services'
import { queryKeys } from '@/services/queryKeys'

import type { Cohort } from '@/types/domain'

/** Coortes no recorte aplicado e o que a tela deriva delas (sem inventar ausentes). */
export function useCoortes() {
  const filtros = useAppliedFilters()
  const consulta = useQuery({
    queryKey: queryKeys.cohorts(filtros),
    queryFn: () => cohortService.overview(filtros),
  })
  const coortes = consulta.data?.cohorts ?? []
  const emVacinacao = coortes.filter((c) => c.status === 'em-vacinacao')
  /* A coorte com o menor esquema completo entre as que TÊM o dado. */
  const esquemaDe = (c: Cohort) => c.completeSchedule ?? c.secondDose
  const menorEsquema = coortes.reduce<Cohort | null>(
    (menor, atual) =>
      esquemaDe(atual) != null && (menor === null || esquemaDe(atual)! < esquemaDe(menor)!)
        ? atual
        : menor,
    null,
  )

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Coortes de nascimento',
    snapshot: { coortes: consulta.data?.cohorts.length ?? null, emVacinacao: emVacinacao.length },
  })

  return {
    ...consulta,
    coortes,
    emVacinacao,
    menorEsquema,
    populacaoSomada: coortes.length
      ? coortes.reduce((soma, c) => soma + c.targetPopulation, 0)
      : null,
  }
}

/** Um rótulo só para a situação, na tabela e na ficha. */
export const rotuloDaSituacao = (status: Cohort['status']) =>
  status === 'em-vacinacao' ? 'Em vacinação' : 'Fora da faixa'
