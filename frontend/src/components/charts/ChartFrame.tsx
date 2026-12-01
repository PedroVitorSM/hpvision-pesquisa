import { Expand, Table2 } from 'lucide-react'
import { useState, type ReactElement, type ReactNode } from 'react'
import { ResponsiveContainer } from 'recharts'

import { AIAnalysisButton } from '@/components/ai/AIAnalysisButton'
import { BotaoDaFonte } from '@/components/layout/BotaoDaFonte'
import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { Reveal } from '@/components/motion'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CHART_CHROME } from '@/constants/chartColors'
import { cn } from '@/utils/cn'

import type { AnalysisContext } from '@/features/assistant/types'

/* ------------------------------------------------- peças do Recharts */

/** O contêiner responsivo de todo gráfico — `bN`. */
export function ResponsiveChart({ children }: { children: ReactElement }) {
  return (
    /* `overflow-hidden` + espera curta: ao abrir o menu lateral o quadro encolhe antes de o
       gráfico remedir, e o SVG velho (mais largo) vazava por cima do cartão ao lado. */
    <ResponsiveContainer width="100%" height="100%" debounce={60} className="overflow-hidden">
      {children}
    </ResponsiveContainer>
  )
}

/** Eixo sem linha nem traço, rótulo em tinta secundária — `TN`. */
export const AXIS_PROPS = {
  stroke: CHART_CHROME.axis,
  tick: { fill: CHART_CHROME.inkSecondary, fontSize: 12 },
  tickLine: false,
  axisLine: false,
} as const

/** Grade só horizontal — `EN`. */
export const GRID_PROPS = {
  stroke: CHART_CHROME.grid,
  strokeDasharray: '0',
  vertical: false,
} as const

/** O que o Recharts entrega ao `content` da dica; só o que as dicas leem. */
export interface DicaProps {
  active?: boolean
  label?: unknown
  payload?: ReadonlyArray<{ payload?: unknown; dataKey?: unknown; value?: unknown }>
}

/** Caixa da dica de um gráfico — `DN`. */
export function ChartTooltip({
  title,
  children,
  className,
}: {
  title: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'border-border/70 bg-surface shadow-card shadow-raised min-w-44 rounded-2xl border p-3.5',
        className,
      )}
    >
      <p className="text-micro text-foreground font-bold">{title}</p>
      <div className="mt-2 space-y-1.5">{children}</div>
    </div>
  )
}

/** Uma linha da dica: amostra do traço, rótulo e valor — `ON`. */
export function TooltipRow({
  color,
  label,
  value,
  dashed,
}: {
  color?: string
  label: ReactNode
  value: ReactNode
  dashed?: boolean
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="text-micro text-foreground-secondary flex items-center gap-1.5">
        {color ? (
          <svg viewBox="0 0 16 8" aria-hidden="true" className="h-2 w-4 shrink-0">
            <line
              x1="0"
              y1="4"
              x2="16"
              y2="4"
              stroke={color}
              strokeWidth="2"
              strokeDasharray={dashed ? '4 3' : undefined}
              strokeLinecap="round"
            />
          </svg>
        ) : null}
        {label}
      </span>
      <span className="text-micro text-foreground font-semibold" data-tabular>
        {value}
      </span>
    </div>
  )
}

/* ------------------------------------------------------------ legenda */

export interface LegendEntry {
  label: ReactNode
  color: string
  shape?: 'line' | 'bar' | 'area' | 'dot'
  dashed?: boolean
}

/** Amostra da série na legenda: quadrado, bolinha ou traço — `kN`. */
function AmostraDaLegenda({ entry }: { entry: LegendEntry }) {
  if (entry.shape === 'bar' || entry.shape === 'area')
    return (
      <span
        aria-hidden="true"
        className="inline-block size-2.5 rounded-xs"
        style={{ backgroundColor: entry.color }}
      />
    )
  if (entry.shape === 'dot')
    return (
      <span
        aria-hidden="true"
        className="inline-block size-2.5 rounded-full"
        style={{ backgroundColor: entry.color }}
      />
    )
  return (
    <svg viewBox="0 0 16 8" aria-hidden="true" className="h-2 w-4 shrink-0">
      <line
        x1="0"
        y1="4"
        x2="16"
        y2="4"
        stroke={entry.color}
        strokeWidth="2"
        strokeDasharray={entry.dashed ? '4 3' : undefined}
        strokeLinecap="round"
      />
    </svg>
  )
}

/* ------------------------------------------------------------ moldura */

interface ChartFrameProps {
  title: ReactNode
  description: ReactNode
  unit: ReactNode
  source: string
  sourceUrl?: string | null
  period: ReactNode
  legend: LegendEntry[]
  /** O que o leitor de tela ouve no lugar do desenho. */
  ariaDescription: string
  analysis?: AnalysisContext
  fullscreen?: boolean
  /** Tabela com os mesmos números, para leitor de tela e para a aba "Dados". */
  dataTable?: ReactNode
  headerAction?: ReactNode
  loading?: boolean
  error?: boolean
  onRetry?: () => void
  isEmpty?: boolean
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: ReactNode
  height?: number | 'auto'
  className?: string
  /** Classes do bloco de fora — posição na grade (`xl:col-span-2`). */
  classeDoBloco?: string
  children: ReactNode
}

/**
 * Moldura de todo gráfico — `AN` de `ChartFrame-Q-PEi4I1.js`.
 *
 * Título, descrição, legenda com a unidade, o desenho, e ao pé a fonte e o
 * período: nenhum gráfico do sistema aparece sem dizer de onde vem e quando.
 * A tela cheia repete o gráfico num diálogo e, quando há `dataTable`, oferece a
 * aba "Dados" com os números.
 */
