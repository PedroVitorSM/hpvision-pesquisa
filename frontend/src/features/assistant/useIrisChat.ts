import { useCallback, useEffect, useRef, useState } from 'react'

import { assistantService } from '@/services'
import { ApiError } from '@/services/apiClient'
import { useFilterStore } from '@/stores/filterStore'
import type {
  AnalysisContext,
  Anexo,
  ChatMessage,
  MessageFeedback,
} from '@/features/assistant/types'

interface SendPayload {
  question: string
  context?: AnalysisContext | null
  anexos?: Anexo[]
  pesquisaProfunda?: boolean
  modelo?: string | null
}

export function useIrisChat(
  initialMessages?: ChatMessage[],
  conversationId?: string,
  onConversationCreated?: (id: string) => void,
) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages ?? [])
  const [isStreaming, setIsStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** O servidor respondeu 503: não há motor para responder (ex.: `motor-nao-credenciado`). */
  const [semMotor, setSemMotor] = useState(false)
  const [conversaId, setConversaId] = useState<string | null>(conversationId ?? null)
  const abortRef = useRef<AbortController | null>(null)
  /*
   * Ref, e não o estado `isStreaming`, de propósito: com o estado nas
   * dependências, o fim do fluxo disparava a sincronização abaixo com a cópia
   * do servidor carregada NO MEIO da resposta (só a pergunta) — e a resposta
   * recém-escrita sumia da tela.
   */
  const transmitindoRef = useRef(false)

  useEffect(() => {
    setConversaId(conversationId ?? null)
  }, [conversationId])

  useEffect(() => {
    if (transmitindoRef.current) return
    if (initialMessages) setMessages(initialMessages)
    else if (!conversationId) setMessages([])
  }, [initialMessages, conversationId])

  const cancel = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    transmitindoRef.current = false
    setIsStreaming(false)
    setMessages((atuais) =>
      atuais.map((msg) => (msg.streaming ? { ...msg, streaming: false } : msg)),
    )
  }, [])

  const reiniciar = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    transmitindoRef.current = false
    setIsStreaming(false)
    setError(null)
    setConversaId(null)
    setMessages([])
  }, [])

  const send = useCallback(
    async ({ question, context, anexos, pesquisaProfunda, modelo }: SendPayload) => {
      const limpa = question.trim()
      const anexosComTexto = (anexos ?? []).filter((a) => a.texto && !a.erro)
      if (!limpa && anexosComTexto.length === 0) return

      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      const agora = new Date().toISOString()
      const idPergunta = `user-${Date.now()}`
      const idResposta = `iris-${Date.now() + 1}`
      let idsDoBanco: Record<string, string | null> = {}

      const textoFinal =
        anexosComTexto.length > 0
          ? [
              limpa || `Analise os ${anexosComTexto.length} arquivo(s) anexado(s).`,
              ...anexosComTexto.map(
                (a) => `\n\n--- Anexo: ${a.nome} ---\n${a.texto?.slice(0, 12000) ?? ''}`,
              ),
            ].join('')
          : limpa

      const falaUsuario: ChatMessage = {
        id: idPergunta,
        role: 'user',
        content: limpa || `Anexo(s): ${anexosComTexto.map((a) => a.nome).join(', ')}`,
        createdAt: agora,
        context: context ?? undefined,
        anexos: anexos && anexos.length > 0 ? [...anexos] : undefined,
        pesquisaProfunda,
      }

      const falaIris: ChatMessage = {
        id: idResposta,
        role: 'assistant',
        content: '',
        createdAt: agora,
        streaming: true,
      }

      setError(null)
      transmitindoRef.current = true
      setIsStreaming(true)
      setMessages((atuais) => [...atuais, falaUsuario, falaIris])

      const atualizarResposta = (mudar: (msg: ChatMessage) => ChatMessage) =>
        setMessages((atuais) => atuais.map((msg) => (msg.id === idResposta ? mudar(msg) : msg)))

      try {
        const aplicado = useFilterStore.getState().applied
        const stream = assistantService.ask(
          {
            conversationId: conversaId,
            question: textoFinal,
            context: context ?? undefined,
            pesquisaProfunda,
            modelo,
            /* O recorte aplicado no app: a Nira responde nele, e não no
               padrão da API (que sem UF assume SP). */
            recorte: {
              periodo: aplicado.period,
              uf: aplicado.uf,
              faixaEtaria: aplicado.ageGroup,
              sexo: aplicado.sex,
              dose: aplicado.dose,
            },
          },
          controller.signal,
          (novoId) => {
            setConversaId(novoId)
            onConversationCreated?.(novoId)
          },
        )

        for await (const evento of stream) {
          if (evento.tipo === 'texto') {
            atualizarResposta((msg) => ({ ...msg, content: msg.content + evento.texto }))
          } else if (evento.tipo === 'etapa') {
            atualizarResposta((msg) => ({ ...msg, etapas: [...(msg.etapas ?? []), evento.rotulo] }))
          } else if (evento.tipo === 'gravado') {
            /* Só guarda: a troca acontece no fim, depois de todo texto ainda na fila. */
            idsDoBanco = { [idPergunta]: evento.pergunta, [idResposta]: evento.resposta }
          } else if (evento.tipo === 'motor') {
            atualizarResposta((msg) => ({
              ...msg,
              motor: { tipo: evento.motor, modelo: evento.modelo },
            }))
          } else {
            atualizarResposta((msg) => ({ ...msg, aviso: evento.mensagem }))
          }
        }

        /* Ids do banco no lugar dos locais: sem isso, apagar a fala recém-escrita não acharia nada. */
        setMessages((atuais) =>
          atuais.map((msg) => {
            const fim = msg.id === idResposta ? { ...msg, streaming: false } : msg
            const real = idsDoBanco[msg.id]
            return real ? { ...fim, id: real } : fim
          }),
        )
      } catch (causa) {
        if ((causa as Error)?.name === 'AbortError') {
          return
        }
        if (causa instanceof ApiError && causa.status === 503) setSemMotor(true)
        const mensagemErro =
          causa instanceof Error && causa.message
            ? causa.message
            : 'Não foi possível obter a resposta da Nira.'
        setError(mensagemErro)
        setMessages((atuais) =>
          atuais
            .filter((msg) => !(msg.id === idResposta && msg.content.length === 0))
            .map((msg) => (msg.id === idResposta ? { ...msg, streaming: false } : msg)),
        )
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null
          transmitindoRef.current = false
        }
        setIsStreaming(false)
      }
    },
    [conversaId, onConversationCreated],
  )

  /** Tira uma fala da tela (depois que o servidor confirmou que apagou). */
  const remover = useCallback((messageId: string) => {
    setMessages((atuais) => atuais.filter((msg) => msg.id !== messageId))
  }, [])

  const avaliar = useCallback((messageId: string, voto: MessageFeedback) => {
    setMessages((atuais) =>
      atuais.map((msg) =>
        msg.id === messageId ? { ...msg, feedback: msg.feedback === voto ? undefined : voto } : msg,
      ),
    )
  }, [])

  const regenerate = useCallback(
    async (assistantMessageId: string) => {
      const indice = messages.findIndex((msg) => msg.id === assistantMessageId)
      if (indice <= 0) return
      const perguntaAnterior = [...messages.slice(0, indice)]
        .reverse()
        .find((msg) => msg.role === 'user')
      if (!perguntaAnterior) return

      setMessages((atuais) => atuais.filter((msg) => msg.id !== assistantMessageId))
      await send({
        question: perguntaAnterior.content,
        context: perguntaAnterior.context,
        anexos: perguntaAnterior.anexos,
        pesquisaProfunda: perguntaAnterior.pesquisaProfunda,
      })
    },
    [messages, send],
  )

  return {
    messages,
    isStreaming,
    error,
    semMotor,
    conversaId,
    send,
    cancel,
    avaliar,
    remover,
    regenerate,
    reiniciar,
  }
}
