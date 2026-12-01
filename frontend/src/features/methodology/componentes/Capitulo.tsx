import type { Capitulo as CapituloDados } from '@/features/methodology/conteudo'

/**
 * Um capítulo: número, título, a chamada em destaque e cada termo com seu
 * texto. Termo e texto lado a lado a partir de `md`, empilhados no celular.
 */
export function Capitulo({ capitulo, numero }: { capitulo: CapituloDados; numero: number }) {
  return (
    <section
      id={capitulo.id}
      aria-labelledby={`${capitulo.id}-titulo`}
      className="border-border/70 bg-surface shadow-card scroll-mt-24 rounded-2xl border"
    >
      <header className="border-border border-b p-5 sm:p-6">
        <p className="text-micro text-foreground-muted font-semibold tabular-nums">
          Capítulo {numero}
        </p>
        <h2
          id={`${capitulo.id}-titulo`}
          className="font-display text-foreground mt-1 text-2xl leading-tight font-bold text-balance"
        >
          {capitulo.titulo}
        </h2>
        <p className="text-body text-foreground-secondary mt-3 max-w-3xl leading-relaxed">
          {capitulo.chamada}
        </p>
      </header>
      <dl className="divide-border divide-y">
        {capitulo.itens.map(({ termo, texto }) => (
          <div
            key={termo}
            className="grid gap-1.5 px-5 py-4 sm:px-6 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-8"
          >
            <dt className="text-foreground font-semibold">{termo}</dt>
            <dd className="text-body-sm text-foreground-secondary max-w-prose leading-relaxed">
              {texto}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
