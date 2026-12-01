import { useLocation } from 'react-router'

import { Link } from '@/components/ui/link'
import { abasDaSecao, secaoDaRota } from '@/constants/navigation'
import type { NavItem } from '@/constants/navigation'
import { useAuthStore } from '@/stores/authStore'
import { cn } from '@/utils/cn'

/**
 * As abas da seção atual: as telas que o menu lateral unificou numa entrada só.
 * Some quando a seção tem uma tela só (ou o papel alcança apenas uma). O mesmo
 * caminho vale para a aba e para o detalhe dela (`/municipios/123` fica em
 * "Municípios"), pelo prefixo mais longo.
 */
export function AbasDaSecao() {
  const can = useAuthStore((state) => state.can)
  const { pathname } = useLocation()
  const secao = secaoDaRota(pathname)
  if (!secao) return null

  const abas = abasDaSecao(secao, can)
  if (abas.length < 2) return null

  const ativa = abas.reduce<NavItem | undefined>(
    (melhor, aba) =>
      (pathname === aba.to || pathname.startsWith(`${aba.to}/`)) &&
      aba.to.length > (melhor?.to.length ?? 0)
        ? aba
        : melhor,
    undefined,
  )

  return (
    <nav
      aria-label={`Telas de ${secao.label}`}
      data-print-hidden
      className="hpv-scroll-hidden -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 py-1 sm:mb-5"
    >
      {abas.map((aba) => {
        const ehAtiva = aba.to === ativa?.to
        return (
          <Link
            key={aba.to}
            to={aba.to}
            aria-current={ehAtiva ? 'page' : undefined}
            className={cn(
              'shadow-card shrink-0 rounded-full px-3 py-1.5 text-[13px] font-medium transition-[background-color,color,transform] duration-200 hover:-translate-y-0.5 sm:px-4 sm:py-2 sm:text-sm',
              ehAtiva
                ? 'bg-foreground text-background'
                : 'bg-surface text-foreground-secondary hover:text-foreground',
            )}
          >
            {aba.curto ?? aba.label}
          </Link>
        )
      })}
    </nav>
  )
}