export function ChartFrame({
  title,
  description,
  unit,
  source,
  sourceUrl,
  period,
  legend,
  ariaDescription,
  analysis,
  fullscreen = true,
  dataTable,
  headerAction,
  loading = false,
  error = false,
  onRetry,
  isEmpty = false,
  emptyTitle = 'Nenhum dado encontrado',
  emptyDescription = 'Não existem dados disponíveis para os filtros selecionados.',
  emptyAction,
  height = 280,
  className,
  classeDoBloco,
  children,
}: ChartFrameProps) {
  const [cheia, setCheia] = useState(false)
  const altura = height === 'auto' ? undefined : height
  const alturaCheia = height === 'auto' ? undefined : 'min(420px, 45dvh)'

  return (
    <Reveal className={cn('lg:h-full', classeDoBloco)}>
      <Card
        className={cn(
          'border-border bg-card hover:border-border-strong gap-0 rounded-2xl border p-4 transition-colors duration-150 sm:p-5 lg:h-full',
          className,
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          {/* Os ícones ficam colados ao título: num cartão estreito, soltos,
              caíam para uma linha própria embaixo da descrição. */}
          <div className="flex min-w-0 flex-1 basis-64 items-start gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="text-body text-foreground font-semibold tracking-tight">{title}</h3>
              <p className="text-small text-foreground-secondary mt-1 text-pretty">{description}</p>
            </div>
            {analysis || fullscreen ? (
              <div className="flex shrink-0 items-center gap-1" data-print-hidden>
                {analysis ? <AIAnalysisButton context={analysis} /> : null}
                {fullscreen ? (
                  <Button
                    variant="ghost"
                    size="icone-toque"
                    aria-label={`Abrir "${String(title)}" em tela cheia`}
                    onClick={() => setCheia(true)}
                    className="text-foreground-muted"
                  >
                    <Expand className="size-3.5" />
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
          {headerAction ? (
            <div
              className="flex shrink-0 flex-wrap items-center justify-end gap-1 max-sm:w-full"
              data-print-hidden
            >
              {headerAction}
            </div>
          ) : null}
        </div>

        {isEmpty || error ? null : (
          <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {legend.map((entrada, indice) => (
              <li
                key={indice}
                className="text-small text-foreground-secondary flex items-center gap-1.5"
              >
                <AmostraDaLegenda entry={entrada} />
                {entrada.label}
              </li>
            ))}
            <li className="text-small text-foreground-muted">Unidade: {unit}</li>
          </ul>
        )}

        <div className="mt-4">
          {loading ? (
            <div style={{ height: altura ?? 160 }} className="flex flex-col justify-end gap-2">
              <Skeleton className="h-full w-full" />
            </div>
          ) : error ? (
            <ErrorState compact onRetry={onRetry} />
          ) : isEmpty ? (
            <EmptyState
              compact
              title={emptyTitle}
              description={emptyDescription}
              action={emptyAction}
            />
          ) : (
            <figure className="m-0">
              <div role="img" aria-label={ariaDescription}>
                <div style={{ height: altura }} className="w-full">
                  {children}
                </div>
              </div>
              {dataTable ? <div className="sr-only-text">{dataTable}</div> : null}
            </figure>
          )}
        </div>

        <div className="border-border mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <BotaoDaFonte source={source} sourceUrl={sourceUrl ?? undefined} />
          <span className="text-micro text-foreground-muted">Período: {period}</span>
        </div>

        {fullscreen ? (
          <Dialog open={cheia} onOpenChange={setCheia}>
            <DialogContent className="sm:max-w-5xl">
              <DialogHeader>
                <DialogTitle className="text-h3">{title}</DialogTitle>
                <DialogDescription className="text-small text-pretty">
                  {description}
                </DialogDescription>
              </DialogHeader>
              <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                {legend.map((entrada, indice) => (
                  <li
                    key={indice}
                    className="text-small text-foreground-secondary flex items-center gap-1.5"
                  >
                    <AmostraDaLegenda entry={entrada} />
                    {entrada.label}
                  </li>
                ))}
              </ul>
              {dataTable ? (
                <Tabs defaultValue="grafico">
                  <TabsList>
                    <TabsTrigger value="grafico">Gráfico</TabsTrigger>
                    <TabsTrigger value="dados">
                      <Table2 className="size-3.5" aria-hidden="true" />
                      Dados
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="grafico" className="mt-4">
                    <div role="img" aria-label={ariaDescription}>
                      <div style={{ height: alturaCheia }} className="w-full">
                        {children}
                      </div>
                    </div>
                  </TabsContent>
                  <TabsContent value="dados" className="mt-4">
                    <div className="hpv-tabela-serie max-h-[min(420px,45dvh)] overflow-auto overscroll-contain">
                      {dataTable}
                    </div>
                  </TabsContent>
                </Tabs>
              ) : (
                <div role="img" aria-label={ariaDescription}>
                  <div style={{ height: alturaCheia }} className="w-full">
                    {children}
                  </div>
                </div>
              )}
              <div className="text-micro text-foreground-muted border-border flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                <span>{period}</span>
                <BotaoDaFonte source={source} sourceUrl={sourceUrl ?? undefined} />
              </div>
            </DialogContent>
          </Dialog>
        ) : null}
      </Card>
    </Reveal>
  )
}
