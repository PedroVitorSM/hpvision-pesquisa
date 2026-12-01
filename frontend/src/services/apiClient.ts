import { API_URL, isUsingMocks } from '@/services/environment'
import { useAuthStore } from '@/stores/authStore'

export class ApiError extends Error {
  readonly status: number
  readonly code: string | null
  readonly retryAfter: number | null
  readonly codigoDemonstracao: string | null

  constructor(
    message: string,
    status: number,
    code: string | null = null,
    retryAfter: number | null = null,
    codigoDemonstracao: string | null = null,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
    this.codigoDemonstracao = codigoDemonstracao
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  /** Pares chave/valor; entradas nulas são descartadas. */
  query?: Record<string, string | number | boolean | null | undefined>
  signal?: AbortSignal
}

/**
 * Repassa `?cenario=` da barra de endereços para a chamada de API.
 *
 * É o que torna os estados de erro, vazio e lento realmente alcançáveis em
 * desenvolvimento — abrir `/municipios?cenario=erro` faz o mock responder 500.
 * Só vale com os dados de demonstração ligados e só em leitura: nunca é
 * enviado a um backend real, e nunca em operações que escrevem.
 */
function scenarioParam(method: RequestOptions['method']): string | null {
  if (!isUsingMocks() || typeof window === 'undefined') return null
  if (method !== 'GET') return null
  return new URLSearchParams(window.location.search).get('cenario')
}

function buildUrl(
  path: string,
  query: RequestOptions['query'],
  method: RequestOptions['method'],
): string {
  const params = new URLSearchParams()

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === null || value === undefined || value === '') continue
    params.set(key, String(value))
  }

  const scenario = scenarioParam(method)
  if (scenario) params.set('cenario', scenario)

  const search = params.toString()
  return search ? `${API_URL}${path}?${search}` : `${API_URL}${path}`
}

/** Quanto tempo uma chamada pode ficar pendurada antes de ser abortada. */
const TIMEOUT_MS = 30_000

/**
 * Cliente HTTP tipado.
 *
 * É escrito como se a API já existisse — em desenvolvimento quem responde é o
 * MSW. Trocar para o backend real é questão de variável de ambiente, não de
 * reescrever esta camada.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, signal } = options
  const usuarioAtual = useAuthStore.getState().user
  const revisao = useAuthStore.getState().sessionRevision

  /*
   * Timeout real, em vez de espera indefinida: uma API pendurada não pode
   * segurar a interface para sempre. O sinal externo (cancelamento) é
   * encadeado no mesmo controller — os dois caminhos abortam a mesma chamada.
   */
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS)
  const onExternalAbort = () => controller.abort()
  if (signal) {
    if (signal.aborted) controller.abort()
    else signal.addEventListener('abort', onExternalAbort, { once: true })
  }

  let response: Response
  try {
    response = await fetch(buildUrl(path, query, method), {
      method,
      credentials: 'include',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') {
      // Quem CANCELOU foi o chamador — o erro volta como está, para a tela
      // saber que foi desistência e não falha. Só o timeout vira ApiError.
      if (signal?.aborted) throw cause
      throw new ApiError('A solicitação demorou demais. Tente de novo.', 0, 'timeout')
    }
    // Falha de rede: a mensagem precisa ser legível na tela, não um stack.
    throw new ApiError('Não foi possível conectar ao serviço.', 0, 'network')
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort', onExternalAbort)
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      message?: string
      code?: string
    } | null
    /*
     * Sair da sessão exige CONFIRMAÇÃO, e antes bastava um 401 qualquer.
     *
     * ## O que acontecia
     *
     * Qualquer 401 de qualquer rota derrubava a sessão inteira. E 401 não
     * significa só "seu token morreu": significa "esta requisição não foi
     * autorizada". Uma chamada que sai no instante em que o backend está sendo
     * reiniciado, uma rota que exige algo a mais, uma resposta de um processo
     * antigo durante um deploy — todos derrubavam quem estava trabalhando, com
     * um token de trinta dias válido no bolso.
     *
     * A sessão dura 30 dias por decisão registrada em `config.ts`: expirar cedo
     * "não protege nada, só obriga a pessoa a redigitar uma senha que ela viu
     * uma vez só". Derrubar por engano é a mesma perda, com a agravante de ser
     * aleatória.
     *
     * ## O critério
     *
     * Pergunta-se ao servidor quem ele acha que somos. `/me` responde com o
     * mesmo token: se ele TAMBÉM recusar, a sessão de fato acabou e a saída é
     * correta. Se responder, o 401 era daquela requisição — e a sessão continua.
     *
     * O custo é uma chamada a mais num caminho raro. O ganho é não deslogar
     * ninguém por causa de um segundo ruim da rede.
     */
    if (response.status === 401 && usuarioAtual) {
      void confirmarQueASessaoMorreu(usuarioAtual.id, revisao)
    }
    throw new ApiError(
      payload?.message ?? 'Não foi possível concluir a solicitação.',
      response.status,
      payload?.code ?? null,
    )
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

/**
 * Confirma com o servidor antes de encerrar a sessão.
 *
 * Chamada sem `await` de propósito: quem recebeu o 401 já vai tratar o próprio
 * erro, e a decisão de sair não deve segurar a resposta daquela tela.
 *
 * `fetch` direto, e não `apiRequest`: passar por aqui de novo criaria recursão
 * — o 401 do `/me` chamaria outra confirmação.
 */
export async function confirmarQueASessaoMorreu(usuarioId: string, revisao: number): Promise<void> {
  /* A resposta pode chegar depois de uma nova autenticação. */
  if (useAuthStore.getState().user?.id !== usuarioId) return
  try {
    const resposta = await fetch(buildUrl('/me', undefined, 'GET'), {
      credentials: 'include',
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
      headers: { Accept: 'application/json' },
    })
    /* Só 401 e 403 dizem "não é você". 500, 502 e queda de rede dizem "o
       servidor está ruim agora", e isso não é motivo para ninguém sair. */
    if (resposta.status === 401 || resposta.status === 403) {
      useAuthStore.getState().sessionExpired(usuarioId, revisao)
    }
  } catch {
    /* Sem resposta não há veredito: mantém a sessão. */
  }
}
