import { ChevronLeft, X } from 'lucide-react'
import type { ReactNode } from 'react'

import { BotaoDaFonte } from '@/components/layout/BotaoDaFonte'
import { MapaCoropletico } from '@/components/map/MapaCoropletico'
import { CSS_DA_PALETA, MapaDeCalor } from '@/components/map/MapaDeCalor'
import { TrendIndicator } from '@/components/data/TrendIndicator'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { NO_DATA_TOKEN, RISK_META, SCALE_BANDS } from '@/constants/risk'
import { MALHA_DE_ESTADOS, malhaDaUf, ufPorSigla } from '@/constants/uf'
import type { useMapa } from '@/features/map/hooks/useMapa'
import {
  formatarCorte,
  formatarInteiro,
  formatarValor,
  intervaloDaFaixa,
  type IndicadorOpcao,
} from '@/features/map/indicadores'

/* Hachura do "sem dados": o mesmo desenho que o mapa usa. */
const HACHURA = {
  backgroundImage:
    'repeating-linear-gradient(135deg,transparent 0 3px,var(--hpv-border-strong) 3px 4px)',
}

/** A legenda: as cinco faixas do maior para o menor e "Sem dados". Uma coluna, para o nome da faixa nunca ser cortado. */
export function LegendaDoQuadro({
  indicador,
  cortes,
}: {
  indicador: IndicadorOpcao
  cortes: number[]
}) {
  const fmt = formatarCorte(indicador.value)
  return (
    <section
      aria-labelledby="legenda-titulo"
      className="border-border/70 bg-surface shadow-card rounded-2xl border p-4"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="legenda-titulo" className="text-foreground font-semibold">
          Legenda
        </h2>
        <span className="text-foreground-muted text-xs">{indicador.escala}</span>
      </div>
      <ul className="mt-3 grid gap-y-2 text-sm">
        {[...SCALE_BANDS].reverse().map((f) => (
          <li key={f.band} className="flex min-w-0 items-center gap-2">
            <span
              className="border-border-strong/40 size-4 shrink-0 rounded border"
              style={{ backgroundColor: f.token }}
              aria-hidden="true"
            />
            <span className="text-foreground font-medium">{f.label}</span>
            <span className="text-foreground-muted ml-auto text-xs whitespace-nowrap tabular-nums">
              {intervaloDaFaixa(
                SCALE_BANDS.findIndex((x) => x.band === f.band),
                cortes,
                fmt,
              )}
            </span>
          </li>
        ))}
        <li className="flex items-center gap-2">
          <span
            className="border-border-strong/40 size-4 shrink-0 rounded border"
            style={{ backgroundColor: NO_DATA_TOKEN, ...HACHURA }}
            aria-hidden="true"
          />
          <span className="text-foreground font-medium">Sem dados</span>
        </li>
      </ul>
    </section>
  )
}

/** A legenda do mapa de calor: uma barra do frio ao quente e o que ela mede. */
function LegendaDeCalor({ rotulo, maximo }: { rotulo: string; maximo: string }) {
  return (
    <div className="mt-3 px-1 text-xs" aria-label={`Legenda do mapa de calor — ${rotulo}`}>
      <div
        className="border-border h-3 w-full rounded-full border"
        style={{ backgroundImage: CSS_DA_PALETA, backgroundColor: 'var(--hpv-scale-none)' }}
        aria-hidden="true"
      />
      <div className="text-foreground-muted mt-1 flex justify-between gap-2 tabular-nums">
        <span>Sem concentração</span>
        <span className="text-foreground-secondary text-center">{rotulo}</span>
        <span>Maior concentração · {maximo}</span>
      </div>
    </div>
  )
}

