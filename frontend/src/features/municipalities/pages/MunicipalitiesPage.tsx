import { useRolarAoMudar } from '@/hooks/useRolarAoMudar'
import { useState } from 'react'
import { Search } from 'lucide-react'

import { PainelDoMunicipio } from '@/components/data/PainelDoMunicipio'
import { RodapeDaFonte } from '@/components/layout/BotaoDaFonte'
import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { GlobalFilters } from '@/components/layout/GlobalFilters'
import { LoadingSkeletons } from '@/components/layout/LoadingSkeletons'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { NavLink } from '@/components/ui/link'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ListaDeMunicipios } from '@/features/municipalities/componentes/lista/ListaDeMunicipios'
import {
  OPCOES_DE_ORDENACAO,
  useListaDeMunicipios,
} from '@/features/municipalities/hooks/useListaDeMunicipios'

import type { MunicipalitySummary } from '@/types/domain'

/**
 * Municípios: filtros globais, busca e ordem lado a lado (empilhadas no
 * celular), a lista e a paginação. Tocar num município abre o painel dele.
 */
export function MunicipalitiesPage() {
  const l = useListaDeMunicipios()
  useRolarAoMudar(l.pagina)
  const [aberto, setAberto] = useState<MunicipalitySummary | null>(null)
  const r = l.data

  return (
    <div className="hpv-page">
      <PageHeader
        title="Municípios"
        description="Cobertura, predição, tendência e risco de cada território analisado."
        actions={
          <Button asChild variant="outline" size="toque">
            <NavLink to="/municipios/quem-chamar" data-passeio="quem-chamar">
              Lista de quem chamar
            </NavLink>
          </Button>
        }
      />
      <GlobalFilters />

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem] sm:items-end">
        <label className="relative block">
          <Search
            className="text-foreground-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={l.busca}
            onChange={(e) => l.setBusca(e.target.value)}
            placeholder="Buscar município pelo nome"
            aria-label="Buscar município"
            className="border-input bg-surface text-foreground focus-visible:ring-ring h-11 w-full rounded-lg border pr-3 pl-9 text-base focus-visible:ring-2 focus-visible:outline-none sm:h-10 sm:text-sm"
          />
        </label>
        <div>
          <span
            id="rotulo-ordem"
            className="text-foreground-secondary mb-1 block text-xs font-medium"
          >
            Ordenar por
          </span>
          <Select value={l.ordem} onValueChange={l.setOrdem}>
            <SelectTrigger aria-labelledby="rotulo-ordem" className="h-11 w-full sm:h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OPCOES_DE_ORDENACAO.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {l.isError ? (
        <ErrorState error={l.error} onRetry={() => void l.refetch()} />
      ) : l.isPending || !r ? (
        <LoadingSkeletons kpis={0} tableRows={8} tableColumns={6} />
      ) : r.items.length === 0 ? (
        <EmptyState
          title="Nenhum município encontrado"
          description="Não existem dados disponíveis para os filtros selecionados."
          action={
            l.busca ? (
              <Button variant="outline" size="toque" onClick={() => l.setBusca('')}>
                Limpar busca
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ListaDeMunicipios itens={r.items} aoAbrir={setAberto} />
          <nav aria-label="Páginas" className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-foreground-secondary text-sm tabular-nums">
              Página {r.page} de {l.totalDePaginas} · {r.total} municípios
            </p>
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
              <Button
                variant="outline"
                size="toque"
                disabled={l.pagina <= 1}
                onClick={() => l.setPagina((p) => Math.max(1, p - 1))}
              >
                Anterior
              </Button>
              <Button
                variant="outline"
                size="toque"
                disabled={l.pagina >= l.totalDePaginas}
                onClick={() => l.setPagina((p) => Math.min(l.totalDePaginas, p + 1))}
              >
                Próxima
              </Button>
            </div>
          </nav>
        </>
      )}

      <PainelDoMunicipio municipio={aberto} onOpenChange={(abrir) => !abrir && setAberto(null)} />
      <RodapeDaFonte
        indicador="municipios-lista"
        source={r?.source}
        sourceUrl={r?.sourceUrl ?? undefined}
        period={r?.period}
      />
    </div>
  )
}
