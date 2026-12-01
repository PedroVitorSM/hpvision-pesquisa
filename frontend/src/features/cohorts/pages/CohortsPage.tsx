import { useState } from 'react'
import { Users } from 'lucide-react'

import { CategoryBarChart } from '@/components/charts/CategoryBarChart'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { Numeros } from '@/components/data/Numeros'
import { RodapeDaFonte } from '@/components/layout/BotaoDaFonte'
import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { GlobalFilters } from '@/components/layout/GlobalFilters'
import { LoadingSkeletons } from '@/components/layout/LoadingSkeletons'
import { PageHeader } from '@/components/layout/PageHeader'
import { AcoesDeDados } from '@/components/layout/AcoesDeDados'
import { seriesToken } from '@/constants/chartColors'
import { FichaDaCoorte } from '@/features/cohorts/componentes/coortes/FichaDaCoorte'
import { ListaDeCoortes } from '@/features/cohorts/componentes/coortes/ListaDeCoortes'
import { useCoortes } from '@/features/cohorts/hooks/useCoortes'
import { formatDate, formatInteger, formatPercent } from '@/utils/format'

import type { Cohort } from '@/types/domain'

/** Coortes por ano de nascimento: os números, o esquema completo por coorte e a lista com ficha. */
export function CohortsPage() {
  const [selecionada, setSelecionada] = useState<Cohort | null>(null)
  const {
    data,
    isPending,
    isError,
    error,
    refetch,
    coortes,
    emVacinacao,
    menorEsquema,
    populacaoSomada,
  } = useCoortes()

  /* Até 2022 (TabNet) só há a 1ª dose: o gráfico principal mostra a 1ª dose, sem fingir esquema completo. */
  const soPrimeiraDose =
    coortes.length > 0 &&
    coortes.every((c) => (c.completeSchedule ?? c.secondDose) === null) &&
    coortes.some((c) => c.firstDose !== null)

  return (
    <div className="hpv-page">
      <PageHeader
        title="Coortes"
        description="Cobertura por ano de nascimento — o recorte em que o calendário de HPV é acompanhado."
        actions={
          <AcoesDeDados conjunto="coortes-brasil" desabilitado={coortes.length === 0} />
        }
      />
      <GlobalFilters />

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isPending || !data ? (
        <LoadingSkeletons kpis={4} chart chartHeight={240} tableRows={4} tableColumns={3} />
      ) : coortes.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Nenhuma coorte no período"
          description="Não há coortes de nascimento dentro da faixa do calendário para os filtros aplicados."
        />
      ) : (
        <>
          <Numeros
            itens={[
              {
                rotulo: 'Coortes acompanhadas',
                valor: formatInteger(coortes.length),
                ajuda:
                  'Anos de nascimento com população dentro ou recém-saída da faixa de 9 a 14 anos.',
              },
              {
                rotulo: 'Ainda em vacinação',
                valor: formatInteger(emVacinacao.length),
                ajuda:
                  'Coortes que seguem elegíveis ao calendário e onde ainda é possível recuperar cobertura.',
              },
              {
                rotulo: 'População-alvo somada',
                valor: populacaoSomada === null ? null : formatInteger(populacaoSomada),
                ajuda: 'Soma da população estimada de todas as coortes acompanhadas.',
              },
              {
                rotulo: 'Menor esquema completo',
                valor:
                  (menorEsquema?.completeSchedule ?? menorEsquema?.secondDose) != null
                    ? formatPercent((menorEsquema?.completeSchedule ?? menorEsquema?.secondDose) as number)
                    : null,
                ajuda: 'Menor percentual de segunda dose entre as coortes acompanhadas.',
                nota: menorEsquema
                  ? `Coorte ${menorEsquema.birthYear} — ${menorEsquema.ageLabel}`
                  : undefined,
              },
            ]}
          />

          <ChartFrame
            title={soPrimeiraDose ? '1ª dose por coorte' : 'Esquema completo por coorte'}
            description={
              soPrimeiraDose
                ? 'Neste período a fonte (TabNet) traz só a 1ª dose, então o esquema completo não pode ser medido. Aqui está o que ela tem: a 1ª dose em cada ano de nascimento. Para ver o esquema completo, escolha 2023 ou depois.'
                : coortes.some((c) => c.completeSchedule !== undefined)
                  ? 'Esquema completo (dose única, ou 1ª e 2ª doses) em cada ano de nascimento, contado por pessoa. Para as coortes mais velhas é um piso: quem se vacinou antes de 2023 não tem identificador na base.'
                  : 'Segunda dose aplicada em cada ano de nascimento. Coortes mais velhas tiveram mais tempo de exposição ao calendário.'
            }
            unit="% da população-alvo da coorte"
            source={data.source ?? 'Fonte não informada'}
            sourceUrl={data.sourceUrl}
            period={`Posição em ${formatDate(data.updatedAt)}`}
            legend={[{ label: soPrimeiraDose ? '1ª dose' : 'Esquema completo', color: seriesToken(0), shape: 'bar' }]}
            ariaDescription={soPrimeiraDose ? 'Gráfico de barras da cobertura da primeira dose por ano de nascimento.' : 'Gráfico de barras da cobertura de segunda dose por ano de nascimento.'}
            height={240}
          >
            <CategoryBarChart
              data={coortes.map((c) => ({
                label: String(c.birthYear),
                value: soPrimeiraDose ? c.firstDose : (c.completeSchedule ?? c.secondDose),
              }))}
              unit="percent"
              valueLabel={soPrimeiraDose ? '1ª dose' : 'Esquema completo'}
              indisponivel={{
                title: 'Sem cobertura medida para estas coortes',
                description:
                  'Não há dose registrada para as coortes deste recorte. Tente outro ano ou um recorte maior.',
              }}
            />
          </ChartFrame>

          <section aria-labelledby="detalhe-titulo" className="space-y-3">
            <div>
              <h2 id="detalhe-titulo" className="text-foreground text-lg font-semibold">
                Detalhe por coorte
              </h2>
              <p className="text-foreground-secondary text-sm">
                Referência de {data.referenceCoverage}% para esquema completo (o traço em cada
                barra). Escolha uma coorte para ver a ficha.
              </p>
            </div>
            <ListaDeCoortes
              coortes={coortes}
              referencia={data.referenceCoverage}
              onAbrir={setSelecionada}
            />
          </section>
        </>
      )}

      <FichaDaCoorte
        coorte={selecionada}
        atualizadoEm={data?.updatedAt ?? null}
        fonte={data?.source ?? null}
        onFechar={() => setSelecionada(null)}
      />
      <RodapeDaFonte
        indicador="coortes"
        source={data?.source}
        sourceUrl={data?.sourceUrl}
        period={data?.period}
      />
    </div>
  )
}

export default CohortsPage
