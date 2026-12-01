import { MapPin } from 'lucide-react'

import { RiskBadge } from '@/components/data/RiskBadge'
import { TrendIndicator } from '@/components/data/TrendIndicator'
import { Button } from '@/components/ui/button'
import { Link } from '@/components/ui/link'
import { ufPorSigla } from '@/constants/uf'
import { formatarValor, type IndicadorOpcao } from '@/features/map/indicadores'

import type { MapFeatureValue } from '@/types/domain'

/** O município escolhido no mapa ou na lista, com os atalhos para a ficha e a comparação. */
export function FichaDoTerritorio({
  selecionado,
  indicador,
}: {
  selecionado: MapFeatureValue | null
  indicador: IndicadorOpcao
}) {
  if (!selecionado)
    return (
      <section
        id="territorio"
        aria-label="Território selecionado"
        className="border-border text-foreground-secondary flex items-start gap-3 rounded-2xl border border-dashed p-4 text-sm"
      >
        <MapPin className="text-foreground-muted mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          <span className="text-foreground block font-semibold">Nenhum território selecionado</span>
          Escolha um município no mapa ou na lista para ver seus indicadores.
        </p>
      </section>
    )

  const numeros = [
    { rotulo: indicador.label, valor: formatarValor(indicador.value)(selecionado.value) },
    indicador.value !== 'cobertura-atual'
      ? { rotulo: 'Cobertura atual', valor: formatarValor('cobertura-atual')(selecionado.coverage) }
      : null,
    indicador.value !== 'populacao-alvo'
      ? {
          rotulo: 'População-alvo',
          valor: formatarValor('populacao-alvo')(selecionado.targetPopulation),
        }
      : null,
  ].filter((x) => x !== null)

  return (
    <section
      id="territorio"
      aria-label={`Território: ${selecionado.name}`}
      className="border-border/70 bg-surface shadow-card rounded-2xl border p-4"
    >
      <p className="text-foreground-muted text-xs font-semibold uppercase">
        {ufPorSigla(selecionado.uf)?.nome ?? selecionado.uf}
      </p>
      <h2 className="text-foreground text-xl font-bold">{selecionado.name}</h2>
      <dl className="mt-3 grid grid-cols-2 gap-3">
        {numeros.map((n) => (
          <div key={n.rotulo}>
            <dt className="text-foreground-muted text-xs">{n.rotulo}</dt>
            <dd className="text-foreground text-lg font-bold tabular-nums">{n.valor}</dd>
          </div>
        ))}
        <div>
          <dt className="text-foreground-muted text-xs">Tendência</dt>
          <dd className="mt-1">
            <TrendIndicator trend={selecionado.trend} />
          </dd>
        </div>
        <div>
          <dt className="text-foreground-muted text-xs">Risco</dt>
          <dd className="mt-1">
            <RiskBadge level={selecionado.risk} />
          </dd>
        </div>
      </dl>
      <div className="border-border mt-4 grid grid-cols-2 gap-2 border-t pt-4">
        <Button asChild size="toque">
          <Link to={`/municipios/${selecionado.municipalityId}`}>Ver município</Link>
        </Button>
        <Button asChild variant="outline" size="toque">
          <Link to={`/comparar?municipios=${selecionado.municipalityId}`}>Comparar</Link>
        </Button>
      </div>
    </section>
  )
}
