import { useEffect, useRef } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'

import { prefetchRoutes } from '@/app/prefetch'
import { warmupCache } from '@/app/warmup'
import { PageTransition } from '@/components/motion'
import { CookieBanner } from '@/features/legal/components/CookieBanner'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { usePreferencias } from '@/hooks/usePreferencias'
import { useFavicon } from '@/hooks/useFavicon'
import { restoreSession } from '@/services/restoreSession'
import { useAuthStore } from '@/stores/authStore'
import { useFilterStore } from '@/stores/filterStore'

/**
 * Raiz de todas as rotas — inclusive as públicas.
 *
 * Existe para que título da aba e favicon sejam resolvidos num lugar só: o
 * login, a landing, o 404 e as telas autenticadas passam todos por aqui.
 */
export function RootLayout() {
  const location = useLocation()
  const queryClient = useQueryClient()
  const autenticado = useAuthStore((state) => state.user !== null)
  const sessaoPronta = useAuthStore((state) => state.sessionReady)
  const enquadrado = typeof window !== 'undefined' && window.parent !== window
  const papel = useAuthStore((state) => state.user?.role)
  const filtros = useFilterStore((state) => state.applied)
  useDocumentTitle()
  useFavicon()
  usePreferencias()

  /*
   * As telas pesadas só são baixadas para quem ENTROU.
   *
   * Isto rodava sem condição, e o efeito era o visitante anônimo da landing
   * baixar, no ocioso, o código das dezesseis telas autenticadas — Recharts
   * (101 kB comprimidos), o Leaflet, o mapa, o dashboard. Numa página pública
   * de texto e um SVG.
   *
   * O `warmupCache` logo abaixo, que busca os DADOS dessas mesmas telas, já
   * nascia atrás de `autenticado`. Este, que busca o CÓDIGO delas, não estava —
   * e é o mais caro dos dois.
   *
   * Não é medida de segurança, e não deve ser lida como uma: os pedaços de
   * código são arquivos estáticos públicos, baixáveis por quem souber o
   * endereço, com sessão ou sem. Quem barra acesso é o servidor, que confere
   * papel no banco e devolve 403. Aqui é só peso.
   */
  useEffect(() => {
    if (!autenticado) return
    /* Decisão 011: os 2,8 s dão tempo de o primeiro desenho da tela respirar
       antes de o navegador começar a baixar os pedaços das outras telas. */
    const atraso = window.setTimeout(() => prefetchRoutes(), 2800)
    return () => window.clearTimeout(atraso)
  }, [autenticado])

  useEffect(() => {
    void restoreSession()
  }, [])

  // O guarda desmonta o formulário assim que há usuário. Por isso o aviso à
  // landing fica na raiz: um efeito do formulário não chega a executar nesse caso.
  useEffect(() => {
    if (!enquadrado || !autenticado || !sessaoPronta) return
    window.parent.postMessage(
      { type: 'hpv-login-concluido', destino: '/dashboard' },
      window.location.origin,
    )
  }, [enquadrado, autenticado, sessaoPronta])

  /*
   * Aqui havia um login automático: toda sessão restaurada se autenticava no
   * backend com a senha de demonstração, escrita no código e portanto embutida
   * no bundle que vai para o navegador. Servia para o Assistente ter um JWT
   * sem refazer o login — mas o preço era uma senha pública e uma sessão que
   * ninguém tinha pedido. O login real já guarda o próprio JWT; quem tem
   * sessão antiga refaz o login uma vez.
   */

  /*
   * Duas camadas de preparação, e as duas importam.
   *
   * `prefetchRoutes` baixa o CÓDIGO das telas; `warmupCache` busca os DADOS
   * delas. Só a primeira já deixava a tela montar rápido, mas ela montava
   * vazia e ia buscar os dados na hora — que é exatamente quando a cobertura
   * de carregamento aparecia.
   *
   * Só depois de autenticado: antes disso as consultas voltariam 401 e
   * gastariam as tentativas de repetição à toa.
   */
  /*
   * O aquecimento roda UMA VEZ, e o filtro deixou de reiniciá-lo.
   *
   * `filtros` estava na lista de dependências, então cada "Aplicar" refazia o
   * aquecimento inteiro: medido, um único clique disparava ONZE requisições —
   * mapa, municípios, predições, risco, cobertura, alertas, campanhas,
   * cenários, anomalias… a maioria para telas que a pessoa não estava olhando.
   *
   * O efeito é o oposto do pretendido: o aquecimento existe para que a
   * navegação NÃO espere, e ao competir com a tela aberta ele fazia justamente
   * a tela aberta esperar. É a lentidão que se sente ao filtrar.
   *
   * Trocar o recorte não precisa disso. O React Query já busca de novo o que
   * está ATIVO — a tela visível — e marca o resto como vencido, que será
   * buscado quando alguém abrir. O aquecimento é para a primeira visita de cada
   * tela, não para toda mudança de filtro.
   *
   * `filtros` continua sendo lido, e de propósito não entra nas dependências:
   * o aquecimento usa o recorte que valia quando a sessão começou, e o resto
   * do caminho é do React Query.
   */
  const filtrosRef = useRef(filtros)
  filtrosRef.current = filtros
  useEffect(() => {
    if (!autenticado || !papel) return
    /* Decisão 011: o aquecimento também espera 2,8 s — competir com o
       primeiro desenho da tela aberta é lentidão, não preparação. */
    const atraso = window.setTimeout(
      () => warmupCache(queryClient, filtrosRef.current, papel),
      2800,
    )
    return () => window.clearTimeout(atraso)
  }, [autenticado, papel, queryClient])

  useEffect(() => {
    const resetScroll = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
      document.getElementById('conteudo-principal')?.scrollTo({ top: 0, left: 0, behavior: 'auto' })
    }

    // Espera o novo Outlet existir antes de zerar o scroller interno da aplicação.
    const frame = window.requestAnimationFrame(resetScroll)
    return () => window.cancelAnimationFrame(frame)
  }, [location.pathname, location.search])

  /* Sessão ativa na entrada pública abre a visão geral da aplicação. */
  if (autenticado && enquadrado) {
    return (
      <div role="status" className="bg-background grid min-h-dvh place-items-center p-6">
        Abrindo sua plataforma…
      </div>
    )
  }
  const naEntrada = ROTAS_DE_ENTRADA.includes(location.pathname)
  if (autenticado && (naEntrada || ROTAS_SO_DE_VISITANTE.includes(location.pathname))) {
    return <Navigate to="/entrada" replace />
  }

  return (
    <>
      <PageTransition>
        <Outlet />
      </PageTransition>
      {/* Consentimento de cookies: nas telas de entrada e de acesso (login e cadastro), enquanto o servidor não tiver uma escolha válida deste navegador. */}
      {naEntrada || ROTAS_SO_DE_VISITANTE.includes(location.pathname) ? <CookieBanner /> : null}
    </>
  )
}

const ROTAS_DE_ENTRADA = ['/', '/landing', '/inicio']
const ROTAS_SO_DE_VISITANTE = ['/login', '/criar-conta']
