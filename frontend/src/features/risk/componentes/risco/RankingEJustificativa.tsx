import { useState } from 'react'

import { AIAnalysisButton } from '@/components/ai/AIAnalysisButton'
import { RiskBadge } from '@/components/data/RiskBadge'
import { TrendIndicator } from '@/components/data/TrendIndicator'
import { EmptyState } from '@/components/layout/EmptyState'
import { Button } from '@/components/ui/button'
import { Link } from '@/components/ui/link'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/utils/cn'
import { RISK_META } from '@/constants/risk'
import { formatInteger, formatPercent } from '@/utils/format'

import type { MunicipalitySummary, RiskLevel } from '@/types/domain'

/** O ranking por risco: cada município é um botão de linha inteira; o escolhido fica marcado. */
export function RankingDeRisco({
  ranking,
  carregando,
  escolhidoId,
  onEscolher,
  nivel = null,
  onLimparNivel,
}: {
  ranking: MunicipalitySummary[] | undefined
  carregando: boolean
  escolhidoId: string | null
  onEscolher: (m: MunicipalitySummary) => void
  nivel?: RiskLevel | null
  onLimparNivel?: () => void
}) {
  const [quantos, setQuantos] = useState(20)
  const [busca, setBusca] = useState('')
  const termo = busca
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
  const visiveis = (ranking ?? []).filter(
    (m) =>
      (!nivel || m.risk === nivel) &&
      (!termo ||
        `${m.name} ${m.ufName}`
          .normalize('NFD')
          .replace(/\p{Diacritic}/gu, '')
          .toLowerCase()
          .includes(termo)),
  )
  return (
    <section
      aria-labelledby="ranking-titulo"
      className="border-border/70 bg-surface shadow-card overflow-hidden rounded-2xl border"
    >
      <header className="p-4 sm:p-5">
        <h2 id="ranking-titulo" className="text-foreground text-lg font-semibold">
          Ranking de risco
        </h2>
        <p className="text-foreground-secondary mt-0.5 text-sm">
          Selecione um município para ver por que ele recebeu a classificação.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value)
              setQuantos(20)
            }}
            placeholder="Buscar município ou estado"
            aria-label="Buscar no ranking"
            className="border-input bg-surface text-foreground focus-visible:ring-ring h-10 min-w-0 flex-1 rounded-lg border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
          />
          {nivel ? (
            <Button variant="outline" size="sm" onClick={onLimparNivel}>
              Risco {RISK_META[nivel].label.toLowerCase()} · limpar
            </Button>
          ) : null}
          <span className="text-foreground-muted text-xs tabular-nums">
            {formatInteger(visiveis.length)} {visiveis.length === 1 ? 'município' : 'municípios'}
          </span>
        </div>
      </header>
      {carregando ? (
        <div className="space-y-2 px-4 pb-4 sm:px-5">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : visiveis.length ? (
        <ol className="divide-border border-border divide-y border-t">
          {visiveis.slice(0, quantos).map((m, i) => (
            <li key={m.id}>
              <button
                type="button"
                aria-pressed={escolhidoId === m.id}
                onClick={() => onEscolher(m)}
                className={cn(
                  'grid min-h-14 w-full grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2.5 text-left transition-colors sm:px-5',
                  escolhidoId === m.id ? 'bg-accent' : 'hover:bg-surface-alt',
                )}
              >
                <span className="text-foreground-muted text-sm tabular-nums">{i + 1}</span>
                <span className="min-w-0">
                  <span className="text-foreground block font-semibold break-words">{m.name}</span>
                  <span className="text-foreground-muted text-xs">
                    {m.uf} · cobertura {formatPercent(m.coverage, 'sem dado')}
                  </span>
                </span>
                <RiskBadge level={m.risk} size="sm" />
              </button>
            </li>
          ))}
        </ol>
      ) : null}
      {!carregando && visiveis.length > quantos ? (
        <Button
          variant="ghost"
          size="toque"
          className="border-border w-full rounded-none border-t"
          onClick={() => setQuantos(quantos + 20)}
        >
          Mostrar mais 20 (de {visiveis.length.toLocaleString('pt-BR')})
        </Button>
      ) : null}
      {!carregando && !visiveis.length ? (
        <div className="px-4 pb-4">
          <EmptyState
            compact
            title="Nenhum município neste filtro"
            description="Limpe a busca ou o nível de risco para ver os demais."
          />
        </div>
      ) : null}
    </section>
  )
}

/**
 * Por que o município está neste nível: cobertura frente à referência,
 * estimativa e tendência. Os critérios formais do modelo ainda não estão
 * definidos, então a tela mostra só os indicadores medidos.
 */
