import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

import type { AnalysisContext } from '@/features/assistant/types'

interface PageContextValue {
  pageContext: AnalysisContext | null
  setPageContext: (context: AnalysisContext | null) => void
}

const PageContextContext = createContext<PageContextValue | null>(null)

/**
 * Guarda o contexto da tela atual (item 46). Cada página publica o seu; o
 * Assistente lê daqui para mostrar "Contexto atual" e para decidir o que
 * acompanha a pergunta.
 */
export function PageContextProvider({ children }: { children: ReactNode }) {
  const [pageContext, setPageContext] = useState<AnalysisContext | null>(null)
  const value = useMemo(() => ({ pageContext, setPageContext }), [pageContext])

  return <PageContextContext.Provider value={value}>{children}</PageContextContext.Provider>
}

export function usePageContext(): AnalysisContext | null {
  return useContext(PageContextContext)?.pageContext ?? null
}

/**
 * Publica o contexto desta página enquanto ela estiver montada e o retira ao
 * desmontar — assim o Assistente nunca mostra o contexto de uma tela anterior.
 *
 * O objeto é serializado na comparação para que a página possa passar um
 * literal inline sem provocar re-render em laço.
 */
export function useRegisterPageContext(context: AnalysisContext | null): void {
  const ctx = useContext(PageContextContext)
  const setPageContext = ctx?.setPageContext
  const serialized = context ? JSON.stringify(context) : null

  const apply = useCallback(
    (value: AnalysisContext | null) => setPageContext?.(value),
    [setPageContext],
  )

  useEffect(() => {
    apply(serialized ? (JSON.parse(serialized) as AnalysisContext) : null)
    return () => apply(null)
  }, [apply, serialized])
}
