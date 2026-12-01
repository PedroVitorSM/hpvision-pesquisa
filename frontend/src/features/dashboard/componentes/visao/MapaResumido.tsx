import { Hint } from '@/components/ui/tooltip'
import { useCallback, useMemo } from 'react'
import { ArrowRight } from 'lucide-react'
import { useNavigate } from 'react-router'

import { BotaoDaFonte } from '@/components/layout/BotaoDaFonte'
import { LegendaDoMapa } from '@/components/map/LegendaDoMapa'
import { MapaCoropletico } from '@/components/map/MapaCoropletico'
import { Link } from '@/components/ui/link'
import { MALHA_DE_ESTADOS, malhaDaUf, ufPorCodigo, ufPorSigla } from '@/constants/uf'
import { somarPorEstado, useValoresDoMapa } from '@/features/map/agregacao'
import { useAppliedFilters } from '@/hooks/useGlobalFilters'
import { useFilterStore } from '@/stores/filterStore'
import { formatPercent } from '@/utils/format'

const LIMIARES_PADRAO = [50, 65, 75, 85]
const NA_LISTA = 8

/**
 * O mapa da cobertura: por UF no Brasil, por município quando há UF no filtro.
 * O mapa ocupa a altura toda do cartão, com folga mínima, e ao lado fica a
 * lista dos territórios com menor cobertura (os mesmos dados do mapa), para o
 * cartão não ter vazio. A legenda fica embaixo, não por cima do território.
 */
