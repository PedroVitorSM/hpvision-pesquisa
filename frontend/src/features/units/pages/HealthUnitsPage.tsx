import { useRolarAoMudar } from '@/hooks/useRolarAoMudar'
import { useState } from 'react'
import { Hospital, Search } from 'lucide-react'

import { Numeros } from '@/components/data/Numeros'
import { RodapeDaFonte } from '@/components/layout/BotaoDaFonte'
import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { LoadingSkeletons } from '@/components/layout/LoadingSkeletons'
import { PageHeader } from '@/components/layout/PageHeader'
import { ResponsiveTable } from '@/components/layout/ResponsiveTable'
import { AcoesDeDados } from '@/components/layout/AcoesDeDados'
import { Button } from '@/components/ui/button'
import { NavLink } from '@/components/ui/link'
import {
  FichaDaUnidade,
  SeloDaSituacao,
  TIPOS,
  ultimoAno,
} from '@/features/units/componentes/rede/Unidade'
import { useRede, type Situacao } from '@/features/units/hooks/useRede'
import { cn } from '@/utils/cn'
import { formatInteger } from '@/utils/format'
import { descricaoDoVazio } from '@/utils/vazio'

import type { HealthUnit } from '@/types/domain'

const RECORTES: { id: Situacao; rotulo: string }[] = [
  { id: 'todas', rotulo: 'Todas' },
  { id: 'ativa', rotulo: 'Ativas' },
  { id: 'sem-registro', rotulo: 'Sem registro' },
  { id: 'inativa', rotulo: 'Inativas' },
]

