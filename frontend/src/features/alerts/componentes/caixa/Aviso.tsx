import { CircleAlert, CircleCheck, Info, OctagonAlert, TriangleAlert } from 'lucide-react'

import { AIAnalysisButton } from '@/components/ai/AIAnalysisButton'
import { Button } from '@/components/ui/button'
import { Link } from '@/components/ui/link'
import { SEVERITY_META } from '@/constants/risk'
import { DetalhesDoAlerta } from '@/features/alerts/componentes/DetalhesDoAlerta'
import { cn } from '@/utils/cn'
import { formatRelativeTime } from '@/utils/format'

import type { Alert, AlertSeverity } from '@/types/domain'

const ICONES: Record<AlertSeverity, typeof Info> = {
  informativo: Info,
  atencao: CircleAlert,
  elevado: TriangleAlert,
  critico: OctagonAlert,
}

const TOM = {
  info: { selo: 'bg-tint-info text-tint-info-fg' },
  warning: { selo: 'bg-tint-warning text-tint-warning-fg' },
  serious: { selo: 'bg-tint-serious text-tint-serious-fg' },
  critical: { selo: 'bg-tint-critical text-tint-critical-fg' },
} as const

/**
 * Um aviso na caixa: o selo com ícone e rótulo (nunca só cor), situação,
 * texto, os detalhes (município, indicador, fonte, data do dado) e os atalhos
 * em 44 px. Sem faixa colorida na borda: no canto arredondado ela virava uma
 * linha vermelha curvada sobre o topo do cartão.
 */
export function Aviso({ alerta }: { alerta: Alert }) {
  const meta = SEVERITY_META[alerta.severity]
  const Icone = ICONES[alerta.severity]
  return (
    <article
      className={cn(
        'border-border/70 bg-surface shadow-card rounded-2xl border p-4',
        !alerta.read && 'bg-accent/40',
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2 py-0.5',
            TOM[meta.tint].selo,
          )}
        >
          <Icone className="size-3.5" aria-hidden="true" />
          {meta.label}
        </span>
        {alerta.resolved ? (
          <span className="bg-tint-good text-tint-good-fg inline-flex items-center gap-1 rounded-full px-2 py-0.5">
            <CircleCheck className="size-3.5" aria-hidden="true" />
            Resolvido
          </span>
        ) : null}
        {alerta.read ? null : (
          <span className="bg-surface-alt text-foreground-secondary rounded-full px-2 py-0.5 font-medium">
            Não lido
          </span>
        )}
        <span className="text-foreground-muted ml-auto font-normal">
          {formatRelativeTime(alerta.createdAt)}
        </span>
      </div>

      <h3 className="text-foreground mt-2 font-semibold text-pretty">{alerta.title}</h3>
      {alerta.description ? (
        <p className="text-foreground-secondary mt-1.5 text-sm text-pretty">{alerta.description}</p>
      ) : null}
      <DetalhesDoAlerta alerta={alerta} className="border-border/60 mt-3 border-t pt-3" />

      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <AIAnalysisButton
          context={{
            kind: 'municipio',
            id: alerta.municipalityId ?? undefined,
            label: alerta.municipalityLabel ?? alerta.title,
            snapshot: { alerta: alerta.title, severidade: meta.label },
          }}
        />
        {alerta.municipalityId ? (
          <Button asChild variant="outline" size="toque">
            <Link to={`/municipios/${alerta.municipalityId}`}>Visualizar</Link>
          </Button>
        ) : null}
      </div>
    </article>
  )
}