export function MapaResumido({
  fonte,
  fonteUrl,
  meta,
}: {
  fonte: string
  fonteUrl?: string | null
  /** Meta de cobertura, em %, para contar quantos territórios a alcançaram. */
  meta?: number | null
}) {
  const navigate = useNavigate()
  const aplicarFiltro = useFilterStore((state) => state.applyNow)
  const { data } = useValoresDoMapa('cobertura-atual')
  const { uf } = useAppliedFilters()
  const territorios = useMemo(
    () =>
      uf
        ? (data?.items
            .filter((i) => i.uf === uf)
            .map((i) => ({ id: i.municipalityId, name: i.name, value: i.value })) ?? [])
        : somarPorEstado(data?.items ?? [], 'cobertura-atual'),
    [data, uf],
  )
  const formatar = useCallback((v: number | null) => formatPercent(v, 'Sem dados'), [])
  const limiares = data?.thresholds ?? LIMIARES_PADRAO

  const menores = useMemo(
    () =>
      territorios
        .filter((t): t is typeof t & { value: number } => t.value != null)
        .sort((a, b) => a.value - b.value)
        .slice(0, NA_LISTA),
    [territorios],
  )

  const valores = territorios.filter((t): t is typeof t & { value: number } => t.value != null)
  const maior = valores.reduce<(typeof valores)[number] | null>(
    (m, t) => (m === null || t.value > m.value ? t : m),
    null,
  )
  const menor = valores.reduce<(typeof valores)[number] | null>(
    (m, t) => (m === null || t.value < m.value ? t : m),
    null,
  )
  const acimaDaMeta = meta != null ? valores.filter((t) => t.value >= meta).length : null

  /* Clicar numa UF aplica o filtro e o mapa passa a mostrar os municípios dela; num município, abre a ficha. */
  const abrir = (t: { id: string }) => {
    if (uf) void navigate(`/municipios/${t.id}`)
    else aplicarFiltro({ uf: ufPorCodigo(t.id)?.sigla ?? null })
  }

  const ordenados = valores.map((t) => t.value).sort((a, b) => a - b)
  const mediana =
    ordenados.length === 0
      ? null
      : ordenados.length % 2
        ? ordenados[(ordenados.length - 1) / 2]!
        : (ordenados[ordenados.length / 2 - 1]! + ordenados[ordenados.length / 2]!) / 2
  const media = ordenados.length ? ordenados.reduce((t, v) => t + v, 0) / ordenados.length : null
  const abaixoDe70 = valores.filter((t) => t.value < 70).length
  const unidadeNome = uf ? 'municípios' : 'UFs'

  const tiles: [string, string, string][] = [
    ['Maior cobertura', maior?.name ?? '—', maior ? formatPercent(maior.value) : ''],
    ['Menor cobertura', menor?.name ?? '—', menor ? formatPercent(menor.value) : ''],
    [
      'Amplitude',
      maior && menor ? `${(maior.value - menor.value).toFixed(1).replace('.', ',')} p.p.` : '—',
      'entre a maior e a menor',
    ],
    [
      meta != null ? `Alcançaram ${formatPercent(meta)}` : 'Alcançaram a meta',
      acimaDaMeta != null ? `${acimaDaMeta} de ${valores.length}` : '—',
      uf ? 'municípios' : 'UFs',
    ],
    ['Mediana', mediana !== null ? formatPercent(mediana) : '—', `metade dos ${unidadeNome} acima`],
    ['Média simples', media !== null ? formatPercent(media) : '—', `entre os ${unidadeNome}, sem pesar população`],
    ['Abaixo de 70%', `${abaixoDe70} de ${valores.length}`, unidadeNome],
    [
      'Sem dado',
      String(territorios.length - valores.length),
      territorios.length - valores.length === 1 ? 'território não medido' : 'territórios não medidos',
    ],
  ]

  return (
    <section
      aria-labelledby="mapa-titulo"
      className="border-border/70 bg-surface shadow-card flex min-w-0 flex-col overflow-hidden rounded-2xl border"
    >
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="mapa-titulo" className="text-foreground text-lg font-semibold">
            Distribuição territorial
          </h2>
          {uf ? (
            <button
              type="button"
              onClick={() => aplicarFiltro({ uf: null })}
              className="border-border text-foreground-secondary hover:bg-accent hover:text-foreground rounded-full border px-3 py-1 text-xs font-medium transition-colors"
            >
              Ver o Brasil todo
            </button>
          ) : null}
        </div>
        <p className="text-foreground-muted mt-1 text-sm leading-relaxed">
          Cobertura observada {uf ? `por município de ${uf}` : 'por unidade da federação'}, sob os
          filtros ativos.
        </p>

        <div className="mt-4 grid gap-5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div className="bg-surface-sunken/60 overflow-hidden rounded-xl">
            <MapaCoropletico
              className="h-80 md:h-[26rem]"
              margem={2}
              geoJsonUrl={uf ? malhaDaUf(uf) : MALHA_DE_ESTADOS}
              silhouette={false}
              data={territorios}
              thresholds={limiares}
              indicatorLabel="Cobertura"
              formatValue={formatar}
              ariaLabel={
                uf
                  ? `Mapa da cobertura vacinal por município de ${ufPorSigla(uf)?.nome ?? uf}. O detalhamento por território está disponível na tabela de municípios.`
                  : 'Mapa da cobertura vacinal por unidade da federação. O detalhamento por território está disponível na tabela de municípios.'
              }
            />
          </div>

          <div className="flex min-w-0 flex-col">
            <h3 className="text-foreground-secondary text-sm font-semibold">
              {uf ? 'Municípios com menor cobertura' : 'UFs com menor cobertura'}
            </h3>
            <ol className="mt-3 flex flex-1 flex-col justify-between gap-3">
              {menores.map((t) => (
                <li key={t.id} className="min-w-0">
                  <Hint
                    content={uf ? `Abrir a ficha de ${t.name}` : `Ver os municípios de ${t.name}`}
                  >
                    <button
                      type="button"
                      onClick={() => abrir(t)}
                      className="hover:bg-accent focus-visible:ring-ring -mx-2 block w-[calc(100%+1rem)] rounded-lg px-2 py-1.5 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none"
                    >
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="text-foreground min-w-0 truncate">{t.name}</span>
                        <span className="text-foreground font-semibold tabular-nums">
                          {formatPercent(t.value)}
                        </span>
                      </div>
                      <div className="bg-surface-sunken mt-1.5 h-1.5 overflow-hidden rounded-full">
                        <div
                          className="from-destaque-claro to-destaque h-full rounded-full bg-gradient-to-r"
                          style={{ width: `${Math.max(0, Math.min(100, t.value))}%` }}
                        />
                      </div>
                    </button>
                  </Hint>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-start">
          <LegendaDoMapa
            emLinha
            title="Cobertura"
            thresholds={limiares}
            formatThreshold={(v) => `${v}%`}
          />
          <dl className="grid grid-cols-2 content-start gap-2.5 sm:grid-cols-4">
            {tiles.map(([rotulo, valor, nota]) => (
              <div
                key={rotulo}
                className="bg-surface-alt flex min-w-0 flex-col rounded-xl px-3 py-2.5"
              >
                <dt className="text-foreground-muted text-xs">{rotulo}</dt>
                <dd className="text-foreground mt-1 truncate text-base font-semibold">{valor}</dd>
                {nota ? <dd className="text-foreground-muted mt-0.5 text-xs">{nota}</dd> : null}
              </div>
            ))}
          </dl>
        </div>
        <div className="mt-3 flex justify-end px-1">
          <BotaoDaFonte source={fonte} sourceUrl={fonteUrl ?? undefined} />
        </div>
      </div>
      <Link
        to="/mapa"
        className="border-border text-foreground-secondary hover:bg-surface-alt hover:text-foreground mt-auto flex min-h-12 items-center justify-center gap-1.5 border-t text-sm font-medium transition-colors"
      >
        Abrir mapa completo
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </section>
  )
}
