import L from 'leaflet'
import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { FeatureCollection, Geometry } from 'geojson'

import { ErrorState } from '@/components/layout/ErrorState'
import { Skeleton } from '@/components/ui/skeleton'

/** Um ponto do mapa de calor: o centro do município e o peso (pessoas) que ele carrega. */
export interface PontoDeCalor {
  id: string
  name: string
  uf: string
  lat: number
  lng: number
  peso: number
}

/** Do frio ao quente: fica transparente onde não há nada e satura onde mais gente falta. */
export const PALETA_DE_CALOR: ReadonlyArray<readonly [number, string]> = [
  [0.0, 'rgba(255, 237, 160, 0)'],
  [0.15, 'rgba(254, 217, 118, 0.75)'],
  [0.4, 'rgba(253, 141, 60, 0.88)'],
  [0.7, 'rgba(227, 26, 28, 0.94)'],
  [1.0, 'rgba(128, 0, 38, 1)'],
]

export const CSS_DA_PALETA = `linear-gradient(to right, ${PALETA_DE_CALOR.map(([p, c]) => `${c} ${p * 100}%`).join(', ')})`

/** A tabela de cores (256 degraus) que o canvas usa para pintar a intensidade acumulada. */
function montarGradiente(): Uint8ClampedArray {
  const c = document.createElement('canvas')
  c.width = 1
  c.height = 256
  const g = c.getContext('2d')!
  const grad = g.createLinearGradient(0, 0, 0, 256)
  for (const [pos, cor] of PALETA_DE_CALOR) grad.addColorStop(pos, cor)
  g.fillStyle = grad
  g.fillRect(0, 0, 1, 256)
  return g.getImageData(0, 0, 1, 256).data
}

