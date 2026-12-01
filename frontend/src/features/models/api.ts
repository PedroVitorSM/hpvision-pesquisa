import { useQuery } from '@tanstack/react-query'

import { modelService } from '@/services'
import { queryKeys } from '@/services/queryKeys'

/**
 * Consultas de modelo — `useModels-C7YuvG72` do gabarito.
 *
 * Duas consultas separadas porque são duas telas (`/modelos` e
 * `/modelos/experimentos`) e dois tamanhos de resposta: o modelo ativo é um
 * objeto único, o histórico de execuções é uma lista que cresce. Compartilhar a
 * chave faria cada tela invalidar o cache da outra à toa.
 */
export function useModel() {
  return useQuery({
    queryKey: queryKeys.model(),
    queryFn: modelService.active,
  })
}

export function useExperiments() {
  return useQuery({
    queryKey: queryKeys.experiments(),
    queryFn: modelService.experiments,
  })
}
