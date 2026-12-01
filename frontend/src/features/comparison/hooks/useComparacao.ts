import { useEffect, useRef, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { useMunicipalities } from '@/features/municipalities/api'
import { useAppliedFilters } from '@/hooks/useGlobalFilters'
import { municipalityService } from '@/services'
import { queryKeys } from '@/services/queryKeys'

import type { MunicipalityDetail } from '@/types/domain'

export const LIMITE_MUNICIPIOS = 5

/** Os municípios em comparação (na URL, `?municipios=a,b`) e a ficha de cada um. */
export function useComparacao() {
  const [searchParams, setSearchParams] = useSearchParams()
  const filtros = useAppliedFilters()
  const [ids, setIds] = useState<string[]>(() =>
    (searchParams.get('municipios') ?? '').split(',').filter(Boolean).slice(0, LIMITE_MUNICIPIOS),
  )

  useEffect(() => {
    setSearchParams(ids.length ? { municipios: ids.join(',') } : {}, { replace: true })
  }, [ids, setSearchParams])

  /*
   * A página não abre vazia: sem municípios na URL, parte dos três de MENOR cobertura do
   * recorte (dado real da base), e a pessoa troca à vontade. Só acontece uma vez; se ela
   * remover todos, a escolha dela vale.
   */
  const comecouVazia = useRef(ids.length === 0)
  const [sugerido, setSugerido] = useState(false)
  const sugestao = useMunicipalities({ sort: 'menor-cobertura', page: 1, pageSize: 3 })
  useEffect(() => {
    if (!comecouVazia.current || !sugestao.data?.items?.length) return
    comecouVazia.current = false
    setIds(sugestao.data.items.slice(0, 3).map((item) => item.id))
    setSugerido(true)
  }, [sugestao.data])

  const consultas = useQueries({
    queries: ids.map((id) => ({
      queryKey: queryKeys.municipality(id, filtros),
      queryFn: () => municipalityService.detail(id, filtros),
    })),
  })

  const municipios = consultas.map((c) => c.data).filter((m): m is MunicipalityDetail => Boolean(m))
  const falhas = consultas.filter((c) => c.isError)

  useRegisterPageContext({
    kind: 'comparacao',
    label: municipios.length
      ? `Comparação: ${municipios.map((m) => m.name).join(', ')}`
      : 'Comparação de municípios',
    snapshot: {
      municipios: municipios.map((m) => ({
        nome: m.name,
        cobertura: m.coverage,
        predicao: m.prediction,
      })),
    },
  })

  return {
    ids,
    /** Verdadeiro quando a lista veio da sugestão automática (menor cobertura), não de escolha. */
    sugerido,
    municipios,
    carregando: consultas.some((c) => c.isPending),
    falhas: falhas.length,
    erro: falhas[0]?.error,
    tentarDeNovo: () => falhas.forEach((c) => void c.refetch()),
    /* A cor acompanha o território (a posição em `ids`), não a ordem de chegada. */
    corDe: (id: string) => ids.indexOf(id),
    adicionar: (id: string | null) => {
      if (!id || ids.includes(id) || ids.length >= LIMITE_MUNICIPIOS) return
      setIds([...ids, id])
    },
    remover: (id: string) => setIds(ids.filter((item) => item !== id)),
    periodo: `${municipios[0]?.coverageHistory[0]?.year ?? '—'} – ${municipios[0]?.coverageHistory.at(-1)?.year ?? '—'}`,
  }
}
