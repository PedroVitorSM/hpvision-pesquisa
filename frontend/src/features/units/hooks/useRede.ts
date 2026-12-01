import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { healthUnitService } from '@/services'
import { queryKeys } from '@/services/queryKeys'
import { useFilterStore } from '@/stores/filterStore'

import type { HealthUnit } from '@/types/domain'

const POR_PAGINA = 50
export type Situacao = 'todas' | HealthUnit['status']

/** Filtra por situação e por termo (nome da unidade ou município, sem diferenciar maiúsculas). */
export function filtrarUnidades(unidades: HealthUnit[], situacao: Situacao, busca: string) {
  const termo = busca.trim().toLowerCase()
  return unidades.filter(
    (u) =>
      (situacao === 'todas' || u.status === situacao) &&
      (!termo ||
        u.name.toLowerCase().includes(termo) ||
        u.municipalityLabel.toLowerCase().includes(termo)),
  )
}

/** A rede de unidades com recorte por situação, busca e páginas de 50. */
export function useRede() {
  const filtros = useFilterStore((s) => s.applied)
  const consulta = useQuery({
    queryKey: queryKeys.healthUnits(filtros),
    queryFn: () => healthUnitService.overview(filtros),
  })
  const [busca, setBusca] = useState('')
  const [situacao, setSituacao] = useState<Situacao>('todas')
  const [pagina, setPagina] = useState(1)

  const todas = consulta.data?.units ?? []
  const filtradas = filtrarUnidades(todas, situacao, busca)
  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA))
  const atual = Math.min(pagina, totalPaginas)

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Rede de unidades de vacinação',
    snapshot: {
      ativas: consulta.data?.active ?? null,
      semRegistro: consulta.data?.withoutRecords ?? null,
    },
  })

  return {
    ...consulta,
    busca,
    setBusca: (v: string) => {
      setBusca(v)
      setPagina(1)
    },
    situacao,
    setSituacao: (s: Situacao) => {
      setSituacao(s)
      setPagina(1)
    },
    quantas: (s: Situacao) =>
      s === 'todas' ? todas.length : todas.filter((u) => u.status === s).length,
    filtradas,
    atual,
    totalPaginas,
    inicio: (atual - 1) * POR_PAGINA,
    daPagina: filtradas.slice((atual - 1) * POR_PAGINA, atual * POR_PAGINA),
    anterior: () => setPagina(Math.max(1, atual - 1)),
    proxima: () => setPagina(Math.min(totalPaginas, atual + 1)),
  }
}
