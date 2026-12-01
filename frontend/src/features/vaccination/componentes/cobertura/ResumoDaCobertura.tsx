import { AIAnalysisButton } from '@/components/ai/AIAnalysisButton'
import { AjudaDaFonte } from '@/components/layout/BotaoDaFonte'
import { Skeleton } from '@/components/ui/skeleton'
import { GLOSSARY } from '@/constants/scientificGlossary'
import type { CoverageOverviewComAviso } from '@/features/vaccination/hooks/useCoverageOverview'
import { cn } from '@/utils/cn'
import { formatInteger, formatPercent } from '@/utils/format'

const pp = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1).replace('.', ',')} p.p.`

function Rotulo({ texto, ajuda }: { texto: string; ajuda: string }) {
  return (
    <dt className="text-foreground-secondary flex items-center gap-1 text-xs font-medium">
      {texto}
      <AjudaDaFonte content={ajuda} label={texto} />
    </dt>
  )
}

/**
 * O resumo do recorte em um bloco: a cobertura geral contra a meta (com a
 * barra até ela), a perda entre a primeira e a segunda dose, a variação anual
 * e a população-alvo. Sem dado, o campo diz "Sem dado", nunca zero.
 */
export function ResumoDaCobertura({
  dados,
  carregando,
  periodo,
}: {
  dados: CoverageOverviewComAviso | undefined
  carregando: boolean
  periodo: string
}) {
  const valor = (v: number | null | undefined, f: (n: number) => string) =>
    carregando ? (
      <Skeleton className="h-7 w-20" />
    ) : v == null ? (
      <span className="text-foreground-muted text-base font-medium">Sem dado</span>
    ) : (
      f(v)
    )
  const cobertura = dados?.coverage ?? null
  const meta = dados?.target ?? null

  return (
    <section
      aria-label="Resumo da cobertura"
      className="border-border/70 bg-surface shadow-card rounded-2xl border p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <dl>
          <Rotulo texto="Cobertura geral" ajuda={GLOSSARY.coberturaAtual} />
          <dd className="font-display text-foreground mt-1 text-4xl font-bold tabular-nums">
            {valor(cobertura, (n) => formatPercent(n))}
          </dd>
        </dl>
        <div className="shrink-0">
          <AIAnalysisButton
            context={{
              kind: 'kpi',
              label: 'Cobertura geral',
              snapshot: { valor: cobertura, meta, periodo },
            }}
          />
        </div>
      </div>

      {/* Barra até a meta: só com os dois números; sem um deles, barra vazia mentiria. */}
      {cobertura != null && meta != null ? (
        <div className="mt-3" aria-hidden="true">
          <div className="bg-surface-sunken relative h-2.5 rounded-full">
            <div
              className="bg-primary h-full rounded-full"
              style={{ width: `${Math.min(100, cobertura)}%` }}
            />
            <div
              className="bg-status-good absolute -top-1 h-4.5 w-0.5 rounded"
              style={{ left: `${Math.min(100, meta)}%` }}
            />
          </div>
        </div>
      ) : null}

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-5">
        <div>
          <Rotulo texto="Meta" ajuda={GLOSSARY.meta} />
          <dd className="text-foreground mt-0.5 text-xl font-semibold tabular-nums">
            {valor(meta, (n) => formatPercent(n))}
          </dd>
        </div>
        <div>
          <Rotulo texto="Variação anual" ajuda={GLOSSARY.variacao} />
          <dd
            className={cn(
              'mt-0.5 text-xl font-semibold tabular-nums',
              (dados?.yearlyChange ?? 0) > 0
                ? 'text-tint-good-fg'
                : (dados?.yearlyChange ?? 0) < 0
                  ? 'text-tint-critical-fg'
                  : 'text-foreground',
            )}
          >
            {valor(dados?.yearlyChange, pp)}
          </dd>
        </div>
        <div>
          <Rotulo texto="Primeira dose" ajuda={GLOSSARY.primeiraDose} />
          <dd className="text-foreground mt-0.5 text-xl font-semibold tabular-nums">
            {valor(dados?.firstDose, (n) => formatPercent(n))}
          </dd>
        </div>
        <div>
          <Rotulo texto="Segunda dose" ajuda={GLOSSARY.segundaDose} />
          <dd className="text-foreground mt-0.5 text-xl font-semibold tabular-nums">
            {valor(dados?.secondDose, (n) => formatPercent(n))}
          </dd>
        </div>
        <div className="col-span-2 md:col-span-1">
          <Rotulo texto="População-alvo" ajuda={GLOSSARY.populacaoAlvo} />
          <dd className="text-foreground mt-0.5 text-xl font-semibold tabular-nums">
            {valor(dados?.targetPopulation, (n) => formatInteger(n))}
          </dd>
        </div>
      </dl>
    </section>
  )
}
