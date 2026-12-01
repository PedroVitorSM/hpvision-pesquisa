import { SeletorSimples } from '@/components/forms/SeletorSimples'
import { useMemo, useState } from 'react'
import { ArrowRight, ChevronDown, ChevronRight, Search, SlidersHorizontal } from 'lucide-react'

import { AIAnalysisButton } from '@/components/ai/AIAnalysisButton'
import { PainelDoMunicipio } from '@/components/data/PainelDoMunicipio'
import { TrendIndicator } from '@/components/data/TrendIndicator'
import { EmptyState } from '@/components/layout/EmptyState'
import { Link } from '@/components/ui/link'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { RISK_META } from '@/constants/risk'
import { cn } from '@/utils/cn'
import { formatPercent } from '@/utils/format'

import type { MunicipalitySummary } from '@/types/domain'

const SELO_DO_RISCO = {
  good: 'bg-tint-good text-tint-good-fg',
  warning: 'bg-tint-warning text-tint-warning-fg',
  serious: 'bg-tint-serious text-tint-serious-fg',
  critical: 'bg-tint-critical text-tint-critical-fg',
} as const

type Ordem = 'prioridade' | 'menor' | 'maior' | 'nome'

const CAMPO =
  'border-input bg-surface text-foreground focus-visible:ring-ring h-10 w-full rounded-lg border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none'

/**
 * Os dez primeiros municípios em atenção, na ordem do servidor (a prioridade)
 * ou na escolhida. Cada linha abre a ficha resumida. No celular a busca e os
 * filtros ficam recolhidos atrás de um botão.
 */
