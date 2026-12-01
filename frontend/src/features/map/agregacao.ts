import { useQuery } from '@tanstack/react-query'

import { UNIDADES_FEDERATIVAS, ufPorSigla } from '@/constants/uf'
import { useAppliedFilters } from '@/hooks/useGlobalFilters'
import { mapService } from '@/services'
import { queryKeys } from '@/services/queryKeys'
import { formatInteger } from '@/utils/format'

import type { ValorDoTerritorio } from '@/components/map/MapaCoropletico'
import type { MapFeatureValue, MapIndicator } from '@/types/domain'

/** Valores do indicador por município, no recorte aplicado — `ae` do gabarito. */
export function useValoresDoMapa(indicador: MapIndicator) {
  const filtros = useAppliedFilters()
  return useQuery({
    queryKey: queryKeys.map(filtros, indicador),
    queryFn: () => mapService.values(filtros, indicador),
  })
}

/** Indicadores que são contagem de pessoas: somam, não fazem média. */
const SOMAVEIS = new Set<MapIndicator>(['lacuna', 'populacao-alvo'])

/**
 * Do município ao estado — `T` de `agregacao-qDvQEG03.js`.
 *
 * Contagem soma; percentual vira média ponderada pela população-alvo (cada
 * município pesa o que tem de gente, não 1). Município sem medida não entra na
 * conta, e a dica diz quantos foram medidos de quantos existem.
 */
export function somarPorEstado(
  itens: MapFeatureValue[],
  indicador: MapIndicator,
): ValorDoTerritorio[] {
  const soma = SOMAVEIS.has(indicador)
  const porUf = new Map<string, { valor: number; peso: number; medidos: number }>()

  for (const item of itens) {
    const uf = ufPorSigla(item.uf)
    if (!uf) continue
    const conta = porUf.get(uf.codigo) ?? { valor: 0, peso: 0, medidos: 0 }
    if (item.value !== null) {
      const peso = soma ? 1 : (item.targetPopulation ?? 1)
      conta.valor += soma ? item.value : item.value * peso
      conta.peso += peso
      conta.medidos += 1
    }
    porUf.set(uf.codigo, conta)
  }

  return UNIDADES_FEDERATIVAS.map((uf) => {
    const conta = porUf.get(uf.codigo)
    const valor =
      !conta || conta.medidos === 0
        ? null
        : soma
          ? conta.valor
          : Math.round((conta.valor / conta.peso) * 10) / 10
    return {
      id: uf.codigo,
      name: uf.nome,
      value: valor,
      detail: [
        {
          label: 'Municípios medidos',
          value: `${formatInteger(conta?.medidos ?? 0)} de ${formatInteger(itens.filter((item) => item.uf === uf.sigla).length)}`,
        },
      ],
    }
  })
}
