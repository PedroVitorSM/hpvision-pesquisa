import { ArrowRight, MapPin } from 'lucide-react'

import { RiskBadge } from '@/components/data/RiskBadge'
import { TrendIndicator } from '@/components/data/TrendIndicator'
import { Button } from '@/components/ui/button'
import { Link } from '@/components/ui/link'
import { RISK_META } from '@/constants/risk'
import { ufPorSigla } from '@/constants/uf'
import { formatInteger } from '@/utils/format'
import type { useMapa } from '@/features/map/hooks/useMapa'
import { formatarValor, type IndicadorOpcao } from '@/features/map/indicadores'

function ListaDeTerritorios({
  titulo,
  itens,
  fmt,
  aoAbrir,
}: {
  titulo: string
  itens: Array<{ id: string; name: string; value: number | null }>
  fmt: (v: number | null) => string
  aoAbrir: (id: string) => void
}) {
  if (itens.length === 0) return null
  return (
    <div>
      <h3 className="text-foreground-muted mb-1 text-xs font-semibold tracking-wide uppercase">
        {titulo}
      </h3>
      <ol className="divide-border divide-y">
        {itens.map((t, i) => (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => aoAbrir(t.id)}
              className="hover:bg-surface-alt focus-visible:ring-ring flex min-h-11 w-full items-center gap-2 rounded-md px-1 text-left text-sm focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="text-foreground-muted w-5 shrink-0 tabular-nums">{i + 1}</span>
              <span className="text-foreground min-w-0 flex-1 truncate font-medium">{t.name}</span>
              <span className="text-foreground-secondary font-semibold tabular-nums">
                {fmt(t.value)}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** Quantos municípios do recorte estão em cada classe de risco: preenche o painel e mostra a proporção. */
function MunicipiosPorRisco({ m }: { m: ReturnType<typeof useMapa> }) {
  const classificados = m.doTerritorio.filter((i) => i.risk !== null)
  if (classificados.length === 0) return null
  const niveis = (['baixo', 'moderado', 'elevado', 'critico'] as const).map((nivel) => ({
    nivel,
    n: classificados.filter((i) => i.risk === nivel).length,
  }))
  const semClasse = m.doTerritorio.length - classificados.length
  return (
    <div>
      <h3 className="text-foreground-muted mb-2 text-xs font-semibold tracking-wide uppercase">
        Municípios por risco
      </h3>
      <ul className="space-y-2">
        {niveis.map(({ nivel, n }) => (
          <li key={nivel} className="text-sm">
            <div className="flex items-baseline justify-between">
              <span className="text-foreground">{RISK_META[nivel].label}</span>
              <span className="text-foreground-secondary tabular-nums">
                {formatInteger(n)} · {Math.round((100 * n) / classificados.length)}%
              </span>
            </div>
            <div className="bg-surface-sunken mt-1 h-1.5 overflow-hidden rounded-full">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${(100 * n) / classificados.length}%`,
                  background: RISK_META[nivel].mark,
                }}
              />
            </div>
          </li>
        ))}
      </ul>
      {semClasse > 0 ? (
        <p className="text-foreground-muted mt-2 text-xs">
          {formatInteger(semClasse)} sem classe (cobertura acima de 100% ou sem dado).
        </p>
      ) : null}
    </div>
  )
}

/**
 * O painel ao lado do mapa. Nunca fica vazio: sem município escolhido mostra o resumo do recorte
 * (os piores e os melhores do nível em que o mapa está, clicáveis); com um escolhido, a ficha dele.
 */
export function PainelDoTerritorio({
  m,
  indicador,
}: {
  m: ReturnType<typeof useMapa>
  indicador: IndicadorOpcao
}) {
  const { selecionado } = m

  if (!selecionado) {
    const escopo = m.nomeDoEstado ?? 'Brasil'
    const nivel = m.estado ? 'municípios' : 'estados'
    const tituloPior =
      indicador.value === 'populacao-alvo' ? `Menores ${nivel}` : `Mais atenção · ${nivel}`
    const tituloMelhor =
      indicador.value === 'populacao-alvo' ? `Maiores ${nivel}` : `Melhores · ${nivel}`
    return (
      <section
        id="territorio"
        aria-label={`Destaques — ${escopo}`}
        className="border-border/70 bg-surface shadow-card space-y-4 rounded-2xl border p-4"
      >
        <div className="flex items-start gap-2">
          <MapPin className="text-foreground-muted mt-1 size-4 shrink-0" aria-hidden="true" />
          <div>
            <h2 className="text-foreground font-semibold">{escopo}</h2>
            <p className="text-foreground-muted text-xs">
              {m.estado
                ? 'Toque num município do mapa ou da lista para ver os indicadores dele.'
                : 'Toque num estado do mapa ou da lista para abrir os municípios.'}
            </p>
          </div>
        </div>
        <ListaDeTerritorios
          titulo={tituloPior}
          itens={m.piores}
          fmt={m.fmt}
          aoAbrir={m.aoClicarNoMapa}
        />
        <ListaDeTerritorios
          titulo={tituloMelhor}
          itens={m.melhores}
          fmt={m.fmt}
          aoAbrir={m.aoClicarNoMapa}
        />
        <MunicipiosPorRisco m={m} />
      </section>
    )
  }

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

  const medidos = m.doTerritorio.filter((i) => i.coverage !== null)
  const cobertura = selecionado.coverage
  const posicao =
    cobertura === null ? null : medidos.filter((i) => (i.coverage ?? 0) < cobertura).length + 1
  const distancia = cobertura === null ? null : Math.round((90 - cobertura) * 10) / 10
  const faltam =
    distancia !== null && distancia > 0 && selecionado.targetPopulation
      ? Math.round((distancia / 100) * selecionado.targetPopulation)
      : null
  const vizinhos = medidos
    .filter((i) => i.municipalityId !== selecionado.municipalityId)
    .toSorted(
      (a, b) =>
        Math.abs((a.coverage ?? 0) - (cobertura ?? 0)) -
        Math.abs((b.coverage ?? 0) - (cobertura ?? 0)),
    )
    .slice(0, 4)

  return (
    <section
      id="territorio"
      aria-label={`Território: ${selecionado.name}`}
      className="border-border/70 bg-surface shadow-card flex flex-col rounded-2xl border p-4"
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
      {cobertura !== null ? (
        <div className="mt-4">
          <div className="text-foreground-secondary mb-1 flex justify-between text-xs">
            <span>Cobertura {formatarValor('cobertura-atual')(cobertura)}</span>
            <span>Meta 90%</span>
          </div>
          <div className="bg-surface-sunken relative h-2 rounded-full">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min(100, cobertura)}%`,
                background: selecionado.risk
                  ? RISK_META[selecionado.risk].mark
                  : 'var(--hpv-border-strong)',
              }}
            />
            <span
              aria-hidden="true"
              className="bg-foreground absolute -top-0.5 h-3 w-0.5 rounded"
              style={{ left: '90%' }}
            />
          </div>
        </div>
      ) : null}
      <dl className="border-border mt-4 space-y-2 border-t pt-3 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-foreground-secondary">Distância da meta</dt>
          <dd className="font-semibold tabular-nums">
            {distancia === null
              ? 'Sem dado'
              : distancia > 0
                ? `${distancia.toLocaleString('pt-BR')} p.p.`
                : 'Meta atingida'}
          </dd>
        </div>
        {faltam !== null ? (
          <div className="flex justify-between gap-3">
            <dt className="text-foreground-secondary">Faltam para a meta</dt>
            <dd className="font-semibold tabular-nums">{formatInteger(faltam)} pessoas</dd>
          </div>
        ) : null}
        {posicao ? (
          <div className="flex justify-between gap-3">
            <dt className="text-foreground-secondary">
              Posição {m.estado ? 'no estado' : 'no país'}
            </dt>
            <dd className="font-semibold tabular-nums">
              {formatInteger(posicao)}º menos coberto de {formatInteger(medidos.length)}
            </dd>
          </div>
        ) : null}
      </dl>
      {vizinhos.length > 0 ? (
        <div className="mt-4">
          <h3 className="text-foreground-muted mb-1 text-xs font-semibold tracking-wide uppercase">
            Com cobertura parecida
          </h3>
          <ul className="divide-border divide-y">
            {vizinhos.map((v) => (
              <li key={v.municipalityId}>
                <button
                  type="button"
                  onClick={() => m.aoSelecionarPorId(v.municipalityId)}
                  className="hover:bg-surface-alt flex min-h-10 w-full items-center justify-between gap-2 rounded-md px-1 text-left text-sm"
                >
                  <span className="text-foreground min-w-0 truncate">{v.name}</span>
                  <span className="text-foreground-secondary font-semibold tabular-nums">
                    {formatarValor('cobertura-atual')(v.coverage)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="border-border mt-auto grid grid-cols-2 gap-2 border-t pt-4">
        <Button asChild size="toque">
          <Link to={`/municipios/${selecionado.municipalityId}`}>
            Ver município <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Button>
        <Button asChild variant="outline" size="toque">
          <Link to={`/comparar?municipios=${selecionado.municipalityId}`}>Comparar</Link>
        </Button>
      </div>
    </section>
  )
}
