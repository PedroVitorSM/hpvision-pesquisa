import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'

import { Link } from '@/components/ui/link'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { NAV_SECOES, abasDaSecao, secaoDaRota } from '@/constants/navigation'
import { useAuthStore } from '@/stores/authStore'
import { cn } from '@/utils/cn'

/**
 * Navegação da pílula lateral: uma entrada por SEÇÃO (as telas unificadas),
 * só com o ícone; o nome e o que a seção reúne aparecem na dica. O link leva à
 * primeira tela da seção que o papel alcança, e as demais são as abas no topo
 * do conteúdo (`AbasDaSecao`). Seções sem nenhuma tela permitida não aparecem.
 */
export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const can = useAuthStore((state) => state.can)
  const { pathname } = useLocation()
  const navRef = useRef<HTMLElement | null>(null)
  const atual = secaoDaRota(pathname)

  const secoes = NAV_SECOES.map((secao) => ({ secao, abas: abasDaSecao(secao, can) })).filter(
    ({ abas }) => abas.length > 0,
  )

  useEffect(() => {
    const quadro = requestAnimationFrame(() => {
      navRef.current
        ?.querySelector('a[aria-current="page"]')
        ?.scrollIntoView({ block: 'nearest', behavior: 'auto' })
    })
    return () => cancelAnimationFrame(quadro)
  }, [pathname])

  return (
    <nav
      aria-label="Navegação principal"
      ref={navRef}
      className="hpv-scroll-hidden flex min-h-0 flex-1 flex-col items-center gap-2 overflow-y-auto px-3 py-2"
    >
      {secoes.map(({ secao, abas }) => {
        const ativo = atual?.label === secao.label
        const Icone = secao.icon
        return (
          <Tooltip key={secao.label}>
            <TooltipTrigger asChild>
              <Link
                to={abas[0]?.to ?? secao.rotas[0] ?? '/dashboard'}
                onClick={() => onNavigate?.()}
                aria-label={secao.label}
                aria-current={ativo ? 'page' : undefined}
                className={cn(
                  'relative flex size-11 shrink-0 items-center justify-center rounded-full',
                  'transition-[background-color,color,transform] duration-200 ease-out hover:scale-105 active:scale-95',
                  ativo
                    ? 'bg-foreground text-background'
                    : 'text-foreground-secondary hover:bg-accent hover:text-foreground',
                )}
              >
                <Icone className="size-[18px]" />
              </Link>
            </TooltipTrigger>
            <TooltipContent side="right">
              <span className="block max-w-64">
                <span className="block font-semibold">{secao.label}</span>
                <span className="text-foreground-secondary block font-normal">{secao.hint}</span>
              </span>
            </TooltipContent>
          </Tooltip>
        )
      })}
    </nav>
  )
}
