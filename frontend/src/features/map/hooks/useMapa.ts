import { useCallback, useMemo, useState } from 'react'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { RISK_META } from '@/constants/risk'
import { ufPorCodigo, ufPorSigla } from '@/constants/uf'
import { somarPorEstado, useValoresDoMapa } from '@/features/map/agregacao'
import { INDICADORES, MAIOR_E_MELHOR, formatarValor } from '@/features/map/indicadores'

import type { PontoDeCalor } from '@/components/map/MapaDeCalor'
import type { MapFeatureValue, MapIndicator } from '@/types/domain'

export type ModoDoMapa = 'faixas' | 'calor'
/** O que o calor mede: as pessoas sem a 1ª dose, ou as que faltam para chegar à meta de 90%. */
export type BaseDoCalor = 'faltam' | 'meta'
const META_DE_COBERTURA = 90

/**
 * O estado do mapa: indicador, estado aberto (drill-down) e município
 * selecionado. No Brasil o mapa pinta ESTADOS (soma ou média ponderada);
 * dentro de um estado, municípios.
 */
export function useMapa() {
  const [indicadorId, setIndicadorId] = useState<MapIndicator>('cobertura-atual')
  const [estado, setEstado] = useState<string | null>(null)
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null)
  const [modo, setModo] = useState<ModoDoMapa>('faixas')
  const [baseDoCalor, setBaseDoCalor] = useState<BaseDoCalor>('faltam')

  const indicador = INDICADORES.find((item) => item.value === indicadorId) ?? INDICADORES[0]!
  const consulta = useValoresDoMapa(indicadorId)
  /* O calor das pessoas que faltam usa a lacuna real; quando o indicador já é ela, é a mesma consulta (em cache). */
  const lacuna = useValoresDoMapa('lacuna')
  const cortes = consulta.data?.thresholds ?? []
  const fmt = useMemo(() => formatarValor(indicadorId), [indicadorId])

  const itens = useMemo(() => consulta.data?.items ?? [], [consulta.data])
  const doTerritorio = useMemo(
    () => (estado ? itens.filter((item) => item.uf === estado) : itens),
    [itens, estado],
  )
  const selecionado = itens.find((item) => item.municipalityId === selecionadoId) ?? null

  useRegisterPageContext({
    kind: 'mapa',
    label: selecionado ? `Mapa — ${selecionado.name}` : `Mapa — ${indicador.label}`,
    snapshot: {
      indicador: indicador.label,
      territorioSelecionado: selecionado?.name ?? null,
      municipios: itens.length,
    },
  })

  const dadosDoMapa = useMemo(
    () =>
      estado
        ? doTerritorio.map((item) => ({
            id: item.municipalityId,
            name: item.name,
            value: item.value,
            detail: [
              {
                label: 'Risco',
                value: item.risk ? RISK_META[item.risk].label : 'Não classificado',
              },
            ],
          }))
        : somarPorEstado(itens, indicadorId),
    [estado, doTerritorio, itens, indicadorId],
  )

  /*
   * O que a tela precisa para nunca ficar vazia: o resumo do recorte (Brasil ou o estado aberto)
   * e os piores e melhores territórios do nível em que o mapa está (estados, ou municípios).
   */
  const maiorEMelhor = MAIOR_E_MELHOR[indicadorId] ?? true
  const medidos = useMemo(() => doTerritorio.filter((i) => i.coverage !== null), [doTerritorio])
  const resumo = useMemo(() => {
    const pop = medidos.reduce((t, i) => t + (i.targetPopulation ?? 0), 0)
    const ponderada = medidos.reduce((t, i) => t + (i.coverage ?? 0) * (i.targetPopulation ?? 0), 0)
    return {
      territorios: doTerritorio.length,
      comDado: doTerritorio.filter((i) => i.value !== null).length,
      coberturaMedia: pop > 0 ? Math.round((ponderada / pop) * 10) / 10 : null,
      abaixoDe70: medidos.filter((i) => (i.coverage ?? 0) < 70).length,
      acimaDaMeta: medidos.filter((i) => (i.coverage ?? 0) >= 90).length,
      populacaoAlvo: pop,
      faltam:
        indicadorId === 'lacuna' ? doTerritorio.reduce((t, i) => t + (i.value ?? 0), 0) : null,
    }
  }, [doTerritorio, medidos, indicadorId])

  const ordenadosDoNivel = useMemo(
    () =>
      dadosDoMapa
        .filter((d) => d.value !== null)
        .sort((a, b) => (maiorEMelhor ? a.value! - b.value! : b.value! - a.value!)),
    [dadosDoMapa, maiorEMelhor],
  )
  const piores = ordenadosDoNivel.slice(0, 5)
  const melhores = ordenadosDoNivel.slice(-5).reverse()

  /* Os pontos do mapa de calor: centro do município e quantas pessoas ele carrega (peso). */
  const pontosDeCalor = useMemo<PontoDeCalor[]>(() => {
    const fonte = baseDoCalor === 'faltam' ? (lacuna.data?.items ?? []) : itens
    const pontos: PontoDeCalor[] = []
    for (const i of fonte) {
      if (i.lat == null || i.lng == null) continue
      if (estado && i.uf !== estado) continue
      const peso =
        baseDoCalor === 'faltam'
          ? i.value
          : i.coverage === null || i.targetPopulation === null
            ? null
            : (Math.max(0, META_DE_COBERTURA - i.coverage) / 100) * i.targetPopulation
      if (peso === null || peso <= 0) continue
      pontos.push({
        id: i.municipalityId,
        name: i.name,
        uf: i.uf,
        lat: i.lat,
        lng: i.lng,
        peso: Math.round(peso),
      })
    }
    return pontos
  }, [baseDoCalor, lacuna.data, itens, estado])

  const aoClicarNoMapa = useCallback(
    (id: string) => {
      if (estado) {
        setSelecionadoId(id)
        return
      }
      const uf = ufPorCodigo(id)
      if (uf) {
        setEstado(uf.sigla)
        setSelecionadoId(null)
      }
    },
    [estado],
  )

  /* Clique no mapa de calor: sempre um município; abre o estado dele se ainda estiver no Brasil. */
  const aoSelecionarPorId = useCallback(
    (id: string) => {
      const item = itens.find((i) => i.municipalityId === id)
      if (!item) return
      setEstado(item.uf)
      setSelecionadoId(id)
    },
    [itens],
  )

  const aoSelecionarNaTabela = useCallback((linha: MapFeatureValue) => {
    setEstado(linha.uf)
    setSelecionadoId(linha.municipalityId)
  }, [])

  return {
    ...consulta,
    indicadorId,
    setIndicadorId,
    indicador,
    cortes,
    fmt,
    estado,
    nomeDoEstado: estado ? (ufPorSigla(estado)?.nome ?? estado) : null,
    selecionadoId,
    selecionado,
    doTerritorio,
    dadosDoMapa,
    modo,
    setModo,
    baseDoCalor,
    setBaseDoCalor,
    pontosDeCalor,
    carregandoCalor: lacuna.isPending,
    maiorEMelhor,
    resumo,
    piores,
    melhores,
    aoClicarNoMapa,
    aoSelecionarPorId,
    aoSelecionarNaTabela,
    limparSelecao: () => setSelecionadoId(null),
    voltarAoBrasil: () => {
      setEstado(null)
      setSelecionadoId(null)
    },
  }
}
