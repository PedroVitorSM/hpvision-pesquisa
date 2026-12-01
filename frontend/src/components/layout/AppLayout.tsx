import { Anchor } from '@/components/ui/link'
import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router'

import { useRouteMeta } from '@/app/routeMeta'
import { AlertaToastLateral } from '@/components/layout/AlertaToastLateral'
import { AbaDaIris, AbaDeVoltaDaIris, lembrarOrigemDaIris } from '@/components/layout/AbaDaIris'
import { AbasDaSecao } from '@/components/layout/AbasDaSecao'
import { NovoUsuarioGlobal } from '@/components/layout/NovoUsuarioGlobal'
import { FiltrosGlobaisSheet } from '@/components/layout/GlobalFilters'
import { Header } from '@/components/layout/Header'
import { Logo } from '@/components/layout/Logo'
import { NavLink } from '@/components/ui/link'
import { Preloader } from '@/components/layout/Preloader'
import { Sidebar } from '@/components/layout/Sidebar'
import { PageTransition } from '@/components/motion'
import { ConviteDoPasseio } from '@/features/passeio/ConviteDoPasseio'
import { Passeio } from '@/features/passeio/Passeio'
import { useMediaQuery } from '@/hooks/useIsMobile'
import { useUIStore } from '@/stores/uiStore'
import { cn } from '@/utils/cn'

/**
 * Casca das telas autenticadas.
 *
 * Nas telas analíticas comuns, exibe Sidebar (desktop) ou o menu hambúrguer (celular) e Header.
 * Quando o usuário entra na página dedicada da **Nira** (`/iris`), renderiza
 * uma página de tela cheia exclusiva para a IA — sem barra lateral, sem menu inferior
 * e sem botão flutuante.
 */
export function AppLayout() {
  const { meta } = useRouteMeta()
  const { pathname, search } = useLocation()
  const density = useUIStore((state) => state.density)
  const emCelular = useMediaQuery('(max-width: 1023px)')
  const conteudoRef = useRef<HTMLElement>(null)
  const ehPaginaIris = pathname === '/iris' || pathname.startsWith('/iris/')

  /* Por onde quer que se entre na Nira, a seta de voltar leva à última tela fora dela. */
  useEffect(() => {
    if (!ehPaginaIris) lembrarOrigemDaIris(pathname + search)
  }, [ehPaginaIris, pathname, search])

  useEffect(() => {
    if (conteudoRef.current) conteudoRef.current.scrollTop = 0
  }, [pathname])

  /* A Nira abre inteira, sem o menu do sistema; a aba da borda e o botão do cabeçalho levam de volta. */
  if (ehPaginaIris) {
    return (
      <div className="bg-background fixed inset-0 flex flex-col overflow-clip">
        <main id="conteudo-principal" tabIndex={-1} className="min-h-0 flex-1 overflow-hidden">
          <Outlet />
        </main>
        <AbaDeVoltaDaIris />
        <Passeio />
        <Preloader iris />
      </div>
    )
  }

  return (
    <div className="bg-background fixed inset-0 flex overflow-clip lg:gap-3 lg:p-3">
      <Anchor
        href="#conteudo-principal"
        className="focus:bg-surface focus:text-body-sm focus:shadow-raised sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-full focus:px-4 focus:py-2"
      >
        Pular para o conteúdo
      </Anchor>

      {emCelular ? null : (
        <div className="flex w-[72px] shrink-0 flex-col gap-3">
          <NavLink
            to="/dashboard"
            aria-label="HPVISION — ir para a Dashboard"
            className="bg-float border-border shadow-card flex size-[72px] shrink-0 items-center justify-center rounded-full"
          >
            <Logo collapsed simboloClassName="size-9" />
          </NavLink>
          <Sidebar />
        </div>
      )}

      <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-clip">
        <Header />
        <main
          id="conteudo-principal"
          ref={conteudoRef}
          data-density={density}
          tabIndex={-1}
          className={cn(
            'hpv-workspace min-h-0 flex-1',
            ehPaginaIris
              ? 'overflow-hidden px-2 pb-2 sm:px-4 xl:px-6'
              : cn(
                  'hpv-scroll-hidden overflow-x-clip overflow-y-auto px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-6 lg:pb-10 xl:px-8',
                  density === 'compacta' ? 'pt-2 sm:pt-3' : 'pt-3 sm:pt-4',
                ),
          )}
        >
          {meta?.telaCheia || ehPaginaIris ? null : <AbasDaSecao />}
          {ehPaginaIris ? (
            <Outlet />
          ) : (
            <PageTransition routeKey={pathname} telaCheia={meta?.telaCheia ?? false}>
              <Outlet />
            </PageTransition>
          )}
        </main>
      </div>

      {ehPaginaIris ? null : <AbaDaIris />}

      <FiltrosGlobaisSheet />
      <NovoUsuarioGlobal />
      <Passeio />
      <ConviteDoPasseio />
      {pathname !== '/alertas' ? <AlertaToastLateral /> : null}

      <Preloader />
    </div>
  )
}