/** A legenda sob o mapa, numa linha que quebra no celular: cor, nome da faixa e o intervalo dela. */
function LegendaEmLinha({ indicador, cortes }: { indicador: IndicadorOpcao; cortes: number[] }) {
  const fmt = formatarCorte(indicador.value)
  return (
    <ul
      aria-label={`Legenda — ${indicador.label} (${indicador.escala})`}
      className="mt-3 flex flex-wrap gap-x-4 gap-y-2 px-1 text-xs"
    >
      {SCALE_BANDS.map((f, i) => (
        <li key={f.band} className="flex items-center gap-1.5">
          <span
            className="border-border-strong/40 size-3.5 shrink-0 rounded border"
            style={{ backgroundColor: f.token }}
            aria-hidden="true"
          />
          <span className="text-foreground font-medium">{f.label}</span>
          <span className="text-foreground-muted tabular-nums">
            {intervaloDaFaixa(i, cortes, fmt)}
          </span>
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span
          className="border-border-strong/40 size-3.5 shrink-0 rounded border"
          style={{ backgroundColor: NO_DATA_TOKEN, ...HACHURA }}
          aria-hidden="true"
        />
        <span className="text-foreground font-medium">Sem dados</span>
      </li>
    </ul>
  )
}

/**
 * O que o mouse mostraria, fixado: ao escolher um município (no mapa ou na tabela) o cartão fica
 * sobre o mapa sem depender de passar o mouse, com os números que a pessoa procura.
 */
function CartaoDoSelecionado({ m }: { m: ReturnType<typeof useMapa> }) {
  const s = m.selecionado
  if (!s) return null
  const posicao =
    s.coverage === null
      ? null
      : m.doTerritorio.filter((i) => i.coverage !== null && i.coverage < s.coverage!).length + 1
  const comCobertura = m.doTerritorio.filter((i) => i.coverage !== null).length
  const faltam =
    s.coverage !== null && s.targetPopulation && s.coverage < 90
      ? Math.round(((90 - s.coverage) / 100) * s.targetPopulation)
      : null
  const linhas: Array<[string, ReactNode]> = [
    ['Cobertura atual', formatarValor('cobertura-atual')(s.coverage)],
    ['Risco', s.risk ? RISK_META[s.risk].label : 'Não classificado'],
    ['Tendência', <TrendIndicator key="t" trend={s.trend} />],
    ['População-alvo', formatarValor('populacao-alvo')(s.targetPopulation)],
  ]
  if (faltam !== null) linhas.push(['Faltam para 90%', `${formatarInteiro(faltam)} pessoas`])
  if (posicao) linhas.push(['Posição no estado', `${posicao}º menos coberto de ${comCobertura}`])
  return (
    <div className="border-border bg-surface/95 text-foreground shadow-raised absolute !h-auto top-3 left-3 z-[1000] w-64 max-w-[calc(100%-1.5rem)] rounded-xl border p-3 text-sm backdrop-blur">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{s.name}</p>
          <p className="text-foreground-muted text-xs">{ufPorSigla(s.uf)?.nome ?? s.uf}</p>
        </div>
        <button
          type="button"
          onClick={m.limparSelecao}
          aria-label="Fechar o cartão do município"
          className="text-foreground-muted hover:text-foreground -mt-1 -mr-1 flex size-7 items-center justify-center rounded-md"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <dl className="mt-2 space-y-1">
        {linhas.map(([rotulo, valor]) => (
          <div key={rotulo} className="flex items-baseline justify-between gap-3">
            <dt className="text-foreground-secondary">{rotulo}</dt>
            <dd className="text-right font-semibold tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/**
 * O mapa: em que nível está (Brasil ou um estado, com volta), o território
 * pintado e a fonte. No celular o mapa ocupa a largura toda e 60% da altura
 * da tela; escolher um estado abre os municípios dele.
 */
export function QuadroDoMapa({ m }: { m: ReturnType<typeof useMapa> }) {
  const { indicador, estado, nomeDoEstado } = m
  return (
    <section
      aria-labelledby="quadro-titulo"
      className="border-border/70 bg-surface shadow-card flex min-w-0 flex-col rounded-2xl border p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="min-w-0">
          <h2 id="quadro-titulo" className="text-foreground font-semibold">
            {m.modo === 'calor'
              ? 'Mapa de calor · onde faltam pessoas'
              : `${indicador.label} por ${estado ? 'município' : 'estado'}`}
          </h2>
          <p className="text-foreground-muted text-xs">
            {nomeDoEstado ?? 'Brasil'} ·{' '}
            {m.modo === 'calor' ? 'pessoas por município' : indicador.unit}
          </p>
        </div>
        {estado ? (
          <Button variant="outline" size="toque" onClick={m.voltarAoBrasil}>
            <ChevronLeft className="size-4" aria-hidden="true" />
            Voltar ao Brasil
          </Button>
        ) : (
          <span className="text-foreground-muted text-xs">
            Escolha um estado para abrir os municípios
          </span>
        )}
      </div>

      <div className="border-border bg-surface-sunken relative mt-3 h-[62svh] max-h-[640px] min-h-[340px] overflow-hidden rounded-lg border xl:h-auto xl:max-h-none xl:flex-1 [&>*]:h-full">
        <CartaoDoSelecionado m={m} />
        {m.isPending || (m.modo === 'calor' && m.carregandoCalor) ? (
          <Skeleton className="size-full" />
        ) : m.modo === 'calor' ? (
          <MapaDeCalor
            geoJsonUrl={estado ? malhaDaUf(estado) : MALHA_DE_ESTADOS}
            pontos={m.pontosDeCalor}
            formatValue={(v) => (v === null ? 'Sem dados' : `${formatarInteiro(v)} pessoas`)}
            rotuloDoPeso={
              m.baseDoCalor === 'faltam' ? 'Sem a 1ª dose' : 'Faltam para a meta de 90%'
            }
            onSelect={m.aoSelecionarPorId}
            ariaLabel={`Mapa de calor das pessoas que faltam vacinar${nomeDoEstado ? ` em ${nomeDoEstado}` : ' no Brasil'}. Cada município é uma mancha, mais quente onde mais gente falta. A lista abaixo traz os mesmos dados.`}
          />
        ) : (
          <MapaCoropletico
            geoJsonUrl={estado ? malhaDaUf(estado) : MALHA_DE_ESTADOS}
            silhouette={false}
            data={m.dadosDoMapa}
            thresholds={m.cortes}
            indicatorLabel={indicador.label}
            formatValue={m.fmt}
            selectedId={estado ? m.selecionadoId : null}
            onSelect={m.aoClicarNoMapa}
            ariaLabel={
              estado
                ? `Mapa de ${indicador.label.toLowerCase()} por município de ${nomeDoEstado}. A lista abaixo traz os mesmos dados para navegação por teclado.`
                : `Mapa do Brasil por estado, com ${indicador.label.toLowerCase()}. Escolha um estado para abrir seus municípios. A lista abaixo traz os mesmos dados.`
            }
          />
        )}
      </div>

      {m.modo === 'calor' ? (
        <LegendaDeCalor
          rotulo={
            m.baseDoCalor === 'faltam'
              ? 'pessoas sem a 1ª dose'
              : 'pessoas para chegar à meta de 90%'
          }
          maximo={`${formatarInteiro(m.pontosDeCalor.reduce((t, p) => Math.max(t, p.peso), 0))} pessoas`}
        />
      ) : (
        <LegendaEmLinha indicador={indicador} cortes={m.cortes} />
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <BotaoDaFonte
          source={m.data?.source ?? 'Fonte não informada'}
          sourceUrl={m.data?.sourceUrl ?? undefined}
        />
        {m.data?.period ? (
          <span className="text-foreground-muted text-xs">Período: {m.data.period}</span>
        ) : null}
      </div>
    </section>
  )
}
