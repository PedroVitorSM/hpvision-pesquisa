import { GlobalFilters } from '@/components/layout/GlobalFilters'

export const TITULO = 'Dashboard'
export const DESCRICAO =
  'Acompanhe a situação da cobertura vacinal, predições e indicadores epidemiológicos.'

/**
 * A abertura da Visão Geral: o período e os filtros. O título e a saudação
 * moram no cabeçalho (como no shot Kitto), e a pergunta à Nira, no cartão dela.
 * Os filtros ficam só no botão do cabeçalho; aqui, o resumo do recorte e as ações.
 */
export function Abertura({ periodo }: { periodo: string }) {
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-2xl">
          <p className="text-foreground-muted flex flex-wrap items-center gap-x-2 text-xs font-medium">
            <span className="text-foreground-secondary">Vacinação contra o HPV</span>
            <span aria-hidden="true">·</span>
            <span>{periodo}</span>
          </p>
          <h1 className="font-display text-foreground mt-2 text-[1.625rem] leading-tight font-bold tracking-[-0.035em] sm:text-[1.875rem] lg:sr-only">
            {TITULO}
          </h1>
          <p className="text-foreground-secondary mt-2 hidden text-sm leading-relaxed sm:block lg:sr-only">
            {DESCRICAO}
          </p>
        </div>

        <div className="w-full sm:w-auto sm:min-w-80">
          <GlobalFilters />
        </div>
      </header>
    </div>
  )
}
