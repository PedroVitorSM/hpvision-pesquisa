import { Bell, BellOff } from 'lucide-react'
import { toast } from 'sonner'

import { useUIStore } from '@/stores/uiStore'
import { cn } from '@/utils/cn'

/**
 * Liga e desliga os avisos de alerta que saltam na tela. Desligado, os alertas continuam
 * chegando na central de alertas e no sino; só não interrompem o que a pessoa está fazendo.
 */
export function ChaveDeAvisos({
  className,
  compacta = false,
}: {
  className?: string
  compacta?: boolean
}) {
  const ligado = useUIStore((s) => s.avisosDeAlertaNaTela)
  const definir = useUIStore((s) => s.setAvisosDeAlertaNaTela)
  const Icone = ligado ? Bell : BellOff
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      onClick={() => {
        definir(!ligado)
        toast.success(
          ligado
            ? 'Avisos na tela desligados. Os alertas seguem na central.'
            : 'Avisos na tela ligados: alertas críticos voltam a aparecer.',
        )
      }}
      className={cn(
        'focus-visible:ring-ring border-border text-foreground hover:bg-surface-alt flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none',
        className,
      )}
    >
      <Icone className="text-foreground-secondary size-4 shrink-0" aria-hidden="true" />
      <span className={compacta ? 'min-w-0 flex-1 text-left' : undefined}>Avisos na tela</span>
      <span
        aria-hidden="true"
        className={cn(
          'relative ml-1 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors',
          ligado ? 'bg-primary' : 'bg-surface-sunken border-border border',
        )}
      >
        <span
          className={cn(
            'inline-block size-3.5 rounded-full transition-transform',
            ligado
              ? 'bg-primary-foreground translate-x-[1.125rem]'
              : 'bg-foreground-muted translate-x-1',
          )}
        />
      </span>
      <span className="sr-only">{ligado ? 'ligados' : 'desligados'}</span>
    </button>
  )
}
