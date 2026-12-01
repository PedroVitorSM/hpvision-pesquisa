import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'

import { assistantService } from '@/services'
import { queryKeys } from '@/services/queryKeys'

const CONSULTAS_DE_COLUNA = [
  { consulta: '(min-width: 1536px)', colunas: 4 },
  { consulta: '(min-width: 1280px)', colunas: 3 },
  { consulta: '(min-width: 640px)', colunas: 2 },
]
const LINHAS_POR_PAGINA = 10
const JANELA_PAGINACAO = 5

/** Quantas colunas a grade mostra agora: a página tem 10 linhas cheias. */
function useColunasDoHistorico() {
  const [colunas, setColunas] = useState(1)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const listas = CONSULTAS_DE_COLUNA.map((item) => ({
      lista: window.matchMedia(item.consulta),
      colunas: item.colunas,
    }))
    const atualizar = () => setColunas(listas.find((item) => item.lista.matches)?.colunas ?? 1)
    atualizar()
    listas.forEach((item) => item.lista.addEventListener('change', atualizar))
    return () => listas.forEach((item) => item.lista.removeEventListener('change', atualizar))
  }, [])
  return colunas
}

/** Lista, busca e página do Histórico/Pesquisas; busca e página moram na URL. */
export function useHistoricoDaIris(modo: 'historico' | 'pesquisas') {
  const [searchParams, setSearchParams] = useSearchParams()
  const busca = searchParams.get('busca') ?? ''
  const paginaPedida = Math.max(1, Number(searchParams.get('pagina') ?? '1') || 1)

  const {
    data: conversas,
    isPending,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.conversations(),
    queryFn: () => assistantService.conversations(),
    /* O app não rebusca ao montar por padrão; o histórico precisa da lista atual. */
    staleTime: 0,
    refetchOnMount: 'always',
  })

  const doModo = useMemo(
    () =>
      modo === 'pesquisas'
        ? (conversas ?? []).filter((c) => c.pesquisaProfunda)
        : (conversas ?? []),
    [conversas, modo],
  )
  const filtradas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return termo ? doModo.filter((item) => item.title.toLowerCase().includes(termo)) : doModo
  }, [busca, doModo])

  const tamanhoPagina = LINHAS_POR_PAGINA * useColunasDoHistorico()
  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / tamanhoPagina))
  const paginaAtual = Math.min(paginaPedida, totalPaginas)
  const inicio = (paginaAtual - 1) * tamanhoPagina
  const inicioJanela = Math.max(
    1,
    Math.min(paginaAtual - Math.floor(JANELA_PAGINACAO / 2), totalPaginas - JANELA_PAGINACAO + 1),
  )

  const atualizarParametros = (mudancas: Record<string, string | null>) => {
    const proximo = new URLSearchParams(searchParams)
    for (const [chave, valor] of Object.entries(mudancas)) {
      if (valor === null || valor === '') proximo.delete(chave)
      else proximo.set(chave, valor)
    }
    setSearchParams(proximo, { replace: true })
  }

  return {
    conversas,
    isPending,
    isError,
    refetch,
    busca,
    total: doModo.length,
    filtradas,
    fatia: filtradas.slice(inicio, inicio + tamanhoPagina),
    inicio,
    paginaAtual,
    totalPaginas,
    paginasVisiveis: Array.from(
      { length: Math.min(JANELA_PAGINACAO, totalPaginas) },
      (_, i) => inicioJanela + i,
    ),
    atualizarParametros,
  }
}
