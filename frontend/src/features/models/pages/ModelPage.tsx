import { FlaskConical } from 'lucide-react'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { ErrorState } from '@/components/layout/ErrorState'
import { LoadingSkeletons } from '@/components/layout/LoadingSkeletons'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Link } from '@/components/ui/link'
import { useModel } from '@/features/models/api'
import { FichaDoModelo } from '@/features/models/componentes/modelo/FichaDoModelo'
import { LimitesDoModelo } from '@/features/models/componentes/modelo/LimitesDoModelo'
import { TabelaDeMetricas } from '@/features/models/componentes/modelo/TabelaDeMetricas'

/** Modelo Preditivo: a ficha do modelo ao lado das métricas publicadas, e a metodologia em três pontos. */
export function ModelPage() {
  const { data, isPending, isError, error, refetch } = useModel()

  useRegisterPageContext({
    label: 'Modelo preditivo ativo',
    snapshot: data ? { modelo: data.name, versao: data.version } : undefined,
  })

  return (
    <div className="hpv-page">
      <PageHeader
        title="Modelo Preditivo"
        description="Modelo em uso, versão, período de treinamento e metodologia."
        actions={
          <Button asChild variant="outline" size="toque">
            <Link to="/modelos/experimentos">
              <FlaskConical className="size-3.5" />
              Ver experimentos
            </Link>
          </Button>
        }
      />

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isPending || !data ? (
        <LoadingSkeletons kpis={2} table={false} />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
            <FichaDoModelo modelo={data} />
            <TabelaDeMetricas metricas={data.metrics} />
          </div>
          <LimitesDoModelo />
        </>
      )}
    </div>
  )
}
