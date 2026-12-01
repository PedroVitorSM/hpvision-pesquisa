import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'

import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'
import { PageContextProvider } from '@/app/PageContextProvider'
import { TRANSITION } from '@/components/motion/tokens'
import { ApiError } from '@/services/apiClient'
import { PRECISA_DOS_MOCKS } from '@/services/environment'

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        /*
         * Cinco minutos, e não trinta segundos.
         *
         * Com o valor antigo, voltar a uma tela visitada há um minuto refazia
         * a consulta — e a cobertura de carregamento aparecia de novo, mesmo
         * com o dado já em mãos. Estes são indicadores epidemiológicos
         * agregados por mês: eles não mudam entre dois cliques.
         */
        staleTime: 5 * 60_000,
        gcTime: 30 * 60_000,
        refetchOnWindowFocus: false,
        refetchOnMount: false,
        /*
         * Erro de permissão ou de validação não se resolve repetindo — mas
         * falha de rede (status 0) e 404 sim: enquanto o Service Worker de
         * mocks ainda não está interceptando, a chamada cai no servidor de
         * arquivos e volta 404. Sem repetir, a tela ficava presa no erro.
         */
        retry: (failureCount, error) => {
          if (error instanceof ApiError) {
            const transient = error.status === 0 || error.status === 404
            if (!transient && error.status >= 400 && error.status < 500) return false
          }
          return failureCount < 3
        },
        retryDelay: (attempt) => Math.min(400 * 2 ** attempt, 3000),
      },
    },
  })
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(makeQueryClient)

  /*
   * Rede de segurança: se o worker de mocks ficar pronto depois do primeiro
   * render, as telas que já falharam refazem a consulta em vez de continuarem
   * presas no estado de erro.
   */
  useEffect(() => {
    /* `PRECISA_DOS_MOCKS` e não `isUsingMocks`: com os dois backends reais no ar
       não há handler nenhum para esperar, e este `import` sozinho traria de
       volta os 186 kB do MSW que o `main.tsx` acabou de deixar de baixar. */
    if (!PRECISA_DOS_MOCKS) return
    let dispose: (() => void) | undefined
    void import('@/mocks/browser').then(({ onMocksReady, mocksReady }) => {
      if (mocksReady()) return
      dispose = onMocksReady(() => {
        void queryClient.refetchQueries({ type: 'all' })
      })
    })
    return () => dispose?.()
  }, [queryClient])

  return (
    <QueryClientProvider client={queryClient}>
      {/*
        `reducedMotion="user"` desliga transform e opacidade automaticamente
        quando o sistema operacional pede menos movimento — a interface segue
        funcional, só para de se mexer (item 81).
      */}
      <MotionConfig reducedMotion="user" transition={TRANSITION}>
        <TooltipProvider delayDuration={200}>
          <PageContextProvider>
            {children}
            <Toaster />
          </PageContextProvider>
        </TooltipProvider>
      </MotionConfig>
    </QueryClientProvider>
  )
}
