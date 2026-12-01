import L from 'leaflet'
import { useEffect, useMemo, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { Feature, FeatureCollection, Geometry } from 'geojson'

import { ErrorState } from '@/components/layout/ErrorState'
import { Skeleton } from '@/components/ui/skeleton'
import { SCALE_BANDS, bandForValue } from '@/constants/risk'
import { useResolvedTokens } from '@/hooks/useResolvedTokens'
import { cn } from '@/utils/cn'

/** Um território pintado: id da malha, nome, valor e linhas extras da dica. */
export interface ValorDoTerritorio {
  id: string
  name: string
  value: number | null
  detail?: { label: string; value: string }[]
}

const TOKENS = [
  '--hpv-scale-1',
  '--hpv-scale-2',
  '--hpv-scale-3',
  '--hpv-scale-4',
  '--hpv-scale-5',
  '--hpv-scale-none',
  '--hpv-chart-surface',
  '--hpv-fg',
]

type Propriedades = Record<string, unknown>
type Feicao = Feature<Geometry, Propriedades | null>
type CaminhoComFeicao = L.Path & { feature?: Feicao }

/** Código do território em qualquer das malhas usadas (IBGE estados/municípios). */
function idDaFeicao(feicao: Feicao): string | null {
  const p = feicao.properties ?? {}
  const id = p.codarea ?? p.CD_MUN ?? p.GEOCODIGO ?? p.id ?? p.codigo ?? feicao.id
  return id == null ? null : String(id)
}

function escapar(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

interface MapaCoropleticoProps {
  geoJsonUrl: string
  data: ValorDoTerritorio[]
  thresholds: number[]
  indicatorLabel: string
  formatValue: (valor: number | null) => string
  selectedId?: string | null
  onSelect?: (id: string) => void
  ariaLabel: string
  /** Começa em silhueta neutra e só pinta as faixas com o ponteiro em cima. */
  silhouette?: boolean
  /** Folga, em px, entre o território e a borda do mapa. */
  margem?: number
  className?: string
}

/**
 * Mapa coroplético em Leaflet — `S` de `agregacao-qDvQEG03.js`.
 *
 * O Leaflet escreve `fill` direto no SVG e não reavalia `var()`; por isso as
 * cores entram resolvidas (`useResolvedTokens`) e a malha é repintada quando o
 * tema troca, sem refazer as camadas. Sem dado é "Sem dados", com a cor
 * neutra — nunca a faixa mais baixa.
 */
export function MapaCoropletico({
  geoJsonUrl,
  data,
  thresholds,
  indicatorLabel,
  formatValue,
  selectedId,
  onSelect,
  ariaLabel,
  silhouette = false,
  margem = 12,
  className,
}: MapaCoropleticoProps) {
  const caixa = useRef<HTMLDivElement>(null)
  const mapa = useRef<L.Map | null>(null)
  const camada = useRef<L.GeoJSON | null>(null)
  const selecionado = useRef(selectedId ?? null)
  const aoSelecionar = useRef(onSelect)
  useEffect(() => {
    aoSelecionar.current = onSelect
  }, [onSelect])
  const pintado = useRef(!silhouette)
  const repintar = useRef<(() => void) | null>(null)
  const tokens = useResolvedTokens(TOKENS)

  const {
    data: malha,
    isPending,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['geojson', geoJsonUrl],
    queryFn: async () => {
      const resposta = await fetch(geoJsonUrl)
      if (!resposta.ok) throw new Error(`Malha indisponível (${resposta.status})`)
      return (await resposta.json()) as FeatureCollection<Geometry, Propriedades | null>
    },
    staleTime: Infinity,
  })

  const porId = useMemo(() => new Map(data.map((item) => [item.id, item])), [data])
  const corDe = useMemo(() => {
    const faixas = [1, 2, 3, 4, 5].map((n) => tokens[`--hpv-scale-${n}`])
    return (valor: number | null) => {
      const faixa = bandForValue(valor, thresholds)
      if (faixa === null) return tokens['--hpv-scale-none'] || 'var(--hpv-scale-none)'
      const indice = SCALE_BANDS.findIndex((entrada) => entrada.band === faixa)
      return faixas[indice] || 'var(--hpv-scale-none)'
    }
  }, [thresholds, tokens])
  const atual = useRef({ tokens, corDe })

  useEffect(() => {
    atual.current = { tokens, corDe }
    repintar.current?.()
  }, [corDe, tokens])

  /* O mapa nasce uma vez; o redimensionamento refaz o enquadramento. */
  useEffect(() => {
    const no = caixa.current
    if (!no || mapa.current) return
    const novo = L.map(no, {
      zoomControl: true,
      attributionControl: false,
      scrollWheelZoom: false,
      zoomSnap: 0,
      keyboard: true,
    })
    mapa.current = novo
    let espera: ReturnType<typeof setTimeout> | undefined
    const observador = new ResizeObserver(() => {
      clearTimeout(espera)
      espera = setTimeout(() => {
        novo.invalidateSize({ animate: false })
        const limites = camada.current?.getBounds()
        if (limites?.isValid())
          novo.fitBounds(limites, { padding: [margem, margem], animate: false })
      }, 240)
    })
    observador.observe(no)
    return () => {
      clearTimeout(espera)
      observador.disconnect()
      novo.remove()
      mapa.current = null
      camada.current = null
    }
  }, [])

  useEffect(() => {
    const instancia = mapa.current
    if (!instancia || !malha) return
    camada.current?.remove()

    const cores = () => {
      const { tokens: lidos } = atual.current
      return {
        superficie: lidos['--hpv-chart-surface'] || '#ffffff',
        tinta: lidos['--hpv-fg'] || '#131d2b',
        neutro: lidos['--hpv-scale-none'] || 'var(--hpv-scale-none)',
      }
    }
    const estiloDe = (id: string | null): L.PathOptions => {
      const item = id ? porId.get(id) : undefined
      const ativo = id !== null && id === selecionado.current
      const { superficie, tinta, neutro } = cores()
      const preenchimento = pintado.current ? atual.current.corDe(item?.value ?? null) : neutro
      return {
        fillColor: preenchimento,
        fillOpacity: ativo ? 0 : 1,
        color: ativo ? tinta : pintado.current ? superficie : preenchimento,
        weight: ativo ? 2.5 : 0.5,
        opacity: 1,
      }
    }

    const nova = L.geoJSON(malha, {
      style: (feicao) => estiloDe(feicao ? idDaFeicao(feicao) : null),
      onEachFeature: (feicao, camadaDaFeicao) => {
        const id = idDaFeicao(feicao)
        if (!id) return
        const item = porId.get(id)
        const nome = item?.name ?? 'Território sem identificação'
        const linhas = [
          `<span class="hpv-map-tooltip__label">${escapar(indicatorLabel)}</span>`,
          `<span class="hpv-map-tooltip__value">${escapar(formatValue(item?.value ?? null))}</span>`,
          ...(item?.detail ?? []).map(
            (extra) =>
              `<span class="hpv-map-tooltip__label">${escapar(extra.label)}</span><span class="hpv-map-tooltip__value">${escapar(extra.value)}</span>`,
          ),
        ].join('')
        const caminho = camadaDaFeicao as L.Path
        caminho.bindTooltip(
          `<strong class="hpv-map-tooltip__title">${escapar(nome)}</strong><div class="hpv-map-tooltip__grid">${linhas}</div>`,
          { sticky: true, direction: 'top', className: 'hpv-map-tooltip', opacity: 1 },
        )
        caminho.on('click', () => aoSelecionar.current?.(id))
        caminho.on('mouseover', () => {
          caminho.setStyle({ weight: 2, color: cores().tinta, fillOpacity: 0.12 })
          caminho.bringToFront()
        })
        caminho.on('mouseout', () => caminho.setStyle(estiloDe(id)))
      },
    })
    nova.addTo(instancia)
    camada.current = nova

    const pintarTudo = () => {
      nova.eachLayer((filha) => {
        const feicao = (filha as CaminhoComFeicao).feature
        ;(filha as L.Path).setStyle(estiloDe(feicao ? idDaFeicao(feicao) : null))
      })
    }
    repintar.current = pintarTudo

    const no = caixa.current
    const entrar = () => {
      if (pintado.current) return
      pintado.current = true
      pintarTudo()
    }
    const sair = () => {
      if (!silhouette || !pintado.current) return
      pintado.current = false
      pintarTudo()
    }
    if (silhouette && no) {
      no.addEventListener('pointerenter', entrar)
      no.addEventListener('pointerleave', sair)
    }

    const limites = nova.getBounds()
    if (limites.isValid()) instancia.fitBounds(limites, { padding: [margem, margem] })

    return () => {
      if (no) {
        no.removeEventListener('pointerenter', entrar)
        no.removeEventListener('pointerleave', sair)
      }
      repintar.current = null
      nova.remove()
    }
  }, [porId, formatValue, malha, indicatorLabel, silhouette, margem])

  useEffect(() => {
    pintado.current = !silhouette
    repintar.current?.()
  }, [geoJsonUrl, silhouette])

  /* Trocar a seleção só mexe no contorno, sem refazer a camada. */
  useEffect(() => {
    selecionado.current = selectedId ?? null
    const atualCamada = camada.current
    if (!atualCamada) return
    const lidos = atual.current.tokens
    const superficie = lidos['--hpv-chart-surface'] || '#ffffff'
    const tinta = lidos['--hpv-fg'] || '#131d2b'
    atualCamada.eachLayer((filha) => {
      const feicao = (filha as CaminhoComFeicao).feature
      if (!feicao) return
      const id = idDaFeicao(feicao)
      const ativo = id !== null && id === selectedId
      ;(filha as L.Path).setStyle({
        weight: ativo ? 2.5 : 0.5,
        color: ativo ? tinta : superficie,
        fillOpacity: ativo ? 0 : 1,
      })
      if (ativo) (filha as L.Path).bringToFront()
    })
  }, [selectedId])

  if (isError)
    return (
      <ErrorState
        className={className}
        title="Não foi possível carregar a malha territorial."
        description="O arquivo de geometria dos municípios não está disponível."
        details={`GeoJSON: ${geoJsonUrl}`}
        onRetry={() => void refetch()}
      />
    )

  return (
    <div
      className={cn(
        'border-border relative isolate overflow-hidden rounded-lg border bg-transparent',
        className,
      )}
    >
      {isPending ? <Skeleton className="absolute inset-0 z-10" /> : null}
      <div ref={caixa} role="img" aria-label={ariaLabel} className="size-full bg-transparent" />
    </div>
  )
}
