import { Layers } from 'lucide-react'

import { CategoryBarChart } from '@/components/charts/CategoryBarChart'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { Numeros } from '@/components/data/Numeros'
import { RodapeDaFonte } from '@/components/layout/BotaoDaFonte'
import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { GlobalFilters } from '@/components/layout/GlobalFilters'
import { LoadingSkeletons } from '@/components/layout/LoadingSkeletons'
import { PageHeader } from '@/components/layout/PageHeader'
import { seriesToken } from '@/constants/chartColors'
import { RankingDeAbandono } from '@/features/doses/componentes/doses/RankingDeAbandono'
import { useDoses } from '@/features/doses/hooks/useDoses'
import { formatDate, formatPercent, formatPercentagePoints } from '@/utils/format'

/** Doses e Esquema: os números das doses, o abandono por faixa etária e o ranking de abandono por município. */
export function DosesPage() {
  const { data, isPending, isError, error, refetch } = useDoses()
  const pct = (v: number | null) => (v === null ? null : formatPercent(v))
  /*
   * Desde 2024 o calendário é de dose única: não há taxa de abandono. Quando a base traz
   * o esquema por faixa, o gráfico mostra o número real — quem só tomou a 1ª dose.
   */
  const faixas = data?.byAgeGroup ?? []
  const soPrimeira =
    faixas.length > 0 &&
    faixas.every((f) => f.dropout === null) &&
    faixas.some((f) => f.onlyFirstDose != null)
  /* Até 2022 (TabNet) só existe a 1ª dose: o gráfico mostra a 1ª dose por idade, que é o que a fonte tem. */
  const soDadoDaPrimeira =
    !soPrimeira && faixas.length > 0 && faixas.every((f) => f.dropout === null)
  const modo = soPrimeira ? 'soPrimeira' : soDadoDaPrimeira ? 'primeira' : 'abandono'
  const rankingTemDado = (data?.worstMunicipalities ?? []).some(
    (l) => l.dropout !== null || l.onlyFirstDose != null,
  )

  return (
    <div className="hpv-page">
      <PageHeader
        title="Doses e Esquema"
        description="Primeira dose, esquema completo e o abandono entre as duas — onde a cobertura se perde."
      />
      <GlobalFilters />

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <LoadingSkeletons kpis={4} chart chartHeight={200} tableRows={6} tableColumns={3} />
      ) : data?.byAgeGroup?.length ? (
        <>
          <Numeros
            itens={[
              {
                rotulo: '1ª dose',
                valor: pct(data.firstDose),
                ajuda: 'Percentual da população-alvo que recebeu ao menos a primeira dose.',
              },
              {
                rotulo: 'Esquema completo',
                valor: pct(data.completeSchedule),
                ajuda: 'Percentual da população-alvo com as duas doses previstas no calendário.',
              },
              data.dropout === null && data.apenasPrimeiraDose != null
                ? {
                    rotulo: 'Só a 1ª dose',
                    valor: `${data.apenasPrimeiraDose.toLocaleString('pt-BR')} pessoas`,
                    ajuda:
                      'Pessoas que tomaram a primeira dose e ainda não têm o esquema completo. Desde 2024 o calendário é de dose única, então não se fala em taxa de abandono: este é o número bruto.',
                  }
                : {
                    rotulo: 'Abandono entre doses',
                    valor:
                      data.dropout === null ? (
                        <span className="text-base font-semibold">Não calculável</span>
                      ) : (
                        formatPercentagePoints(data.dropout)
                      ),
                    ajuda:
                      'Diferença, em pontos percentuais, entre a primeira dose e o esquema completo. Quanto maior, mais gente começou e não voltou.',
                  },
              {
                rotulo: '2ª dose',
                valor: pct(data.secondDose),
                ajuda: 'Percentual da população-alvo que recebeu a segunda dose.',
              },
            ]}
          />

          <ChartFrame
            title={
              modo === 'soPrimeira'
                ? 'Esquema por faixa etária: quem só tomou a 1ª dose'
                : modo === 'primeira'
                  ? '1ª dose por idade'
                  : 'Abandono por faixa etária'
            }
            description={
              modo === 'soPrimeira'
                ? 'Em cada faixa, a parte da população-alvo que tomou a 1ª dose e ainda não completou o esquema. Contado por pessoa no microdado, na faixa da idade da 1ª dose.'
                : modo === 'primeira'
                  ? 'Até 2022 a fonte (TabNet) traz só a 1ª dose, então o abandono não pode ser calculado nesses anos. Aqui está o que a fonte tem: a cobertura da 1ª dose em cada idade. Para ver o abandono, escolha 2023.'
                  : 'Parcela da população-alvo que iniciou o esquema e não o completou, em cada faixa. A leitura útil é a distância, não o nível.'
            }
            unit={modo === 'abandono' ? 'pontos percentuais' : '% da população-alvo'}
            source={data.source ?? 'Fonte não informada'}
            sourceUrl={data.sourceUrl}
            period={`Posição em ${formatDate(data.updatedAt)}`}
            legend={[
              {
                label:
                  modo === 'soPrimeira'
                    ? 'Só a 1ª dose'
                    : modo === 'primeira'
                      ? '1ª dose'
                      : 'Abandono entre doses',
                color: seriesToken(3),
                shape: 'bar',
              },
            ]}
            ariaDescription={
              modo === 'soPrimeira'
                ? 'Gráfico de barras da parcela da população que só tomou a primeira dose, por faixa etária.'
                : modo === 'primeira'
                  ? 'Gráfico de barras da cobertura da primeira dose por idade.'
                  : 'Gráfico de barras do abandono do esquema por faixa etária.'
            }
            height={Math.max(160, data.byAgeGroup.length * 44)}
          >
            <CategoryBarChart
              data={data.byAgeGroup.map((f) => ({
                label: f.label,
                value:
                  modo === 'soPrimeira'
                    ? (f.onlyFirstDose ?? null)
                    : modo === 'primeira'
                      ? f.firstDose
                      : f.dropout,
              }))}
              unit="integer"
              valueLabel={modo === 'soPrimeira' ? 'Só a 1ª dose' : modo === 'primeira' ? '1ª dose' : 'Abandono'}
              seriesIndex={3}
              horizontal
              indisponivel={{
                title: 'Sem dados de dose para este recorte',
                description:
                  'Não há registro de doses por faixa etária para os filtros escolhidos. Tente outro ano ou um recorte maior.',
              }}
            />
          </ChartFrame>

          {rankingTemDado ? <RankingDeAbandono linhas={data.worstMunicipalities} /> : null}
        </>
      ) : (
        <EmptyState
          icon={Layers}
          title="Sem registros de dose no período"
          description="Não há doses registradas para os filtros aplicados."
        />
      )}

      <RodapeDaFonte
        indicador="doses"
        source={data?.source}
        sourceUrl={data?.sourceUrl}
        period={data?.period}
      />
    </div>
  )
}

export default DosesPage