function pincel(raio: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = raio * 2
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(raio, raio, 0, raio, raio, raio)
  grad.addColorStop(0, 'rgba(0,0,0,1)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, raio * 2, raio * 2)
  return c
}

interface Props {
  /** A malha de contorno (estados no Brasil, municípios dentro de um estado). */
  geoJsonUrl: string
  pontos: PontoDeCalor[]
  formatValue: (v: number | null) => string
  rotuloDoPeso: string
  onSelect?: (id: string) => void
  ariaLabel: string
  className?: string
}

/**
 * Mapa de calor — onde estão as pessoas que faltam vacinar.
 *
 * Cada município vira uma mancha centrada nele, com intensidade proporcional ao peso (pessoas); as
 * manchas se somam, então uma região com muitos municípios medianos esquenta tanto quanto uma
 * metrópole. É desenhado num canvas único (rápido mesmo com 5.570 pontos) por cima do contorno do
 * território. Sem dado, sem mancha: nunca zero inventado.
 */
export function MapaDeCalor({
  geoJsonUrl,
  pontos,
  formatValue,
  rotuloDoPeso,
  onSelect,
  ariaLabel,
  className,
}: Props) {
  const caixa = useRef<HTMLDivElement>(null)
  const tela = useRef<HTMLCanvasElement>(null)
  const mapa = useRef<L.Map | null>(null)
  const contorno = useRef<L.GeoJSON | null>(null)
  const dica = useRef<HTMLDivElement>(null)
  const dados = useRef({ pontos, formatValue, rotuloDoPeso, onSelect })
  const redesenhar = useRef<() => void>(() => {})
  const [pronto, setPronto] = useState(false)
  dados.current = { pontos, formatValue, rotuloDoPeso, onSelect }

  const {
    data: malha,
    isPending,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['geojson', geoJsonUrl],
    queryFn: async () => {
      const r = await fetch(geoJsonUrl)
      if (!r.ok) throw new Error(`Malha indisponível (${r.status})`)
      return (await r.json()) as FeatureCollection<Geometry>
    },
    staleTime: Infinity,
  })

  /* O mapa nasce uma vez. Sem animação de zoom: o canvas é redesenhado a cada passo e acompanha o mapa. */
  useEffect(() => {
    const no = caixa.current
    if (!no || mapa.current) return
    const novo = L.map(no, {
      zoomControl: true,
      attributionControl: false,
      scrollWheelZoom: false,
      zoomAnimation: false,
      fadeAnimation: false,
      zoomSnap: 0,
      keyboard: true,
    })
    mapa.current = novo
    const gradiente = montarGradiente()
    const pincelCache = new Map<number, HTMLCanvasElement>()
    const acumulo = document.createElement('canvas')
    let quadro = 0

    const desenhar = () => {
      quadro = 0
      const c = tela.current
      if (!c) return
      const tam = novo.getSize()
      if (c.width !== tam.x || c.height !== tam.y) {
        c.width = tam.x
        c.height = tam.y
      }
      acumulo.width = tam.x
      acumulo.height = tam.y
      const ga = acumulo.getContext('2d')!
      ga.clearRect(0, 0, tam.x, tam.y)
      const { pontos: ps } = dados.current
      const maximo = ps.reduce((m, p) => Math.max(m, p.peso), 0)
      const gc = c.getContext('2d')!
      gc.clearRect(0, 0, tam.x, tam.y)
      if (maximo <= 0) return
      const zoom = novo.getZoom()
      const raio = Math.round(Math.max(10, Math.min(54, 11 * 1.55 ** (zoom - 4))))
      let b = pincelCache.get(raio)
      if (!b) {
        b = pincel(raio)
        pincelCache.set(raio, b)
      }
      for (const p of ps) {
        const pt = novo.latLngToContainerPoint([p.lat, p.lng])
        if (pt.x < -raio || pt.y < -raio || pt.x > tam.x + raio || pt.y > tam.y + raio) continue
        /* Expoente < 1: sem ele, só os maiores municípios apareceriam e o resto sumiria na escala. */
        ga.globalAlpha = Math.min(1, 0.05 + 0.6 * (p.peso / maximo) ** 0.55)
        ga.drawImage(b, pt.x - raio, pt.y - raio)
      }
      const img = ga.getImageData(0, 0, tam.x, tam.y)
      const px = img.data
      for (let i = 3; i < px.length; i += 4) {
        const a = px[i]!
        if (a === 0) continue
        const j = a * 4
        px[i - 3] = gradiente[j]!
        px[i - 2] = gradiente[j + 1]!
        px[i - 1] = gradiente[j + 2]!
        px[i] = Math.min(255, gradiente[j + 3]! * 1.0)
      }
      gc.putImageData(img, 0, 0)
    }
    const agendar = () => {
      if (!quadro) quadro = requestAnimationFrame(desenhar)
    }
    redesenhar.current = agendar
    novo.on('move zoom resize viewreset', agendar)

    /* Dica: o município mais quente sob o ponteiro (num raio de 18 px). */
    const aoMover = (e: L.LeafletMouseEvent) => {
      const el = dica.current
      if (!el) return
      const { pontos: ps, formatValue: fmt, rotuloDoPeso: rotulo } = dados.current
      let melhor: PontoDeCalor | null = null
      let distancia = 18 * 18
      for (const p of ps) {
        const pt = novo.latLngToContainerPoint([p.lat, p.lng])
        const d = (pt.x - e.containerPoint.x) ** 2 + (pt.y - e.containerPoint.y) ** 2
        if (d < distancia && (!melhor || p.peso > melhor.peso || d < distancia)) {
          if (!melhor || d < distancia) {
            melhor = p
            distancia = d
          }
        }
      }
      if (!melhor) {
        el.style.display = 'none'
        return
      }
      el.style.display = 'block'
      el.style.left = `${Math.min(e.containerPoint.x + 12, novo.getSize().x - 190)}px`
      el.style.top = `${Math.max(4, e.containerPoint.y - 56)}px`
      /* Construção por DOM, e não `innerHTML` com template: não existe
         interpolação de texto em marcação aqui — qualquer novo campo que um
         dia entra na dica vem por `textContent` e nunca vira HTML. */
      const titulo = document.createElement('strong')
      titulo.textContent = `${melhor.name} (${melhor.uf})`
      const resto = document.createElement('br')
      const linha = document.createElement('span')
      linha.textContent = `${rotulo}: ${fmt(melhor.peso)}`
      el.replaceChildren(titulo, resto, linha)
    }
    novo.on('mousemove', aoMover)
    novo.on('mouseout', () => {
      if (dica.current) dica.current.style.display = 'none'
    })
    novo.on('click', (e: L.LeafletMouseEvent) => {
      const { pontos: ps, onSelect: aoSelecionar } = dados.current
      let melhor: PontoDeCalor | null = null
      let distancia = 22 * 22
      for (const p of ps) {
        const pt = novo.latLngToContainerPoint([p.lat, p.lng])
        const d = (pt.x - e.containerPoint.x) ** 2 + (pt.y - e.containerPoint.y) ** 2
        if (d < distancia) {
          melhor = p
          distancia = d
        }
      }
      if (melhor) aoSelecionar?.(melhor.id)
    })

    let espera: ReturnType<typeof setTimeout> | undefined
    const observador = new ResizeObserver(() => {
      clearTimeout(espera)
      espera = setTimeout(() => {
        novo.invalidateSize({ animate: false })
        const limites = contorno.current?.getBounds()
        if (limites?.isValid()) novo.fitBounds(limites, { padding: [4, 4], animate: false })
        agendar()
      }, 200)
    })
    observador.observe(no)
    return () => {
      clearTimeout(espera)
      cancelAnimationFrame(quadro)
      observador.disconnect()
      novo.remove()
      mapa.current = null
      contorno.current = null
    }
  }, [])

  /* O contorno do território: fino e neutro, para o calor ser a única coisa que chama atenção. */
  useEffect(() => {
    const instancia = mapa.current
    if (!instancia || !malha) return
    contorno.current?.remove()
    const camada = L.geoJSON(malha, {
      interactive: false,
      style: () => ({
        fillColor: 'var(--hpv-scale-none)',
        fillOpacity: 0.55,
        color: 'var(--hpv-border-strong)',
        weight: 0.6,
        opacity: 0.9,
      }),
    }).addTo(instancia)
    contorno.current = camada
    const limites = camada.getBounds()
    if (limites.isValid()) instancia.fitBounds(limites, { padding: [4, 4], animate: false })
    setPronto(true)
    redesenhar.current()
  }, [malha])

  useEffect(() => {
    redesenhar.current()
  }, [pontos, pronto])

  return (
    <div className={`relative ${className ?? ''}`}>
      {isPending ? <Skeleton className="absolute inset-0" /> : null}
      {isError ? (
        <div className="absolute inset-0 grid place-items-center p-4">
          <ErrorState
            compact
            error={new Error('Malha indisponível')}
            onRetry={() => void refetch()}
          />
        </div>
      ) : null}
      <div ref={caixa} role="img" aria-label={ariaLabel} className="size-full" />
      <canvas
        ref={tela}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[400]"
      />
      <div
        ref={dica}
        aria-hidden="true"
        className="hpv-map-tooltip pointer-events-none absolute z-[500] hidden w-44 text-xs"
        style={{ display: 'none' }}
      />
    </div>
  )
}
