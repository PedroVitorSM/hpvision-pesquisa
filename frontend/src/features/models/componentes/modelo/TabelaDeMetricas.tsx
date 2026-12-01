import { Table } from '@/components/ui/table'
import { Gauge } from 'lucide-react'

import { EmptyState } from '@/components/layout/EmptyState'
import { NO_DATA } from '@/utils/format'

import type { ModelInfo } from '@/types/domain'

/**
 * As métricas que o modelo publica, numa tabela: nome, valor com unidade.
 * Sem métrica definida, vazio declarado — a plataforma não mostra valor de exemplo.
 */
export function TabelaDeMetricas({ metricas }: { metricas: ModelInfo['metrics'] }) {
  return (
    <section
      aria-labelledby="metricas-titulo"
      className="border-border/70 bg-surface shadow-card rounded-2xl border"
    >
      <div className="border-border border-b px-5 py-4">
        <div className="flex items-center gap-2">
          <Gauge className="text-foreground-muted size-4" aria-hidden="true" />
          <h2 id="metricas-titulo" className="text-foreground text-h3 font-semibold">
            Métricas de desempenho
          </h2>
        </div>
        <p className="text-small text-foreground-secondary mt-1">
          Ficam vazias até que a equipe científica defina quais serão adotadas. A plataforma não
          exibe valor de exemplo no lugar.
        </p>
      </div>
      {metricas.length === 0 ? (
        <div className="p-5">
          <EmptyState
            compact
            title="Nenhuma métrica definida"
            description="Este modelo ainda não publica métricas de desempenho."
          />
        </div>
      ) : (
        <Table className="w-full text-sm">
          <caption className="sr-only">Métricas de desempenho do modelo ativo</caption>
          <thead>
            <tr className="text-foreground-muted text-left text-[11px] tracking-wider uppercase">
              <th scope="col" className="px-5 py-2.5 font-semibold">
                Métrica
              </th>
              <th scope="col" className="px-5 py-2.5 text-right font-semibold">
                Valor
              </th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {metricas.map((m) => (
              <tr key={m.label}>
                <th scope="row" className="text-foreground px-5 py-3.5 text-left font-medium">
                  {m.label}
                </th>
                <td className="px-5 py-3.5 text-right tabular-nums">
                  {m.value === null ? (
                    <span className="text-foreground-muted">{NO_DATA}</span>
                  ) : (
                    <span className="text-foreground font-semibold">{`${m.value}${m.unit ? ` ${m.unit}` : ''}`}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </section>
  )
}
