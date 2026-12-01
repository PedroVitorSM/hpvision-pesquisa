import { Hint } from '@/components/ui/tooltip'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Maximize2, Send, Square, X } from 'lucide-react'

import { usePageContext } from '@/app/PageContextProvider'
import { IrisLogo, SparkIcon } from '@/components/ai/SparkIcon'
import { SemMotor } from '@/features/assistant/components/SemMotor'
import { useIrisChat } from '@/features/assistant/useIrisChat'
import { assistantService } from '@/services'
import { queryKeys } from '@/services/queryKeys'
import { useAssistantStore } from '@/stores/assistantStore'
import { animarTransicaoLateral } from '@/utils/transicaoDeTema'

/**
 * Gaveta rápida da Nira para quando o usuário aciona "Analisar com Nira" em um
 * gráfico ou card, com botão de expansão circular para a tela cheia Kchat.
 */
export function AssistenteSeDisponivel() {
  const { data: disponivel, isFetched } = useQuery({
    queryKey: ['assistente', 'disponivel'],
    queryFn: assistantService.disponivel,
    staleTime: 60_000,
    retry: false,
  })
  const drawerOpen = useAssistantStore((state) => state.drawerOpen)
  const closeDrawer = useAssistantStore((state) => state.closeDrawer)
  const attachedContext = useAssistantStore((state) => state.attachedContext)
  const clearAttachedContext = useAssistantStore((state) => state.clearAttachedContext)
  const draft = useAssistantStore((state) => state.draft)
  const setDraft = useAssistantStore((state) => state.setDraft)
  const usePageContextFlag = useAssistantStore((state) => state.usePageContext)
  const pesquisaProfunda = useAssistantStore((state) => state.pesquisaProfunda)

  const pageContext = usePageContext()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const queryClient = useQueryClient()

  const [pergunta, setPergunta] = useState('')
  const { messages, isStreaming, error, semMotor, conversaId, send, cancel } = useIrisChat()

  useEffect(() => {
    if (draft && drawerOpen) {
      setPergunta(draft)
    }
  }, [draft, drawerOpen])

  useEffect(() => {
    if (isFetched && !disponivel && drawerOpen) {
      closeDrawer()
      animarTransicaoLateral(navigate, '/iris', 'entrar')
    }
  }, [isFetched, disponivel, drawerOpen, closeDrawer, navigate])

  if (!drawerOpen || pathname.startsWith('/iris')) {
    return null
  }

  const contexto = attachedContext ?? (usePageContextFlag ? pageContext : null)

  const expandirParaTelaCheia = () => {
    if (pergunta.trim()) {
      setDraft(pergunta)
    }
    closeDrawer()
    const destino = conversaId ? `/iris/${conversaId}` : '/iris'
    animarTransicaoLateral(navigate, destino, 'entrar')
  }

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    const limpa = pergunta.trim()
    if (!limpa || isStreaming) return
    setPergunta('')
    setDraft('')
    void (async () => {
      await send({
        question: limpa,
        context: contexto,
        pesquisaProfunda,
      })
      await queryClient.invalidateQueries({ queryKey: queryKeys.conversations() })
    })()
  }

  return (
    <div
      role="dialog"
      aria-label="Nira · Análise rápida"
      className="border-iris-borda bg-iris-fundo text-iris-texto shadow-raised fixed right-4 bottom-4 z-50 flex max-h-[min(560px,82dvh)] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border"
    >
      <div className="border-iris-borda-forte/50 bg-iris-painel flex items-center justify-between gap-2 border-b px-4 py-3">
        <div className="flex items-center gap-2.5">
          <IrisLogo size="sm" />
          <div>
            <p className="text-body-sm text-iris-texto font-semibold">Nira</p>
            <p className="text-iris-texto-3 text-[11px]">Análise contextual rápida</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Hint content="Abrir Nira em tela cheia">
            <button
              type="button"
              onClick={expandirParaTelaCheia}
              aria-label="Abrir Nira em tela cheia"
              className="text-iris-texto-2 hover:bg-iris-campo hover:text-iris-acento rounded-xl p-1.5 transition-colors"
            >
              <Maximize2 className="size-4" />
            </button>
          </Hint>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Fechar painel da Nira"
            className="text-iris-texto-2 hover:bg-iris-campo hover:text-iris-texto rounded-xl p-1.5 transition-colors"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      <div className="hpv-scroll-hidden min-h-[200px] flex-1 space-y-3 overflow-y-auto p-4">
        {contexto ? (
          <div className="border-iris-borda-forte/60 bg-iris-campo text-micro text-iris-acento-claro flex items-center justify-between gap-2 rounded-2xl border px-3 py-2">
            <span className="flex items-center gap-1.5 truncate">
              <SparkIcon className="text-iris-acento size-3.5 shrink-0" />
              <span className="truncate">{contexto.label}</span>
            </span>
            {attachedContext ? (
              <button
                type="button"
                onClick={clearAttachedContext}
                aria-label="Remover contexto"
                className="hover:bg-iris-fundo rounded p-0.5"
              >
                <X className="size-3" />
              </button>
            ) : null}
          </div>
        ) : null}

        {messages.length === 0 ? (
          <p className="text-micro text-iris-texto-3 py-4 text-center">
            Envie uma pergunta rápida sobre o recorte atual ou expanda para a visão completa da
            Nira.
          </p>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={
                m.role === 'user'
                  ? 'border-iris-acento/35 bg-iris-balao text-micro text-iris-texto ml-6 rounded-2xl rounded-tr-sm border px-3 py-2'
                  : 'border-iris-borda-forte/55 bg-iris-painel text-micro text-iris-texto mr-2 rounded-2xl rounded-tl-sm border px-3 py-2.5 leading-relaxed whitespace-pre-wrap'
              }
            >
              {m.content || (m.streaming ? 'Nira está analisando os indicadores…' : '')}
            </div>
          ))
        )}

        {error && !semMotor ? (
          <p className="text-micro text-status-critical text-center">{error}</p>
        ) : null}
      </div>

      {semMotor ? (
        <div className="border-iris-borda-forte/50 border-t p-3">
          <SemMotor detalhe={error} />
        </div>
      ) : (
        <form
          onSubmit={enviar}
          className="border-iris-borda-forte/50 bg-iris-fundo-2 flex items-center gap-2 border-t p-3"
        >
          <input
            type="text"
            value={pergunta}
            onChange={(e) => setPergunta(e.target.value)}
            placeholder="Perguntar à Nira..."
            aria-label="Perguntar à Nira"
            className="border-iris-borda-forte/65 bg-iris-campo text-micro text-iris-texto placeholder:text-iris-texto-3 focus:border-iris-acento/60 h-9 flex-1 rounded-2xl border px-3 focus:outline-none"
          />
          {isStreaming ? (
            <button
              type="button"
              onClick={cancel}
              aria-label="Interromper"
              className="border-iris-borda bg-iris-campo text-iris-texto-2 flex size-9 items-center justify-center rounded-lg border"
            >
              <Square className="size-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!pergunta.trim()}
              aria-label="Enviar"
              className="bg-iris-acento text-iris-sobre-acento flex size-9 items-center justify-center rounded-xl disabled:opacity-40"
            >
              <Send className="size-3.5" />
            </button>
          )}
        </form>
      )}
    </div>
  )
}
