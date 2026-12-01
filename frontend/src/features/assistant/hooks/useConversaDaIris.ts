import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { usePageContext } from '@/app/PageContextProvider'
import { assistantBackend } from '@/features/assistant/api/assistantBackend'
import { rotuloDoModelo } from '@/features/assistant/modelos'
import { useIrisChat } from '@/features/assistant/useIrisChat'
import { assistantService } from '@/services'
import { queryKeys } from '@/services/queryKeys'
import { useAssistantStore } from '@/stores/assistantStore'

export const ROTULO_DA_PAGINA = 'Nira · Inteligência Epidemiológica'

/**
 * Quem responde a Nira nesta instalação, sem adivinhar. A Nira não tem resumo
 * automático de reserva: sem modelo de IA, não responde.
 * - `sem-motor`: o servidor disse que não há modelo de IA (503 ou `disponivel: false`);
 * - `ia`: há pelo menos um modelo de IA no catálogo;
 * - `desconhecido`: o catálogo ainda não respondeu.
 */
export type EstadoDoMotor = 'sem-motor' | 'ia' | 'desconhecido'

/** Dados e ações da conversa: catálogo, lista, conversa aberta e o envio. */
export function useConversaDaIris(conversationId: string | undefined) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const attachedContext = useAssistantStore((s) => s.attachedContext)
  const anexarTela = useAssistantStore((s) => s.usePageContext)
  const pageContext = usePageContext()

  const { data: disponivel } = useQuery({
    queryKey: ['assistente', 'disponivel'],
    queryFn: () => assistantService.disponivel(),
    staleTime: 60_000,
    retry: false,
  })

  const { data: transcricaoAtiva } = useQuery({
    queryKey: ['assistente', 'transcricao'],
    queryFn: () => assistantService.transcricaoDisponivel().catch(() => false),
    staleTime: 120_000,
    retry: false,
  })

  const { data: catalogo } = useQuery({
    queryKey: ['assistente', 'modelos'],
    queryFn: () => assistantBackend.models().catch(() => []),
    staleTime: 120_000,
    retry: false,
  })

  const { data: conversas, isPending: carregandoConversas } = useQuery({
    queryKey: queryKeys.conversations(),
    queryFn: () => assistantService.conversations(),
    staleTime: 0,
    refetchOnMount: 'always',
  })

  const { data: conversaAberta, isError: conversaComErro } = useQuery({
    queryKey: queryKeys.conversation(conversationId ?? ''),
    queryFn: () => assistantService.conversation(conversationId!),
    enabled: !!conversationId,
    /* O padrão do app é não rebuscar ao montar (5 min de cache); conversa muda a cada
       pergunta, e voltar a ela mostrava a cópia antiga, sem a última resposta. */
    staleTime: 0,
    refetchOnMount: 'always',
  })

  const chat = useIrisChat(conversaAberta?.messages, conversationId, (novoId) => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.conversations() })
    if (!conversationId && novoId) void navigate(`/iris/${novoId}`, { replace: true })
  })

  /* Só modelos de IA entram aqui: o resumo automático saiu do catálogo. */
  const modelosIA = useMemo(
    () => (catalogo ?? []).filter((m) => !m.id.startsWith('iris/')),
    [catalogo],
  )
  /* A escolha do seletor ao lado do enviar; sem escolha, vale o recomendado. */
  const [modeloEscolhido, setModeloEscolhido] = useState<string | null>(null)
  const modelo =
    modelosIA.find((m) => m.id === modeloEscolhido) ??
    modelosIA.find((m) => m.recomendado) ??
    modelosIA[0]
  let motor: EstadoDoMotor = 'desconhecido'
  if (chat.semMotor || disponivel === false) motor = 'sem-motor'
  else if (catalogo !== undefined) motor = modelosIA.length > 0 ? 'ia' : 'sem-motor'

  /* O recorte aplicado vai sempre (no `useIrisChat`); aqui só o que a tela
     anterior mostrava — ou o bloco anexado no "⊙". */
  const contextoDaPergunta = useMemo(() => {
    if (attachedContext) return attachedContext
    if (anexarTela && pageContext && pageContext.label !== ROTULO_DA_PAGINA) return pageContext
    return null
  }, [attachedContext, anexarTela, pageContext])

  /* Quem respondeu de fato a última fala (gravado no banco), e não só o 1º do catálogo. */
  const ultimaResposta = [...chat.messages].reverse().find((m) => m.role === 'assistant' && m.motor)
  const respondeuPor = ultimaResposta?.motor
    ? rotuloDoModelo(ultimaResposta.motor.modelo)
    : null

  const id = chat.conversaId ?? conversationId ?? null

  const apagarMensagem = async (mensagemId: string) => {
    if (!id) return
    await assistantService.apagarMensagem(id, mensagemId)
    chat.remover(mensagemId)
    void queryClient.invalidateQueries({
      queryKey: queryKeys.conversation(id),
      refetchType: 'none',
    })
  }

  /* Apaga a conversa pedida (pode ser outra, escolhida no menu). Se for a aberta, a tela volta ao início. */
  const apagarConversa = async (alvoId: string | null = id) => {
    if (!alvoId) return
    await assistantService.apagarConversa(alvoId)
    queryClient.removeQueries({ queryKey: queryKeys.conversation(alvoId) })
    await queryClient.invalidateQueries({ queryKey: queryKeys.conversations() })
    if (alvoId === id) {
      chat.reiniciar()
      void navigate('/iris', { replace: true })
    }
  }

  return {
    ...chat,
    motor,
    nomeDoModelo: motor === 'ia' ? (modelo?.nome ?? null) : null,
    modelos: modelosIA,
    modeloDaPergunta: modelo?.id ?? null,
    escolherModelo: setModeloEscolhido,
    respondeuPor,
    apagarMensagem,
    apagarConversa,
    /* Marca a conversa como velha (sem buscar agora): voltar a ela traz as falas novas. */
    transcricaoAtiva: Boolean(transcricaoAtiva),
    conversas,
    carregandoConversas,
    conversaAberta,
    conversaComErro,
    contextoDaPergunta,
    atualizarLista: () => queryClient.invalidateQueries({ queryKey: queryKeys.conversations() }),
  }
}
