import { SidebarNav } from '@/components/layout/SidebarNav'

/**
 * Navegação principal do HPVISION — a pílula escura do shot Kitto: só ícones,
 * o item ativo é um círculo claro e o nome de cada tela aparece na dica.
 * A logo fica fora dela, no círculo logo acima (`AppLayout`).
 */
export function Sidebar() {
  return (
    <aside
      data-print-hidden
      data-passeio="menu"
      className="bg-float border-border text-foreground shadow-card relative z-40 flex min-h-0 w-[72px] flex-1 shrink-0 flex-col overflow-hidden rounded-[2.25rem] border py-3"
    >
      <SidebarNav />
    </aside>
  )
}
