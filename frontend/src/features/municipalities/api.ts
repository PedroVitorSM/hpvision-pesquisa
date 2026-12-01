import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { useAppliedFilters } from '@/hooks/useGlobalFilters'
import { municipalityService, type MunicipalityListParams } from '@/services'
import { queryKeys } from '@/services/queryKeys'

/** Lista paginada no recorte aplicado — `Qd` do gabarito. */
export function useMunicipalities(params: MunicipalityListParams) {
  const filtros = useAppliedFilters()
  return useQuery({
    queryKey: queryKeys.municipalities(filtros, params),
    queryFn: () => municipalityService.list(filtros, params),
    placeholderData: keepPreviousData,
  })
}

/** Ficha completa de um município no recorte aplicado — `hn` do gabarito. */
export function useMunicipality(id: string | undefined) {
  const filtros = useAppliedFilters()
  return useQuery({
    queryKey: queryKeys.municipality(id ?? '', filtros),
    queryFn: () => municipalityService.detail(id!, filtros),
    enabled: Boolean(id),
  })
}

/**
 * Lista para os seletores de município — `ef` do gabarito.
 *
 * Mantém a lista anterior enquanto a nova chega, para o seletor não piscar a
 * cada letra.
 */
export function useMunicipalitySelection(termo: string, uf: string | null, ativo = true) {
  return useQuery({
    queryKey: queryKeys.municipalitySelection(termo, uf),
    queryFn: () => municipalityService.listaParaSelecao(termo, uf),
    enabled: ativo,
    staleTime: 300_000,
    placeholderData: (anterior) => anterior,
  })
}

/**
 * Busca a lista completa no ocioso — `tf` do gabarito.
 *
 * O filtro global abre com o seletor de município; com a lista já no cache, a
 * primeira abertura não espera a rede.
 */
export function useAquecerSelecaoDeMunicipios() {
  const [ocioso, setOcioso] = useState(false)

  useEffect(() => {
    const janela = window as Window & typeof globalThis
    if (janela.requestIdleCallback) {
      const pedido = janela.requestIdleCallback(() => setOcioso(true), { timeout: 4000 })
      return () => janela.cancelIdleCallback?.(pedido)
    }
    const espera = window.setTimeout(() => setOcioso(true), 2000)
    return () => window.clearTimeout(espera)
  }, [])

  return useMunicipalitySelection('', null, ocioso)
}
