import { RodapeDaFonte } from '@/components/layout/BotaoDaFonte'
import { ErrorState } from '@/components/layout/ErrorState'
import { GlobalFilters } from '@/components/layout/GlobalFilters'
import { PageHeader } from '@/components/layout/PageHeader'
import { AcoesDeDados } from '@/components/layout/AcoesDeDados'
import { ListaDoTerritorio } from '@/features/map/componentes/mapa/ListaDoTerritorio'
import { PainelDoTerritorio } from '@/features/map/componentes/mapa/PainelDoTerritorio'
import { QuadroDoMapa } from '@/features/map/componentes/mapa/QuadroDoMapa'
import { ResumoDoRecorte } from '@/features/map/componentes/mapa/ResumoDoRecorte'
import { TabelaDosEstados } from '@/features/map/componentes/mapa/TabelaDosEstados'
import { useMapa } from '@/features/map/hooks/useMapa'
import { INDICADORES } from '@/features/map/indicadores'
import { cn } from '@/utils/cn'

/**
 * Mapa Epidemiológico: o indicador em abas, o resumo do recorte, o mapa (Brasil por estado; um
 * estado abre os municípios) com a legenda embaixo, o painel do território ao lado (nunca vazio:
 * resumo do recorte ou ficha do município) e, abaixo, a lista do nível em que o mapa está.
 */
/** Clicar numa linha da tabela sobe até o mapa, para ver o território escolhido. */
function irParaOMapa() {
  requestAnimationFrame(() =>
    document.getElementById('mapa-quadro')?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
  )
}

export function MapPage() {
  const m = useMapa()

  return (
    <div className="hpv-page">
      <PageHeader
        title="Mapa Epidemiológico"
        description="Onde a cobertura está baixa e quantas pessoas faltam vacinar: do país ao município."
        actions={<AcoesDeDados conjunto="cobertura-uf-ano" desabilitado={!m.doTerritorio.length} />}
      />

      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <div
          role="group"
          aria-label="Tipo de mapa"
          className="bg-surface-sunken flex gap-1 rounded-lg p-1 md:w-fit"
        >
          {(
            [
              ['faixas', 'Por faixas'],
              ['calor', 'Mapa de calor'],
            ] as const
          ).map(([id, rotulo]) => (
            <button
              key={id}
              type="button"
              aria-pressed={m.modo === id}
              onClick={() => m.setModo(id)}
              className={cn(
                'focus-visible:ring-ring min-h-11 flex-1 rounded-md px-3 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none md:min-h-9 md:flex-none',
                m.modo === id
                  ? 'bg-foreground text-background'
                  : 'text-foreground-secondary hover:text-foreground',
              )}
            >
              {rotulo}
            </button>
          ))}
        </div>
        {m.modo === 'calor' ? (
          <div
            role="group"
            aria-label="O que o calor mede"
            className="bg-surface-sunken flex gap-1 rounded-lg p-1 md:w-fit"
          >
            {(
              [
                ['faltam', 'Pessoas sem a 1ª dose'],
                ['meta', 'Pessoas para a meta de 90%'],
              ] as const
            ).map(([id, rotulo]) => (
              <button
                key={id}
                type="button"
                aria-pressed={m.baseDoCalor === id}
                onClick={() => m.setBaseDoCalor(id)}
                className={cn(
                  'focus-visible:ring-ring min-h-11 flex-1 rounded-md px-3 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none md:min-h-9 md:flex-none',
                  m.baseDoCalor === id
                    ? 'bg-primary text-primary-foreground'
                    : 'text-foreground-secondary hover:text-foreground',
                )}
              >
                {rotulo}
              </button>
            ))}
          </div>
        ) : (
          <div
            role="tablist"
            aria-label="Indicador do mapa"
            className="bg-surface-sunken flex gap-1 overflow-x-auto rounded-lg p-1 md:w-fit"
          >
            {INDICADORES.map((i) => (
              <button
                key={i.value}
                type="button"
                role="tab"
                aria-selected={m.indicadorId === i.value}
                onClick={() => m.setIndicadorId(i.value)}
                className={cn(
                  'focus-visible:ring-ring min-h-11 shrink-0 rounded-md px-3 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none md:min-h-9',
                  m.indicadorId === i.value
                    ? 'bg-primary text-primary-foreground'
                    : 'text-foreground-secondary hover:text-foreground',
                )}
              >
                {i.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <GlobalFilters />

      {m.isError ? (
        <ErrorState error={m.error} onRetry={() => void m.refetch()} />
      ) : (
        <>
          <ResumoDoRecorte m={m} indicador={m.indicador} />
          <div
            id="mapa-quadro"
            data-passeio="mapa"
            className="grid scroll-mt-20 items-stretch gap-4 xl:grid-cols-[minmax(0,1fr)_360px]"
          >
            <QuadroDoMapa m={m} />
            <PainelDoTerritorio m={m} indicador={m.indicador} />
          </div>

          {m.estado ? (
            <ListaDoTerritorio
              key={`${m.indicadorId}-${m.estado}`}
              linhas={m.doTerritorio}
              indicador={m.indicador}
              cortes={m.cortes}
              maiorEMelhor={m.maiorEMelhor}
              onSelecionar={(linha) => {
                m.aoSelecionarNaTabela(linha)
                irParaOMapa()
              }}
            />
          ) : (
            <TabelaDosEstados
              estados={m.dadosDoMapa}
              indicador={m.indicador}
              cortes={m.cortes}
              maiorEMelhor={m.maiorEMelhor}
              fmt={m.fmt}
              onAbrir={(id) => {
                m.aoClicarNoMapa(id)
                irParaOMapa()
              }}
            />
          )}
        </>
      )}

      <RodapeDaFonte
        indicador="mapa-indicadores"
        source={m.data?.source}
        sourceUrl={m.data?.sourceUrl ?? undefined}
        period={m.data?.period}
      />
    </div>
  )
}
