import { ActionLink } from '@/components/ui/link'
import { useState } from 'react'
import { MapPin } from 'lucide-react'

import { DetailSheet, DetailSheetItem } from '@/components/layout/DetailSheet'
import { Button } from '@/components/ui/button'
import { Link } from '@/components/ui/link'
import { cn } from '@/utils/cn'
import { formatDate, formatDateRange } from '@/utils/format'

import type { Campaign } from '@/types/domain'

export const SITUACOES: Record<
  Campaign['status'],
  { rotulo: string; grupo: string; classe: string }
> = {
  'em-andamento': {
    rotulo: 'Em andamento',
    grupo: 'Acontecendo agora',
    classe: 'bg-tint-good text-tint-good-fg',
  },
  planejada: { rotulo: 'Planejada', grupo: 'Planejadas', classe: 'bg-tint-info text-tint-info-fg' },
  encerrada: {
    rotulo: 'Encerrada',
    grupo: 'Encerradas',
    classe: 'bg-surface-alt text-foreground-secondary',
  },
}
export const ORDEM: Campaign['status'][] = ['em-andamento', 'planejada', 'encerrada']

const MES = new Intl.DateTimeFormat('pt-BR', { month: 'short' })

/** O dia e o mês de início em bloco, como numa agenda; sem data, um traço declarado. */
function Data({ iso }: { iso: string | null }) {
  const d = iso ? new Date(`${iso.slice(0, 10)}T12:00:00`) : null
  return (
    <span
      className="bg-surface-alt flex size-14 shrink-0 flex-col items-center justify-center rounded-lg leading-none"
      aria-hidden="true"
    >
      {d ? (
        <>
          <span className="text-foreground text-xl font-bold tabular-nums">{d.getDate()}</span>
          <span className="text-foreground-muted mt-0.5 text-[11px] uppercase">
            {MES.format(d).replace('.', '')}
          </span>
        </>
      ) : (
        <span className="text-foreground-muted text-xs">sem data</span>
      )}
    </span>
  )
}

/** Uma campanha na agenda: data, título (abre a ficha), município, período e local, e o atalho para o município. */
export function ItemDaAgenda({
  campanha,
  onAbrir,
}: {
  campanha: Campaign
  onAbrir: (c: Campaign) => void
}) {
  const s = SITUACOES[campanha.status]
  return (
    <article className="border-border/70 bg-surface shadow-card flex gap-3 rounded-2xl border p-3.5 sm:p-4">
      <Data iso={campanha.startsAt} />
      <div className="min-w-0 flex-1">
        <span
          className={cn('inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold', s.classe)}
        >
          {s.rotulo}
        </span>
        <h3 className="mt-1.5">
          <ActionLink
            type="button"
            onClick={() => onAbrir(campanha)}
            className="text-foreground min-h-11 text-left font-semibold hover:underline sm:min-h-0"
          >
            {campanha.title}
          </ActionLink>
        </h3>
        <p className="text-foreground-secondary text-sm">{campanha.municipalityLabel}</p>
        <p className="text-foreground-muted mt-1 text-xs tabular-nums">
          {formatDateRange(campanha.startsAt, campanha.endsAt)}
        </p>
        <p className="text-foreground-muted mt-0.5 flex items-start gap-1 text-xs">
          <MapPin className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
          {campanha.location}
        </p>
        <div className="mt-2">
          <Button asChild variant="outline" size="toque">
            <Link to={`/municipios/${campanha.municipalityId}`}>Ver detalhes</Link>
          </Button>
        </div>
      </div>
    </article>
  )
}

/** A ficha de uma campanha. A situação aparece com o rótulo, não com o código interno. */
export function FichaDaCampanha({
  campanha,
  onFechar,
}: {
  campanha: Campaign | null
  onFechar: () => void
}) {
  return (
    <DetailSheet
      open={campanha !== null}
      onOpenChange={(aberto) => !aberto && onFechar()}
      title={campanha?.title ?? ''}
      description={campanha?.municipalityLabel}
      actions={
        campanha?.municipalityId ? (
          <Button asChild size="toque">
            <Link to={`/municipios/${campanha.municipalityId}`}>Ver município</Link>
          </Button>
        ) : undefined
      }
    >
      {campanha ? (
        <dl>
          <DetailSheetItem label="Início">{formatDate(campanha.startsAt)}</DetailSheetItem>
          <DetailSheetItem label="Encerramento">{formatDate(campanha.endsAt)}</DetailSheetItem>
          <DetailSheetItem label="Local">{campanha.location || 'Não informado'}</DetailSheetItem>
          <DetailSheetItem label="Situação">{SITUACOES[campanha.status].rotulo}</DetailSheetItem>
        </dl>
      ) : null}
    </DetailSheet>
  )
}

/** Um grupo da agenda (agora, planejadas, encerradas), 20 por vez: a base local tem centenas de campanhas encerradas. */
export function GrupoDaAgenda({
  status,
  campanhas,
  onAbrir,
}: {
  status: Campaign['status']
  campanhas: Campaign[]
  onAbrir: (c: Campaign) => void
}) {
  const [quantas, setQuantas] = useState(20)
  return (
    <section aria-labelledby={`grupo-${status}`} className="space-y-2">
      <h2 id={`grupo-${status}`} className="text-foreground-secondary text-sm font-semibold">
        {SITUACOES[status].grupo}{' '}
        <span className="text-foreground-muted font-normal tabular-nums">· {campanhas.length}</span>
      </h2>
      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {campanhas.slice(0, quantas).map((c) => (
          <ItemDaAgenda key={c.id} campanha={c} onAbrir={onAbrir} />
        ))}
      </div>
      {campanhas.length > quantas ? (
        <Button
          variant="outline"
          size="toque"
          className="w-full"
          onClick={() => setQuantas(quantas + 20)}
        >
          Mostrar mais 20 (de {campanhas.length.toLocaleString('pt-BR')})
        </Button>
      ) : null}
    </section>
  )
}
