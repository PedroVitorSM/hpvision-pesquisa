import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router'

import { Logo } from '@/components/layout/Logo'
import { NavLink } from '@/components/ui/link'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet'
import { NAV_ACCOUNT, NAV_GROUPS } from '@/constants/navigation'
import { useAuthStore } from '@/stores/authStore'
import { cn } from '@/utils/cn'

/**
 * Menu do celular: o mesmo menu do computador, numa gaveta à esquerda aberta pelo hambúrguer.
 * Todos os módulos, agrupados como na lateral do PC; tocar num leva à tela e fecha a gaveta.
 */
export function MenuHamburguer() {
  const [aberto, setAberto] = useState(false)
  const { pathname } = useLocation()
  const can = useAuthStore((s) => s.can)
  const grupos = [...NAV_GROUPS, { label: 'Assistente e conta', items: NAV_ACCOUNT }]
    .map((g) => ({ ...g, items: g.items.filter((i) => can(i.permission)) }))
    .filter((g) => g.items.length > 0)
  const ativo = (to: string) => pathname === to || pathname.startsWith(`${to}/`)

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-label="Abrir o menu"
        aria-expanded={aberto}
        data-print-hidden
        data-passeio="menu"
        className="text-foreground bg-surface shadow-card flex size-9 shrink-0 items-center justify-center rounded-full"
      >
        <Menu className="size-4" aria-hidden="true" />
      </button>
      <Sheet open={aberto} onOpenChange={setAberto}>
        <SheetContent side="left" className="w-[min(20rem,88vw)] gap-0 p-0" showCloseButton={false}>
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Todas as telas do HPVISION</SheetDescription>
          <div className="flex items-center justify-between px-4 py-3">
            <Logo simboloClassName="size-7" nomeClassName="text-body" />
            <SheetClose
              aria-label="Fechar o menu"
              className="text-foreground-secondary hover:text-foreground flex size-9 items-center justify-center rounded-full"
            >
              <X className="size-4" aria-hidden="true" />
            </SheetClose>
          </div>
          <nav
            aria-label="Navegação principal"
            className="hpv-scroll-hidden min-h-0 flex-1 space-y-4 overflow-y-auto px-3 pb-6"
          >
            {grupos.map((g) => (
              <div key={g.label}>
                <p className="text-foreground-muted px-2 pb-1 text-[11px] font-semibold tracking-wide uppercase">
                  {g.label}
                </p>
                <ul className="space-y-0.5">
                  {g.items.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        onClick={() => setAberto(false)}
                        aria-current={ativo(item.to) ? 'page' : undefined}
                        className={cn(
                          'flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors',
                          ativo(item.to)
                            ? 'bg-foreground text-background'
                            : 'text-foreground-secondary hover:bg-surface-alt hover:text-foreground',
                        )}
                      >
                        <item.icon className="size-[18px] shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </SheetContent>
      </Sheet>
    </>
  )
}
