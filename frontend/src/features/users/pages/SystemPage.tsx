import { Info, RefreshCw } from 'lucide-react'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { LoadingSkeletons } from '@/components/layout/LoadingSkeletons'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { useSystem } from '@/features/users/api'
import {
  SITUACAO_DO_SERVICO,
  ServicoDoSistema,
} from '@/features/users/componentes/sistema/ServicoDoSistema'
import { cn } from '@/utils/cn'
import { formatDate, formatInteger } from '@/utils/format'

function formatBytes(bytes: number): string {
  const unidades = ['B', 'KB', 'MB', 'GB', 'TB']
  let v = bytes
  let i = 0
  while (v >= 1024 && i < unidades.length - 1) {
    v /= 1024
    i++
  }
  return `${v.toLocaleString('pt-BR', { maximumFractionDigits: i > 1 ? 1 : 0 })} ${unidades[i]}`
}

/**
 * Sistema: um veredito no topo e a lista dos serviços que o servidor verifica,
 * com os problemas primeiro. Só mostra o que a API mede.
 */
export function SystemPage() {
  const { data, isPending, isError, error, refetch, isFetching } = useSystem()
  const base = data?.base ?? null
  const servicos = [...(data?.componentes ?? [])].sort(
    (a, b) =>
      (SITUACAO_DO_SERVICO[a.status]?.ordem ?? 0) - (SITUACAO_DO_SERVICO[b.status]?.ordem ?? 0),
  )

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Situação do sistema',
    snapshot: { componentes: data?.componentes.map((item) => ({ nome: item.name, status: item.status })) },
  })

  return (
    <div className="hpv-page">
      <PageHeader
        title="Sistema e dados"
        description="Monitoramento operacional e saúde da base de dados."
        actions={
          <Button
            variant="outline"
            size="toque"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            <RefreshCw
              className={cn('size-3.5', isFetching && 'animate-spin')}
              aria-hidden="true"
            />
            Atualizar diagnóstico
          </Button>
        }
      />

      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2">
        <section
          aria-labelledby="dados-titulo"
          className="border-border/70 bg-surface shadow-card overflow-hidden rounded-2xl border p-4 sm:p-5"
        >
          <h2 id="dados-titulo" className="text-foreground mb-4 font-semibold">
            Base de dados
          </h2>
          {base ? (
            <dl className="divide-border divide-y text-sm">
              {[
                ['Municípios', formatInteger(base.municipios)],
                ['Municípios com doses', formatInteger(base.municipiosComDoses)],
                ['Doses aplicadas', formatInteger(base.dosesAplicadas)],
                ['Registros de cobertura', formatInteger(base.registrosDeCobertura)],
                [
                  'Anos cobertos',
                  base.anoInicial && base.anoFinal ? `${base.anoInicial} – ${base.anoFinal}` : '—',
                ],
                ['Tamanho da base', formatBytes(base.tamanhoBytes)],
                ['Base atualizada em', formatDate(base.atualizadoEm)],
              ].map(([rotulo, valor]) => (
                <div key={rotulo} className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="text-foreground-secondary">{rotulo}</dt>
                  <dd className="text-foreground text-right font-semibold tabular-nums">{valor}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-foreground-secondary text-sm">
              {isPending
                ? 'Carregando o retrato da base…'
                : 'A API de dados não respondeu; não há contagens para mostrar.'}
            </p>
          )}
        </section>

        {isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : isPending ? (
          <LoadingSkeletons kpis={1} tableRows={3} tableColumns={3} />
        ) : !servicos.length ? (
          <EmptyState
            title="Nenhum serviço verificado"
            description="O servidor não devolveu componentes para diagnosticar."
          />
        ) : (
          <section
            aria-labelledby="servicos-titulo"
            className="border-border/70 bg-surface shadow-card overflow-hidden rounded-2xl border"
          >
            <h2
              id="servicos-titulo"
              className="border-border text-foreground-secondary border-b px-4 py-3 text-sm font-semibold sm:px-5"
            >
              Componentes da plataforma
            </h2>
            <ul className="divide-border divide-y">
              {servicos.map((s) => (
                <ServicoDoSistema key={s.id} servico={s} />
              ))}
            </ul>
          </section>
        )}
      </div>

      <p className="border-border text-foreground-secondary flex items-start gap-2 rounded-lg border border-dashed p-4 text-xs">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        Agendamento de importação e cache avançado são gerenciados diretamente pelo daemon no NAS.
      </p>
    </div>
  )
}

export default SystemPage