/** Unidades de Saúde: os números da rede, recorte por situação, busca, a lista paginada e a ficha de cada ponto. */
export function HealthUnitsPage() {
  const r = useRede()
  useRolarAoMudar(r.atual)
  const { data } = r
  const [selecionada, setSelecionada] = useState<HealthUnit | null>(null)

  return (
    <div className="hpv-page">
      <PageHeader
        title="Unidades de Saúde"
        description="Onde as doses são aplicadas, quanto cada ponto registrou e quem parou de enviar."
        actions={
          <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto">
            <Button asChild variant="outline" size="toque">
              <NavLink to="/municipios/quem-chamar">Lista de quem chamar</NavLink>
            </Button>
            <AcoesDeDados conjunto="unidades" desabilitado={r.filtradas.length === 0} />
          </div>
        }
      />

      {r.isError ? (
        <ErrorState error={r.error} onRetry={() => void r.refetch()} />
      ) : r.isPending || !data ? (
        <LoadingSkeletons kpis={3} tableRows={6} tableColumns={4} />
      ) : data.units.length === 0 ? (
        <EmptyState
          icon={Hospital}
          title="Nenhuma unidade cadastrada"
          description={descricaoDoVazio(
            data.source,
            'Não há pontos de vacinação registrados para os filtros aplicados.',
          )}
        />
      ) : (
        <>
          <Numeros
            className="lg:grid-cols-3 [&>div:first-child]:col-span-2 lg:[&>div:first-child]:col-span-1"
            itens={[
              {
                rotulo: 'Unidades ativas',
                valor: formatInteger(data.active),
                ajuda: 'Pontos de vacinação que enviaram registros dentro do prazo esperado.',
              },
              {
                rotulo: 'Sem registro há 30 dias',
                valor: formatInteger(data.withoutRecords),
                ajuda:
                  'Unidades sem envio no período esperado. A ausência de registro não significa ausência de vacinação — significa ausência de dado.',
              },
              {
                rotulo: 'Doses aplicadas no período',
                valor: formatInteger(data.dosesInPeriod),
                ajuda: 'Soma das doses registradas por toda a rede no período selecionado.',
              },
            ]}
          />

          <section aria-labelledby="pontos-titulo" className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="pontos-titulo" className="text-foreground text-lg font-semibold">
                Pontos de vacinação
              </h2>
              <p className="text-foreground-secondary text-sm tabular-nums">
                {formatInteger(r.filtradas.length)} de {formatInteger(data.units.length)} unidades
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Situação da unidade"
              className="hpv-scroll-hidden bg-surface-sunken flex gap-1 overflow-x-auto rounded-lg p-1"
            >
              {RECORTES.filter((x) => x.id === r.situacao || x.id === 'todas' || r.quantas(x.id) > 0).map((x) => (
                <button
                  key={x.id}
                  type="button"
                  role="tab"
                  aria-selected={r.situacao === x.id}
                  onClick={() => r.setSituacao(x.id)}
                  className={cn(
                    'flex min-h-11 flex-1 flex-col items-center justify-center rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap sm:min-h-9 sm:flex-none sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm',
                    r.situacao === x.id
                      ? 'bg-surface text-foreground font-semibold shadow-xs'
                      : 'text-foreground-secondary hover:text-foreground',
                  )}
                >
                  {x.rotulo}
                  <span
                    className={cn(
                      'min-w-7 rounded-full px-1.5 py-px text-center text-[11px] leading-4 font-semibold tabular-nums',
                      r.situacao === x.id
                        ? 'bg-primary/10 text-primary'
                        : 'bg-surface text-foreground-muted',
                    )}
                  >
                    {formatInteger(r.quantas(x.id))}
                  </span>
                </button>
              ))}
            </div>

            <label className="relative block sm:max-w-sm">
              <Search
                className="text-foreground-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={r.busca}
                onChange={(e) => r.setBusca(e.target.value)}
                placeholder="Buscar unidade ou município…"
                aria-label="Buscar unidade ou município"
                className="border-input bg-surface text-foreground focus-visible:ring-ring h-11 w-full rounded-lg border pr-3 pl-9 text-base focus-visible:ring-2 focus-visible:outline-none sm:h-10 sm:text-sm"
              />
            </label>

            {r.filtradas.length === 0 ? (
              <EmptyState
                icon={Hospital}
                title="Nenhuma unidade encontrada"
                description="Nenhum ponto de vacinação corresponde ao termo buscado."
              />
            ) : (
              <ResponsiveTable
                className="md:grid-cols-2"
                rows={r.daPagina}
                rowKey={(x) => x.id}
                caption="Unidades da rede de vacinação"
                onRowClick={setSelecionada}
                columns={[
                  {
                    id: 'unidade',
                    header: 'Unidade',
                    role: 'titulo',
                    expande: true,
                    cell: (u) => u.name,
                  },
                  {
                    id: 'municipio',
                    header: 'Município',
                    role: 'secundario',
                    cell: (u) => u.municipalityLabel,
                  },
                  { id: 'tipo', header: 'Tipo', cell: (u) => TIPOS[u.kind] },
                  {
                    id: 'doses',
                    header: 'Doses no período',
                    numeric: true,
                    cell: (u) => formatInteger(u.dosesInPeriod),
                  },
                  { id: 'registro', header: 'Último registro', cell: ultimoAno },
                  {
                    id: 'situacao',
                    header: 'Situação',
                    cell: (u) => <SeloDaSituacao status={u.status} />,
                  },
                ]}
              />
            )}
          </section>

          {r.totalPaginas > 1 ? (
            <nav aria-label="Páginas" className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-foreground-secondary text-sm tabular-nums">
                {formatInteger(r.inicio + 1)}–{formatInteger(r.inicio + r.daPagina.length)} de{' '}
                {formatInteger(r.filtradas.length)}
              </p>
              <div className="grid flex-1 grid-cols-2 gap-2 sm:flex sm:flex-none">
                <Button variant="outline" size="toque" disabled={r.atual <= 1} onClick={r.anterior}>
                  Anterior
                </Button>
                <Button
                  variant="outline"
                  size="toque"
                  disabled={r.atual >= r.totalPaginas}
                  onClick={r.proxima}
                >
                  Próxima
                </Button>
              </div>
            </nav>
          ) : null}
        </>
      )}

      <FichaDaUnidade unidade={selecionada} onFechar={() => setSelecionada(null)} />
      <RodapeDaFonte
        indicador="unidades"
        source={data?.source}
        sourceUrl={data?.sourceUrl}
        period={data?.period}
      />
    </div>
  )
}

export default HealthUnitsPage
