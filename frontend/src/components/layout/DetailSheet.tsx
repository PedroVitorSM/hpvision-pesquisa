import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { useCamadaEmFolha } from '@/hooks/useIsMobile'
import { cn } from '@/utils/cn'
import { FileText } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { useNavigate } from 'react-router'

import { Button } from '@/components/ui/button'
import { gerarRelatorio } from '@/hooks/useGerarRelatorio'

/**
 * Detalhe de uma linha — `DetailSheet-BQe_YqdQ` do gabarito.
 *
 * Duas formas a partir do MESMO conteúdo: no aparelho estreito sobe de baixo,
 * no largo entra pela direita. Escolher isso aqui, e não em cada tela, é o que
 * garante que clicar em "Ver detalhes" se comporte igual em Campanhas, Alertas,
 * Auditoria e Relatórios.
 *
 * O `badge` fica posicionado de forma absoluta porque ele é a única peça que não
 * pertence ao fluxo do cabeçalho — é um selo colado no canto, à direita do título
 * na lateral e à direita do alinhamento central na folha de baixo.
 *
 * O corpo é um `<dl>` rolável: cada par do detalhe é um `dt`/`dd` irmão direto,
 * e quem usa o componente monta a lista com `DetailSheetItem`.
 */
interface DetailSheetProps {
  open: boolean
  onOpenChange: (aberto: boolean) => void
  title: ReactNode
  description?: ReactNode
  badge?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
}

export function DetailSheet({
  open,
  onOpenChange,
  title,
  description,
  badge,
  actions,
  children,
  className,
}: DetailSheetProps) {
  const emFolha = useCamadaEmFolha()
  const lista = useRef<HTMLDListElement>(null)
  const navegar = useNavigate()

  /** O relatório da ficha é o que ela mostra: cada par rótulo/valor vira uma linha. */
  const gerar = () => {
    const dl = lista.current
    if (!dl) return
    const limpo = (t: string | null | undefined) => (t ?? '').replace(/\s+/g, ' ').trim()
    const linhas = Array.from(dl.querySelectorAll('dt')).map((dt) => [
      limpo(dt.textContent),
      limpo(dt.nextElementSibling?.textContent),
    ])
    const titulo = limpo(dl.closest('[role="dialog"]')?.querySelector('h2')?.textContent) || 'Ficha'
    gerarRelatorio(navegar, {
      titulo,
      origem: document.title.replace(/^HPVISION \|\s*/, ''),
      dados: { cabecalho: ['Campo', 'Valor'], linhas },
    })
    onOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={emFolha ? 'bottom' : 'right'}
        className={cn(emFolha ? 'gap-2' : 'sm:max-w-lg', className)}
      >
        <SheetHeader className={cn(emFolha && 'pb-2')}>
          {badge ? (
            <div className={cn('absolute top-6 z-20', emFolha ? 'right-4' : 'right-16')}>
              {badge}
            </div>
          ) : null}
          <SheetTitle className={cn('text-balance', badge ? 'pr-24' : undefined)}>
            {title}
          </SheetTitle>
          {description ? (
            <SheetDescription className="text-pretty">{description}</SheetDescription>
          ) : null}
        </SheetHeader>

        <dl
          ref={lista}
          className={cn(
            'hpv-scroll-hidden min-h-0 flex-1 overflow-y-auto',
            emFolha ? 'px-4 pb-3' : 'px-5 pb-5',
          )}
        >
          {children}
        </dl>

        <SheetFooter
          className={cn('flex-row items-center justify-between gap-2', emFolha && 'p-4 pt-2')}
        >
          {actions}
          <Button variant="outline" size="sm" onClick={gerar} className="ml-auto">
            <FileText className="size-4" aria-hidden="true" />
            Gerar relatório
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

/** Par rótulo/valor de dentro do `DetailSheet`. */
export function DetailSheetItem({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="border-border flex items-baseline justify-between gap-4 border-b py-2.5 last:border-b-0">
      <dt className="text-small text-foreground-secondary shrink-0">{label}</dt>
      <dd className="text-body-sm text-foreground text-right font-medium">{children}</dd>
    </div>
  )
}
