
import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { LoadingSkeletons } from '@/components/layout/LoadingSkeletons'
import { PageHeader } from '@/components/layout/PageHeader'
import { FiltrosDaTrilha } from '@/features/audit/componentes/trilha/FiltrosDaTrilha'
import { LinhaDoTempoDaTrilha } from '@/features/audit/componentes/trilha/LinhaDoTempoDaTrilha'
import { ResumoDaTrilha } from '@/features/audit/componentes/trilha/ResumoDaTrilha'
import { useTrilha } from '@/features/audit/hooks/useTrilha'

/** Auditoria: o resumo da busca, os filtros recolhíveis e a trilha agrupada por dia. */
export function AuditPage() {
  const t = useTrilha()

  return (
    <div className="hpv-page">
      <PageHeader
        title="Auditoria"
        description="Registro das ações realizadas na plataforma, com usuário, recurso e resultado."
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-start">
        {t.isError ? null : <ResumoDaTrilha contagem={t.contagem} />}
        <FiltrosDaTrilha t={t} />
      </div>

      {t.isError ? (
        <ErrorState error={t.error} onRetry={() => void t.refetch()} />
      ) : t.isPending ? (
        <LoadingSkeletons kpis={0} tableRows={8} tableColumns={5} />
      ) : t.linhas.length > 0 ? (
        <LinhaDoTempoDaTrilha linhas={t.linhas} />
      ) : (
        <EmptyState
          title="Nenhum registro encontrado"
          description="Nenhuma ação corresponde aos filtros selecionados."
        />
      )}
    </div>
  )
}

export default AuditPage
