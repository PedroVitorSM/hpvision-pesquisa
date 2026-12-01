import { formatarInteiro, type IndicadorOpcao } from '@/features/map/indicadores'
import type { useMapa } from '@/features/map/hooks/useMapa'
import { formatPercent } from '@/utils/format'

function Cartao({ rotulo, valor, nota }: { rotulo: string; valor: string; nota?: string }) {
  return (
    <div className="border-border/70 bg-surface shadow-card min-w-0 rounded-2xl border p-4">
      <dt className="text-foreground-muted text-xs font-medium">{rotulo}</dt>
      <dd className="text-foreground mt-1 truncate text-2xl font-semibold tabular-nums">{valor}</dd>
      {nota ? <p className="text-foreground-secondary mt-0.5 text-xs break-words">{nota}</p> : null}
    </div>
  )
}

/**
 * Quatro números do recorte aberto (Brasil ou o estado), logo acima do mapa: o mapa responde
 * "onde", este resumo responde "quanto" antes de a pessoa precisar clicar em qualquer coisa.
 */
export function ResumoDoRecorte({
  m,
  indicador,
}: {
  m: ReturnType<typeof useMapa>
  indicador: IndicadorOpcao
}) {
  const r = m.resumo
  const escopo = m.nomeDoEstado ?? 'Brasil'
  const unidadeTerritorial = m.estado ? 'municípios' : 'municípios do país'
  const pior = m.piores[0]
  const melhor = m.melhores[0]
  return (
    <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label={`Resumo — ${escopo}`}>
      <Cartao
        rotulo={`Cobertura média · ${escopo}`}
        valor={r.coberturaMedia === null ? 'Sem dado' : formatPercent(r.coberturaMedia)}
        nota={`Ponderada pela população-alvo de ${formatarInteiro(r.populacaoAlvo)} pessoas`}
      />
      <Cartao
        rotulo="Abaixo de 70%"
        valor={formatarInteiro(r.abaixoDe70)}
        nota={`de ${formatarInteiro(r.territorios)} ${unidadeTerritorial} · ${formatarInteiro(r.acimaDaMeta)} na meta de 90%`}
      />
      <Cartao
        rotulo={`${m.maiorEMelhor ? 'Menor' : 'Maior'} ${indicador.label.toLowerCase()}`}
        valor={pior ? `${pior.name}` : 'Sem dado'}
        nota={pior ? m.fmt(pior.value) : undefined}
      />
      <Cartao
        rotulo={`${m.maiorEMelhor ? 'Maior' : 'Menor'} ${indicador.label.toLowerCase()}`}
        valor={melhor ? `${melhor.name}` : 'Sem dado'}
        nota={melhor ? m.fmt(melhor.value) : undefined}
      />
    </dl>
  )
}
