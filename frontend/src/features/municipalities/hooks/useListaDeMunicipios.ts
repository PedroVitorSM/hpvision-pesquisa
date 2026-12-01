import { useState } from 'react'
import { useSearchParams } from 'react-router'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { useMunicipalities } from '@/features/municipalities/api'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import type { MunicipalityListParams } from '@/services'

export type OrdemDaLista = NonNullable<MunicipalityListParams['sort']>

export const OPCOES_DE_ORDENACAO: { value: OrdemDaLista; label: string }[] = [
  { value: 'maior-cobertura', label: 'Maior cobertura' },
  { value: 'menor-cobertura', label: 'Menor cobertura' },
  { value: 'maior-risco', label: 'Maior risco' },
  { value: 'maior-queda', label: 'Maior queda' },
  { value: 'maior-crescimento', label: 'Maior crescimento' },
]

const POR_PAGINA = 20

/**
 * Busca (com espera de 300 ms), ordem (na URL, `?ordem=`) e página. O estado
 * inicial (busca vazia, `menor-cobertura`, página 1, 20 por página) está
 * espelhado em `app/warmup.ts`.
 */
export function useListaDeMunicipios() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [busca, setBuscaCrua] = useState('')
  const [pagina, setPagina] = useState(1)
  const termo = useDebouncedValue(busca, 300)
  const ordem = (searchParams.get('ordem') as OrdemDaLista | null) ?? 'menor-cobertura'

  const consulta = useMunicipalities({
    search: termo,
    sort: ordem,
    page: pagina,
    pageSize: POR_PAGINA,
  })
  const resultado = consulta.data

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Lista de municípios',
    snapshot: { ordenacao: ordem, busca: termo || null, total: resultado?.total ?? null },
  })

  return {
    ...consulta,
    busca,
    setBusca: (valor: string) => {
      setBuscaCrua(valor)
      setPagina(1)
    },
    ordem,
    setOrdem: (valor: string) => {
      setSearchParams({ ordem: valor })
      setPagina(1)
    },
    pagina,
    setPagina,
    totalDePaginas: resultado ? Math.max(1, Math.ceil(resultado.total / resultado.pageSize)) : 1,
  }
}
