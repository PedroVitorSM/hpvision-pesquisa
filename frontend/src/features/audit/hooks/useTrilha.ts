import { useState } from 'react'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { useAudit } from '@/features/audit/api'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'

import type { AuditEntry } from '@/types/operations'

export type Resultado = AuditEntry['result']
export const RESULTADOS: Resultado[] = ['sucesso', 'negado', 'erro']

/** Um dia da trilha: a chave AAAA-MM-DD local e os registros dele, do mais novo ao mais antigo. */
export interface DiaDaTrilha {
  dia: string
  registros: AuditEntry[]
}

const chaveDoDia = (iso: string) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Agrupa por dia local, mais recente primeiro. */
export function porDia(linhas: AuditEntry[]): DiaDaTrilha[] {
  const ordenadas = [...linhas].sort((a, b) => b.at.localeCompare(a.at))
  const dias = new Map<string, AuditEntry[]>()
  for (const l of ordenadas) {
    const k = chaveDoDia(l.at)
    dias.set(k, [...(dias.get(k) ?? []), l])
  }
  return [...dias].map(([dia, registros]) => ({ dia, registros }))
}

/** Filtros da trilha (texto com espera de 300 ms) e a contagem por resultado do que a busca devolveu. */
export function useTrilha() {
  const [usuario, setUsuario] = useState('')
  const [acao, setAcao] = useState('')
  const [resultado, setResultado] = useState<'todos' | Resultado>('todos')
  const filtros = {
    usuario: useDebouncedValue(usuario, 300),
    acao: useDebouncedValue(acao, 300),
    resultado,
  }

  const consulta = useAudit(filtros)
  const linhas = consulta.data ?? []

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Auditoria de acessos',
    snapshot: { registros: consulta.data?.length ?? null, filtros },
  })

  return {
    ...consulta,
    linhas,
    /** `null` enquanto não há resposta: nada de zero antes da hora. */
    contagem: consulta.data
      ? (Object.fromEntries(
          RESULTADOS.map((r) => [r, linhas.filter((l) => l.result === r).length]),
        ) as Record<Resultado, number>)
      : null,
    filtrosAtivos: [usuario.trim(), acao.trim(), resultado !== 'todos' ? resultado : ''].filter(
      Boolean,
    ).length,
    usuario,
    setUsuario,
    acao,
    setAcao,
    resultado,
    setResultado,
    limpar: () => {
      setUsuario('')
      setAcao('')
      setResultado('todos')
    },
  }
}
