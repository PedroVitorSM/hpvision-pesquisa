import { useState } from 'react'
import { useParams } from 'react-router'
import { FileCheck2, FileText, GitCompare } from 'lucide-react'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { AIAnalysisButton } from '@/components/ai/AIAnalysisButton'
import { ErrorState } from '@/components/layout/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Link } from '@/components/ui/link'
import { Skeleton } from '@/components/ui/skeleton'
import type { AnalysisContext } from '@/features/assistant/types'
import { useMunicipality } from '@/features/municipalities/api'
import { DossieExecutivoModal } from '@/features/municipalities/componentes/DossieExecutivoModal'
import { NumerosDaFicha } from '@/features/municipalities/componentes/ficha/NumerosDaFicha'
import { SecoesDaFicha } from '@/features/municipalities/componentes/ficha/SecoesDaFicha'
import { useSetBreadcrumbExtra } from '@/stores/breadcrumbStore'

/** Ficha do município: cabeçalho com ações, os seis números e as seções em abas. */
export function MunicipalityDetailPage() {
  const { id } = useParams()
  const [dossieAberto, setDossieAberto] = useState(false)
  const { data: municipio, isPending, isError, error, refetch } = useMunicipality(id)

  useSetBreadcrumbExtra(municipio?.name)
  useRegisterPageContext(
    municipio
      ? {
          kind: 'municipio',
          id: municipio.id,
          label: `${municipio.name} — ${municipio.uf}`,
          snapshot: {
            cobertura: municipio.coverage,
            predicao: municipio.prediction,
            tendencia: municipio.trend,
            risco: municipio.risk,
            populacaoAlvo: municipio.targetPopulation,
          },
        }
      : null,
  )

  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} />

  if (isPending || !municipio)
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-9 w-56" />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    )

  const contexto: AnalysisContext = {
    kind: 'municipio',
    id: municipio.id,
    label: `${municipio.name} — ${municipio.uf}`,
    snapshot: {
      cobertura: municipio.coverage,
      predicao: municipio.prediction,
      risco: municipio.risk,
    },
  }

  return (
    <div className="hpv-page">
      <PageHeader
        title={municipio.name}
        description={`${municipio.ufName} • Brasil`}
        actions={
          <>
            <Button
              variant="default"
              size="toque"
              onClick={() => setDossieAberto(true)}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-xs"
            >
              <FileCheck2 className="size-3.5" aria-hidden="true" />
              Dossiê Executivo (PDF)
            </Button>
            <Button asChild variant="outline" size="toque">
              <Link to={`/comparar?municipios=${municipio.id}`}>
                <GitCompare className="size-3.5" aria-hidden="true" />
                Comparar
              </Link>
            </Button>
            <Button asChild variant="outline" size="toque">
              <Link to={`/relatorios?municipio=${municipio.id}`}>
                <FileText className="size-3.5" aria-hidden="true" />
                Gerar relatório
              </Link>
            </Button>
            <AIAnalysisButton variant="inline" context={contexto} />
          </>
        }
      />
      <NumerosDaFicha municipio={municipio} />
      <SecoesDaFicha municipio={municipio} contexto={contexto} />
      <DossieExecutivoModal
        municipio={municipio}
        aberto={dossieAberto}
        onFechar={() => setDossieAberto(false)}
      />
    </div>
  )
}
