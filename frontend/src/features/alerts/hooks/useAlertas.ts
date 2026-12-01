import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { alertService } from '@/services'
import { queryKeys } from '@/services/queryKeys'
import { isAfterClear, useAlertsStore } from '@/stores/alertsStore'

import type { Alert } from '@/types/domain'

export type FiltroAlerta = 'todos' | 'alta-prioridade' | 'nao-lidos' | 'resolvidos'

export const FILTROS: { value: FiltroAlerta; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'alta-prioridade', label: 'Alta prioridade' },
  { value: 'nao-lidos', label: 'Não lidos' },
  { value: 'resolvidos', label: 'Resolvidos' },
]

export function correspondeAoFiltro(alerta: Alert, filtro: FiltroAlerta): boolean {
  switch (filtro) {
    case 'alta-prioridade':
      return alerta.severity === 'critico' || alerta.severity === 'elevado'
    case 'nao-lidos':
      return !alerta.read
    case 'resolvidos':
      return alerta.resolved
    default:
      return true
  }
}

/**
 * A consulta dos alertas, a mesma no sino, no aviso lateral e na página.
 *
 * Sem lista de demonstração: a tabela só recebe alerta criado de verdade, e
 * mostrar fixture quando ela está vazia ensinava a ignorar a tela (e fazia o
 * aviso "limpo" voltar, porque a data da fixture andava com o relógio).
 * `refetchInterval` mantém a lista ao vivo enquanto a tela está aberta.
 */
export const CONSULTA_DE_ALERTAS = {
  queryKey: queryKeys.alerts(),
  queryFn: () => alertService.list(),
  staleTime: 30_000,
  refetchInterval: 60_000,
}

/**
 * Alertas, o filtro escolhido e o "limpar" (que é local: esconde os avisos
 * anteriores ao clique, sem apagar nada no servidor).
 */
export function useAlertas() {
  const consulta = useQuery(CONSULTA_DE_ALERTAS)
  const [filtro, setFiltro] = useState<FiltroAlerta>('todos')
  const clearedAt = useAlertsStore((state) => state.clearedAt)
  const limpar = useAlertsStore((state) => state.clear)
  const restaurar = useAlertsStore((state) => state.restore)

  const lista = consulta.data ?? []
  const vigentes = lista.filter((a) => isAfterClear(a.createdAt, clearedAt))

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Alertas epidemiológicos',
    snapshot: { total: vigentes.length, filtro },
  })

  return {
    ...consulta,
    filtro,
    setFiltro,
    vigentes,
    filtrados: vigentes.filter((a) => correspondeAoFiltro(a, filtro)),
    contagem: (f: FiltroAlerta) => vigentes.filter((a) => correspondeAoFiltro(a, f)).length,
    foramLimpos: clearedAt !== null && vigentes.length === 0,
    limpar,
    restaurar,
  }
}

/**
 * Marcar como lidos: grava no servidor, por pessoa (`alertas_lidos`). É diferente de limpar,
 * que só esconde da tela: um alerta lido continua na lista, sem o ponto de "não lido" e sem
 * voltar a saltar como aviso.
 */
export function useMarcarTodosLidos() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => alertService.marcarTodosLidos(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.alerts() })
      toast.success('Todos os alertas foram marcados como lidos.')
    },
    onError: () => toast.error('Não foi possível marcar os alertas como lidos.'),
  })
}
