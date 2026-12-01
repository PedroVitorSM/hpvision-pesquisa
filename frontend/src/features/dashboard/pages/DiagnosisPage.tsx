import { useMemo, useState } from 'react'
import { PageHeader } from '@/components/layout/PageHeader'
import { GlobalFilters } from '@/components/layout/GlobalFilters'
import { ErrorState } from '@/components/layout/ErrorState'
import { EmptyState } from '@/components/layout/EmptyState'
import { AcoesDeDados } from '@/components/layout/AcoesDeDados'
import { Button } from '@/components/ui/button'
import { useRiskDistribution } from '@/features/risk/hooks/useRiskDistribution'
import { useFilterStore } from '@/stores/filterStore'
import { formatPercent } from '@/utils/format'
import { Link } from '@/components/ui/link'

/** Referência de planejamento solicitada; não substitui metas locais cadastradas. */
const REFERENCIA = 90

export function DiagnosisPage() {
  const [pagina, setPagina] = useState(1)
  const consulta = useRiskDistribution()
  const filtros = useFilterStore((s) => s.applied)
  const linhas = useMemo(
    () =>
      (consulta.data?.ranking ?? [])
        .filter(
          (m) =>
            (!filtros.uf || m.uf === filtros.uf) &&
            (!filtros.municipalityId || m.id === filtros.municipalityId),
        )
        .map((m) => ({
          ...m,
          distancia: m.coverage == null ? null : Math.max(0, REFERENCIA - m.coverage),
        }))
        .sort((a, b) => (b.distancia ?? -1) - (a.distancia ?? -1) || a.name.localeCompare(b.name)),
    [consulta.data, filtros.uf, filtros.municipalityId],
  )
  const abaixo = linhas.filter((m) => m.distancia != null && m.distancia > 0).length
  const semDado = linhas.filter((m) => m.coverage == null).length
  const paginas = Math.max(1, Math.ceil(linhas.length / 50))
  const paginaAtual = Math.min(pagina, paginas)
  const visiveis = linhas.slice((paginaAtual - 1) * 50, paginaAtual * 50)
  return (
    <div className="hpv-page">
      <PageHeader
        title="Diagnóstico territorial"
        description="Leitura por UF e município, distância da referência e prioridades do recorte selecionado."
        actions={<AcoesDeDados conjunto="cobertura-municipio-ano" desabilitado={!linhas.length} />}
      />
      <GlobalFilters />
      <p className="bg-surface-alt rounded-xl border p-4 text-sm leading-relaxed">
        Referência de planejamento: 90%, conforme solicitado. A prioridade usa a menor cobertura
        observada; não representa diagnóstico clínico nem substitui metas locais. Período:{' '}
        {consulta.data?.period ?? 'consultando'}.
      </p>
      {consulta.isError ? (
        <ErrorState error={consulta.error} onRetry={() => void consulta.refetch()} />
      ) : consulta.isPending ? (
        <p role="status">Consultando os indicadores do recorte…</p>
      ) : (
        <>
          <dl className="grid gap-3 sm:grid-cols-3">
            {[
              ['Municípios no recorte', linhas.length],
              ['Abaixo de 90%', abaixo],
              ['Sem cobertura disponível', semDado],
            ].map(([label, value]) => (
              <div key={label} className="bg-surface rounded-xl border p-5">
                <dt className="text-foreground-secondary text-sm">{label}</dt>
                <dd className="mt-2 text-2xl font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          {!linhas.length ? (
            <EmptyState
              title="Sem municípios para este recorte"
              description="Ajuste os filtros para consultar outro território."
            />
          ) : (
            <section
              aria-label="Lista de prioridade"
              className="bg-surface overflow-x-auto rounded-xl border"
            >
              <table className="w-full text-left text-sm">
                <caption className="p-4 text-left font-semibold">
                  Prioridades · menor cobertura primeiro
                </caption>
                <thead className="bg-surface-alt">
                  <tr>
                    {['Município', 'UF', 'Cobertura', 'Distância de 90%', 'Leitura'].map((x) => (
                      <th key={x} className="px-4 py-3">
                        {x}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visiveis.map((m) => (
                    <tr key={m.id} className="border-t">
                      <td className="px-4 py-3">
                        <Link className="underline underline-offset-4" to={`/municipios/${m.id}`}>
                          {m.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3">{m.uf}</td>
                      <td className="px-4 py-3 tabular-nums">{formatPercent(m.coverage)}</td>
                      <td className="px-4 py-3 tabular-nums">
                        {m.distancia == null
                          ? 'Sem dados'
                          : `${m.distancia.toFixed(1).replace('.', ',')} p.p.`}
                      </td>
                      <td className="px-4 py-3">
                        {m.coverage == null
                          ? 'Conferir disponibilidade'
                          : m.coverage > 100
                            ? 'Conferir numerador e denominador'
                            : m.distancia! > 0
                              ? 'Priorizar avaliação territorial'
                              : 'Referência atingida'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <nav
                aria-label="Páginas das prioridades"
                className="flex flex-wrap items-center justify-between gap-3 border-t p-4"
              >
                <p className="text-sm">
                  Página {paginaAtual} de {paginas} · {linhas.length} municípios. A exportação
                  inclui a lista completa.
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    disabled={paginaAtual === 1}
                    onClick={() => setPagina(paginaAtual - 1)}
                  >
                    Anterior
                  </Button>
                  <Button
                    variant="outline"
                    disabled={paginaAtual === paginas}
                    onClick={() => setPagina(paginaAtual + 1)}
                  >
                    Próxima
                  </Button>
                </div>
              </nav>
            </section>
          )}
          <p className="text-foreground-secondary text-xs">
            Fonte: {consulta.data?.source ?? 'Não informada'}. Ausência de dado não é zero. A lista
            apresenta todos os municípios devolvidos pela consulta.
          </p>
        </>
      )}
    </div>
  )
}
