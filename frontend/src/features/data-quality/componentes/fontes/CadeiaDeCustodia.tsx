import { CircleAlert, CircleCheck, FileQuestion } from 'lucide-react'

import { ErrorState } from '@/components/layout/ErrorState'
import { Skeleton } from '@/components/ui/skeleton'
import { useDataProvenance } from '@/features/data-quality/api'
import { cn } from '@/utils/cn'
import { formatDateTime } from '@/utils/format'

/**
 * De onde veio o insumo desta base. Três respostas possíveis e distintas:
 * veio de download verificado, não veio, ou a instalação não registra — e uma
 * falha de leitura é erro, não nenhuma das três.
 */
export function CadeiaDeCustodia() {
  const { data, isPending, isError, error, refetch } = useDataProvenance()

  if (isPending) return <Skeleton className="h-36 w-full rounded-xl" />
  if (isError)
    return (
      <ErrorState
        compact
        error={error}
        title="Não foi possível ler a procedência da base."
        onRetry={() => void refetch()}
      />
    )

  if (!data)
    return (
      <section className="border-border/70 bg-surface shadow-card flex gap-3 rounded-2xl border p-5">
        <FileQuestion className="text-foreground-muted mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div>
          <h2 className="text-foreground font-semibold">
            Esta instalação não declara a origem do insumo.
          </h2>
          <p className="text-body-sm text-foreground-secondary mt-1 max-w-3xl">
            Sem registro de procedência não há como dizer se a base foi montada a partir de download
            verificado da fonte primária. Isso não é o mesmo que origem desconhecida — é a ausência
            do registro que a documentaria.
          </p>
        </div>
      </section>
    )

  const primaria = data.isPrimaryDownload
  const Icone = primaria ? CircleCheck : CircleAlert
  return (
    <section
      className={cn(
        'rounded-2xl border p-5 sm:p-6',
        primaria
          ? 'border-border bg-surface'
          : 'bg-tint-warning text-tint-warning-fg border-transparent',
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-lg',
            primaria ? 'bg-tint-good text-tint-good-fg' : 'bg-surface/60',
          )}
        >
          <Icone className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p
            className={cn(
              'text-micro font-semibold tracking-wider uppercase',
              primaria ? 'text-foreground-muted' : '',
            )}
          >
            Cadeia de custódia
          </p>
          <h2 className={cn('mt-1 font-semibold text-balance', primaria ? 'text-foreground' : '')}>
            {primaria
              ? 'O insumo desta base veio de download verificado da fonte primária.'
              : 'O insumo desta base não veio de download verificado da fonte primária.'}
          </h2>
          <p
            className={cn(
              'text-body-sm mt-2 max-w-3xl leading-relaxed',
              primaria ? 'text-foreground-secondary' : '',
            )}
          >
            {data.note}
          </p>
        </div>
      </div>
      <dl className="border-border/60 mt-5 grid gap-3 border-t pt-4 text-sm sm:grid-cols-3">
        {[
          ['Registro', data.origin],
          ['Cobre até', String(data.finalYear)],
          ['Ingerido em', formatDateTime(data.generatedAt)],
        ].map(([rotulo, valor]) => (
          <div key={rotulo}>
            <dt
              className={cn(
                'text-micro tracking-wider uppercase',
                primaria ? 'text-foreground-muted' : '',
              )}
            >
              {rotulo}
            </dt>
            <dd className={cn('mt-0.5 font-mono text-sm', primaria ? 'text-foreground' : '')}>
              {valor}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