export function JustificativaDoRisco({
  item,
  posicao,
  total,
}: {
  item: MunicipalitySummary | null
  /** Lugar no ranking (1 = menos coberto) e quantos municípios o ranking tem. */
  posicao?: number | null
  total?: number
}) {
  const meta = 90
  const distancia = item?.coverage != null ? Math.round((meta - item.coverage) * 10) / 10 : null
  const faltam =
    distancia !== null && distancia > 0 && item?.targetPopulation
      ? Math.round((distancia / 100) * item.targetPopulation)
      : null
  return (
    <section
      id="justificativa"
      aria-labelledby="justificativa-titulo"
      className="border-border/70 bg-surface shadow-card scroll-mt-20 rounded-2xl border p-4 sm:p-5"
    >
      <h2 id="justificativa-titulo" className="text-foreground font-semibold">
        Por que este território recebeu esta classificação?
      </h2>
      {item ? (
        <>
          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-foreground truncate text-lg font-bold">{item.name}</p>
              <p className="text-foreground-secondary text-xs">{item.ufName}</p>
            </div>
            <RiskBadge level={item.risk} />
          </div>
          {item.coverage != null ? (
            <div className="mt-4">
              <div className="text-foreground-secondary mb-1 flex justify-between text-xs">
                <span>Cobertura {formatPercent(item.coverage)}</span>
                <span>Meta {meta}%</span>
              </div>
              <div className="bg-surface-sunken relative h-2 rounded-full">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.min(100, item.coverage)}%`,
                    background: item.risk
                      ? RISK_META[item.risk].mark
                      : 'var(--hpv-status-neutral, #888)',
                  }}
                />
                <span
                  aria-hidden="true"
                  className="bg-foreground absolute -top-0.5 h-3 w-0.5 rounded"
                  style={{ left: `${meta}%` }}
                />
              </div>
            </div>
          ) : null}
          <dl className="border-border mt-4 space-y-3 border-t pt-3 text-sm">
            <div>
              <dt className="text-foreground font-medium">Por que esta classe</dt>
              <dd className="text-foreground-secondary">
                {item.risk
                  ? RISK_META[item.risk].description
                  : 'Não classificado: cobertura acima de 100% ou sem dado, onde o numerador não descreve a população do município.'}
              </dd>
            </div>
            <div>
              <dt className="text-foreground font-medium">Distância da meta</dt>
              <dd className="text-foreground-secondary">
                {distancia === null
                  ? 'Sem dado.'
                  : distancia > 0
                    ? `Faltam ${distancia.toLocaleString('pt-BR')} pontos percentuais para os ${meta}%` +
                      (faltam ? ` (cerca de ${formatInteger(faltam)} pessoas).` : '.')
                    : 'A meta de 90% já foi atingida.'}
              </dd>
            </div>
            <div>
              <dt className="text-foreground font-medium">População-alvo</dt>
              <dd className="text-foreground-secondary">
                {formatInteger(item.targetPopulation)} pessoas de 9 a 14 anos · {item.ufName},{' '}
                {item.region || 'Brasil'}
              </dd>
            </div>
            {posicao && total ? (
              <div>
                <dt className="text-foreground font-medium">Posição no ranking</dt>
                <dd className="text-foreground-secondary">
                  {formatInteger(posicao)}º menos coberto de {formatInteger(total)} municípios.
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-foreground font-medium">Tendência</dt>
              <dd className="mt-0.5">
                <TrendIndicator trend={item.trend} />
              </dd>
            </div>
            {item.prediction != null ? (
              <div>
                <dt className="text-foreground font-medium">Estimativa do modelo</dt>
                <dd className="text-foreground-secondary">
                  {formatPercent(item.prediction)} para o próximo horizonte.
                </dd>
              </div>
            ) : null}
          </dl>
          <div className="border-border mt-4 grid grid-cols-2 gap-2 border-t pt-4">
            <AIAnalysisButton
              variant="inline"
              context={{
                kind: 'risco',
                id: item.id,
                label: `Risco de ${item.name}`,
                snapshot: { cobertura: item.coverage, predicao: item.prediction, risco: item.risk },
              }}
              draft={`Por que ${item.name} recebeu esta classificação de risco?`}
            />
            <Button asChild variant="ghost" size="toque">
              <Link to={`/municipios/${item.id}`}>Ver município</Link>
            </Button>
          </div>
        </>
      ) : (
        <EmptyState
          compact
          className="mt-4"
          title="Nenhum município selecionado"
          description="Escolha um município no ranking."
        />
      )}
    </section>
  )
}
