import { ActionLink } from '@/components/ui/link'
import { useState } from 'react'
import { CircleAlert, CircleCheck, CircleX } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { idDaFonte } from '@/components/layout/BotaoDaFonte'
import { cn } from '@/utils/cn'
import { formatDate, formatInteger } from '@/utils/format'

import type { DataSource } from '@/types/domain'

const SITUACAO: Record<
  DataSource['status'],
  { rotulo: string; classe: string; Icone: LucideIcon }
> = {
  atualizado: {
    rotulo: 'Atualizado',
    classe: 'bg-tint-good text-tint-good-fg',
    Icone: CircleCheck,
  },
  desatualizado: {
    rotulo: 'Desatualizado',
    classe: 'bg-tint-warning text-tint-warning-fg',
    Icone: CircleAlert,
  },
  indisponivel: {
    rotulo: 'Indisponível',
    classe: 'bg-tint-critical text-tint-critical-fg',
    Icone: CircleX,
  },
}

/** Contagens do conjunto. A soma de registros só vale com todas as bases medidas. */
export function ResumoDasFontes({ fontes }: { fontes: DataSource[] }) {
  const atualizadas = fontes.filter((f) => f.status === 'atualizado').length
  /* O painel do Ministério é conferência, não fonte: não alimenta tabela e não entra na soma. */
  const medidas = fontes.filter((f) => f.id !== 'painel_ms')
  const semMedida = medidas.some((f) => f.records === null)
  const soma = medidas.reduce((s, f) => s + (f.records ?? 0), 0)
  const itens = [
    { rotulo: 'Atualizadas', valor: `${atualizadas} de ${fontes.length}` },
    { rotulo: 'Precisam de atenção', valor: String(fontes.length - atualizadas) },
    { rotulo: 'Registros somados', valor: semMedida ? 'Incompleto' : formatInteger(soma) },
  ]
  return (
    <section
      aria-labelledby="fontes-titulo"
      className="border-border/70 bg-surface shadow-card rounded-2xl border p-5 sm:p-6"
    >
      <h2
        id="fontes-titulo"
        className="font-display text-foreground text-2xl font-bold text-balance sm:text-3xl"
      >
        {fontes.length === 1 ? 'Uma base' : `${fontes.length} bases`} sustentam o território.
      </h2>
      <p className="text-body-sm text-foreground-secondary mt-2 max-w-2xl">
        Cada base diz de onde o dado vem, quando foi lida pela última vez e quantos registros
        entraram. Uma fonte desatualizada não some da lista — ela fica, dizendo isso.
      </p>
      <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {itens.map((i) => (
          <div key={i.rotulo} className="bg-surface-alt rounded-lg px-4 py-3">
            <dt className="text-micro text-foreground-muted">{i.rotulo}</dt>
            <dd className="text-foreground mt-1 text-xl font-semibold tabular-nums">{i.valor}</dd>
          </div>
        ))}
      </dl>
      {semMedida ? (
        <p className="text-micro text-foreground-muted mt-3">
          Há base sem contagem de registros declarada; a soma não é exibida.
        </p>
      ) : null}
    </section>
  )
}

function CartaoDeFonte({ fonte }: { fonte: DataSource }) {
  const [aberto, setAberto] = useState(false)
  const s = SITUACAO[fonte.status]
  const longo = fonte.description.length > 240
  return (
    <article
      id={idDaFonte(fonte.name)}
      className="border-border/70 bg-surface shadow-card flex h-full scroll-mt-24 flex-col rounded-2xl border p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-foreground font-semibold">{fonte.name}</h3>
        <span
          className={cn(
            'text-micro inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold',
            s.classe,
          )}
        >
          <s.Icone className="size-3.5" aria-hidden="true" />
          {s.rotulo}
        </span>
      </div>
      <p
        className={cn(
          'text-body-sm text-foreground-secondary mt-3 flex-1 leading-relaxed',
          !aberto && longo && 'line-clamp-4',
        )}
      >
        {fonte.description}
      </p>
      {longo ? (
        <ActionLink
          type="button"
          onClick={() => setAberto(!aberto)}
          aria-expanded={aberto}
          className="text-small text-foreground -my-2 flex min-h-11 w-fit items-center font-semibold underline-offset-4 hover:underline sm:my-0 sm:mt-1 sm:min-h-0"
        >
          {aberto ? 'Mostrar menos' : 'Ler tudo'}
        </ActionLink>
      ) : null}
      <dl className="border-border mt-4 grid grid-cols-2 gap-3 border-t pt-4">
        <div>
          <dt className="text-micro text-foreground-muted">Registros</dt>
          <dd className="font-display text-foreground text-2xl font-bold tabular-nums">
            {formatInteger(fonte.records)}
          </dd>
        </div>
        <div>
          <dt className="text-micro text-foreground-muted">Atualizada</dt>
          <dd className="text-foreground-secondary mt-1.5 text-sm tabular-nums">
            {formatDate(fonte.updatedAt)}
          </dd>
        </div>
      </dl>
    </article>
  )
}

/** Uma ficha por base, em grade. */
export function GradeDeFontes({ fontes }: { fontes: DataSource[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {fontes.map((f) => (
        <CartaoDeFonte key={f.id} fonte={f} />
      ))}
    </div>
  )
}
