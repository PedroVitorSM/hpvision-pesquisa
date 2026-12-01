import { useQuery } from '@tanstack/react-query'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { useAppliedFilters } from '@/hooks/useGlobalFilters'
import { doseService } from '@/services'
import { queryKeys } from '@/services/queryKeys'

/** Doses no recorte aplicado; registra o contexto da tela para a Nira. */
export function useDoses() {
  const filtros = useAppliedFilters()
  const consulta = useQuery({
    queryKey: queryKeys.doses(filtros),
    queryFn: () => doseService.overview(filtros),
  })
  useRegisterPageContext({
    kind: 'pagina',
    label: 'Doses e esquema vacinal',
    snapshot: {
      primeiraDose: consulta.data?.firstDose ?? null,
      abandono: consulta.data?.dropout ?? null,
    },
  })
  return consulta
}
