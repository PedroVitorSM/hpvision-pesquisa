/**
 * Vocabulário do Assistente HPVISION.
 *
 * Os tipos são a fronteira entre o cliente e o backend do Assistente: `ChatMessage`
 * e `Conversation` viajam nas respostas de `assistantService`, `Anexo` vive no
 * store da conversa e `AnalysisContext` é o que cada tela publica para a pergunta
 * acompanhar o recorte em que ela foi feita (itens 46 e 47).
 *
 * Reconstruídos a partir do uso no bundle compilado (`dist/assets/index-*.js`) e
 * do que `services/index.ts`, `stores/assistantStore.ts` e
 * `app/PageContextProvider.tsx` — que sobreviveram — exigem deles.
 */

/**
 * O que a pessoa disse sobre a resposta.
 *
 * Dois valores, e não booleano: o mesmo botão serve para desfazer o voto, e
 * `undefined` é "ainda não avaliado" — que é um terceiro estado real.
 */
export type MessageFeedback = 'util' | 'inutil'

/**
 * Recorte de análise publicado por uma tela.
 *
 * `label` é o nome curto que aparece na bolha do contexto ("Cobertura — São Paulo,
 * 1ª dose"); `snapshot` é o que a tela quis levar junto — pares chave/valor que o
 * painel de "O que vai junto" lista sem precisar entender cada tela.
 */
export interface AnalysisContext {
  /** O que foi anexado: a página, um indicador, um gráfico… (`kind` no `dist`). */
  kind?: string
  /** Identifica um gráfico específico quando a tela tem mais de um. */
  id?: string
  label: string
  snapshot?: Record<string, unknown>
}

/** Famílias de anexo que o seletor de ícones conhece. */
export type TipoAnexo = 'imagem' | 'audio' | 'planilha' | 'documento'

/**
 * Um arquivo anexado à pergunta.
 *
 * O estado de leitura mora no próprio anexo: o arquivo entra na lista na hora e a
 * extração do texto acontece depois, com a lista inteira visível enquanto cada um
 * termina.
 */
export interface Anexo {
  id: string
  nome: string
  /** Tamanho em bytes — o formato é apresentado por `$l`, não aqui. */
  tamanho: number
  tipo: TipoAnexo
  /** Prévia em data-url. Só imagem gera; as outras entram `undefined`. */
  previa?: string
  /** Enquanto o servidor lê o arquivo, a linha mostra o estado em vez do texto. */
  lendo: boolean
  texto?: string
  caracteres?: number
  /** O servidor avisou que o texto foi truncado no limite dele. */
  cortado?: boolean
  erro?: string
}

/**
 * Uma fala da conversa.
 *
 * `streaming` é o estado em que a resposta ainda está chegando — a linha mostra o
 * cursor piscando no lugar do texto. `feedback`, `contexto` e `anexos` pertencem à
 * fala que os carregou: regenerar uma resposta zera o voto dela, e a pergunta que
 * a originou é quem guarda o recorte.
 */
export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  /** Recorte escolhido quando a pergunta foi enviada (só no papel `user`). */
  context?: AnalysisContext
  anexos?: Anexo[]
  /** A pergunta pediu varredura da base antes de responder. */
  pesquisaProfunda?: boolean
  streaming?: boolean
  feedback?: MessageFeedback
  /** O que a Nira consultou na base para responder ("Lendo o panorama…"). */
  etapas?: string[]
  /** Recado do servidor sobre a resposta (ex.: a camada principal falhou e outra respondeu). */
  aviso?: string
  /** Quem respondeu: o motor da Nira e o modelo. */
  motor?: { tipo: 'ia'; modelo: string }
}

/** Um evento da resposta em fluxo (NDJSON de `/assistente/perguntar`). */
export type EventoDaIris =
  | { tipo: 'texto'; texto: string }
  | { tipo: 'etapa'; rotulo: string }
  | { tipo: 'motor'; motor: 'ia'; modelo: string }
  | { tipo: 'aviso'; mensagem: string }
  | { tipo: 'erro'; mensagem: string }
  /** Fim do fluxo: os ids com que as duas falas foram gravadas no banco. */
  | { tipo: 'gravado'; pergunta: string | null; resposta: string | null }

/** Uma linha do histórico. */
export interface ConversationSummary {
  id: string
  title: string
  updatedAt: string
  modelo?: string | null
  /** Alguma pergunta da conversa foi em pesquisa profunda — ela entra em "Pesquisas". */
  pesquisaProfunda?: boolean
}

/** A conversa inteira, com o fio de falas. */
export interface Conversation extends ConversationSummary {
  messages: ChatMessage[]
}

/** Entrada do catálogo de modelos do Assistente. */
export interface ModeloDoAssistente {
  id: string
  nome: string
  /** Uma linha dizendo quando este modelo é a escolha certa. */
  caso: string
  /** O servidor marca o padrão — o seletor o antepõe à lista. */
  recomendado?: boolean
}