export function Atencao({
  municipios,
  carregando,
}: {
  municipios: MunicipalitySummary[]
  carregando: boolean
}) {
  const [aberto, setAberto] = useState<MunicipalitySummary | null>(null)
  const [filtros, setFiltros] = useState(false)
  const [busca, setBusca] = useState('')
  const [uf, setUf] = useState('todas')
  const [ordem, setOrdem] = useState<Ordem>('prioridade')

  const ufs = useMemo(
    () => [...new Set(municipios.map((m) => m.uf))].sort((a, b) => a.localeCompare(b)),
    [municipios],
  )
  const linhas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    const r = municipios
      .map((m, i) => ({ m, posicao: i + 1 }))
      .filter(
        ({ m }) =>
          (uf === 'todas' || m.uf === uf) && (!termo || m.name.toLowerCase().includes(termo)),
      )
    if (ordem === 'menor') r.sort((a, b) => (a.m.coverage ?? 101) - (b.m.coverage ?? 101))
    if (ordem === 'maior') r.sort((a, b) => (b.m.coverage ?? -1) - (a.m.coverage ?? -1))
    if (ordem === 'nome') r.sort((a, b) => a.m.name.localeCompare(b.m.name))
    return r.slice(0, 10)
  }, [municipios, busca, uf, ordem])
  const ativos =
    (busca.trim() ? 1 : 0) + (uf !== 'todas' ? 1 : 0) + (ordem !== 'prioridade' ? 1 : 0)

  return (
    <section
      aria-labelledby="atencao-titulo"
      className="border-border/70 bg-surface shadow-card flex flex-col overflow-hidden rounded-2xl border"
    >
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <h2 id="atencao-titulo" className="text-foreground text-lg font-semibold">
            Municípios que exigem atenção
          </h2>
          {municipios.length ? (
            <div className="shrink-0">
              <AIAnalysisButton
                context={{
                  kind: 'risco',
                  label: 'Municípios que exigem atenção',
                  snapshot: {
                    municipios: municipios.map((m) => ({
                      nome: m.name,
                      cobertura: m.coverage,
                      tendencia: m.trend,
                    })),
                  },
                }}
              />
            </div>
          ) : null}
        </div>

        <p className="text-foreground-secondary text-small mt-1 leading-relaxed">
          Explore os municípios do recorte e abra uma linha para consultar seus indicadores.
        </p>

        <button
          type="button"
          onClick={() => setFiltros(!filtros)}
          aria-expanded={filtros}
          aria-controls="filtros-da-atencao"
          className="text-foreground mt-2 flex min-h-11 w-full items-center gap-2 text-sm font-semibold md:hidden"
        >
          <SlidersHorizontal className="text-foreground-muted size-4" aria-hidden="true" />
          Buscar e ordenar
          {ativos > 0 ? (
            <span className="bg-primary text-primary-foreground rounded-full px-2 text-xs tabular-nums">
              {ativos}
            </span>
          ) : null}
          <ChevronDown
            className={cn(
              'text-foreground-muted ml-auto size-4 transition-transform',
              filtros && 'rotate-180',
            )}
            aria-hidden="true"
          />
        </button>
        <div
          id="filtros-da-atencao"
          className={cn(
            'mt-2 grid grid-cols-1 items-center gap-2.5 sm:grid-cols-[minmax(0,1.8fr)_minmax(140px,1fr)_minmax(170px,1.2fr)] md:mt-4',
            filtros ? 'grid' : 'hidden md:grid',
          )}
        >
          <label className="relative block w-full min-w-0">
            <Search
              className="text-foreground-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar município…"
              aria-label="Buscar município"
              className={cn(CAMPO, 'text-body-sm pl-9.5')}
            />
          </label>
          <SeletorSimples
            value={uf}
            onChange={setUf}
            ariaLabel="Filtrar por UF"
            opcoes={[
              { value: 'todas', label: 'Todas as UF' },
              ...ufs.map((sigla) => ({ value: sigla, label: sigla })),
            ]}
          />
          <SeletorSimples
            value={ordem}
            onChange={(v) => setOrdem(v as Ordem)}
            ariaLabel="Ordenar por"
            opcoes={[
              { value: 'prioridade', label: 'Prioridade' },
              { value: 'menor', label: 'Menor cobertura' },
              { value: 'maior', label: 'Maior cobertura' },
              { value: 'nome', label: 'Nome (A-Z)' },
            ]}
          />
        </div>
      </div>

      {carregando ? (
        <div className="space-y-2 px-4 pb-4 sm:px-5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : linhas.length === 0 ? (
        <div className="px-4 pb-4 sm:px-5">
          <EmptyState
            compact
            title="Nenhum município encontrado"
            description={
              municipios.length
                ? 'Nenhum resultado corresponde à busca nesta lista.'
                : 'Não há municípios disponíveis para o recorte selecionado.'
            }
            action={
              municipios.length ? (
                <Button
                  variant="outline"
                  size="toque"
                  onClick={() => {
                    setBusca('')
                    setUf('todas')
                    setOrdem('prioridade')
                  }}
                >
                  Limpar busca
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <ol className="divide-border border-border flex flex-1 flex-col divide-y border-t">
          {linhas.map(({ m, posicao }) => {
            const risco = m.risk ? RISK_META[m.risk] : null
            return (
              /* Com poucos resultados as linhas ficam coladas no topo; esticar uma só linha pela altura toda a jogava para o meio. */
              <li key={m.id} className={linhas.length > 4 ? 'flex-1' : undefined}>
                <button
                  type="button"
                  onClick={() => setAberto(m)}
                  aria-label={`Detalhes de ${m.name}`}
                  className="hover:bg-surface-alt focus-visible:bg-surface-alt grid h-full w-full grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3 text-left transition-colors focus-visible:outline-none sm:px-5 md:grid-cols-[2rem_minmax(0,1.4fr)_minmax(0,1fr)_7rem_6rem_1rem]"
                >
                  <span className="text-foreground-muted text-sm font-medium tabular-nums">
                    {posicao}
                  </span>
                  <span className="min-w-0">
                    <span className="text-foreground block truncate font-semibold">{m.name}</span>
                    <span className="text-foreground-muted text-xs">{m.uf}</span>
                  </span>
                  <span className="flex items-center gap-2 md:order-none">
                    <span className="text-foreground w-14 text-right text-sm font-semibold tabular-nums md:text-left">
                      {formatPercent(m.coverage)}
                    </span>
                    {/* Sem cobertura não há barra: barra vazia leria como 0%. */}
                    {m.coverage != null ? (
                      <span
                        className="bg-surface-sunken hidden h-1.5 flex-1 overflow-hidden rounded-full md:block"
                        aria-hidden="true"
                      >
                        <span
                          className="bg-primary block h-full rounded-full"
                          style={{ width: `${Math.min(100, Math.max(0, m.coverage))}%` }}
                        />
                      </span>
                    ) : null}
                  </span>
                  <span className="col-start-2 flex items-center gap-2 md:col-start-auto">
                    <TrendIndicator trend={m.trend} />
                  </span>
                  <span className="col-start-3 row-start-2 justify-self-end md:col-start-auto md:row-start-auto md:justify-self-start">
                    {risco ? (
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                          SELO_DO_RISCO[risco.tint],
                        )}
                      >
                        {risco.label}
                      </span>
                    ) : (
                      <span className="text-foreground-muted text-xs">Não classificado</span>
                    )}
                  </span>
                  <ChevronRight
                    className="text-foreground-muted hidden size-4 md:block"
                    aria-hidden="true"
                  />
                </button>
              </li>
            )
          })}
        </ol>
      )}

      <Link
        to="/municipios?ordem=menor-cobertura"
        className="border-border text-foreground-secondary hover:bg-surface-alt hover:text-foreground flex min-h-12 items-center justify-center gap-1.5 border-t text-sm font-medium transition-colors"
      >
        Ver ranking completo
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>

      <PainelDoMunicipio municipio={aberto} onOpenChange={(abrir) => !abrir && setAberto(null)} />
    </section>
  )
}
