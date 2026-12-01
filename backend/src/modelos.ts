import { PROVEDORES_DA_NIRA, type ProvedorDaNira } from './config.js'

/**
 * Os modelos da Nira: NVIDIA (NIM). O protocolo é "chat completions", em streaming e com ferramentas.
 * O laço aceita mais de uma camada (se uma falha ANTES de escrever texto, a próxima assume), mas hoje
 * há só a NVIDIA. Sem chave configurada não há resposta: a Nira diz que não tem motor, e não finge.
 */

/** Teto de idas e voltas com ferramentas numa pergunta; a última sai sem ferramenta. */
const MAX_VOLTAS = 6
const MAX_TOKENS = 8000

export interface Ferramenta {
  name: string
  description: string
  input_schema: Record<string, unknown>
}

export interface MensagemDoModelo {
  role: 'user' | 'assistant'
  content: string
}

export class ErroDoModelo extends Error {
  constructor(
    message: string,
    readonly status: number | null,
    readonly tipo: string,
  ) {
    super(message)
  }
}

function mensagemDoErro(nome: string, status: number | null): string {
  if (status === 401 || status === 403) return `A chave de ${nome} foi recusada.`
  if (status === 429) return `O limite de uso de ${nome} foi atingido.`
  if (status === 503 || status === 529) return `${nome} está sobrecarregado agora.`
  return `${nome} não respondeu como esperado.`
}

export function motorConfigurado(): boolean {
  return PROVEDORES_DA_NIRA.length > 0
}

/** Os provedores que entram na cascata, na ordem, para o catálogo e o painel Sistema. */
export function provedoresAtivos(): Array<{ id: string; nome: string; modelo: string }> {
  return PROVEDORES_DA_NIRA.map((p) => ({ id: p.id, nome: p.nome, modelo: p.modelo }))
}

/** A chave é aceita? Lista os modelos do provedor (não gasta tokens). */
export async function verificarProvedor(p: ProvedorDaNira): Promise<void> {
  const resposta = await fetch(`${p.base}/models`, {
    headers: { authorization: `Bearer ${p.chave}` },
    signal: AbortSignal.timeout(6000),
  })
  if (!resposta.ok) throw new ErroDoModelo(mensagemDoErro(p.nome, resposta.status), resposta.status, 'http')
}

async function* lerEventosSse(corpo: ReadableStream<Uint8Array>): AsyncGenerator<Record<string, any>> {
  const leitor = corpo.getReader()
  const decodificador = new TextDecoder()
  let resto = ''
  for (;;) {
    const { value, done } = await leitor.read()
    if (done) break
    resto = (resto + decodificador.decode(value, { stream: true })).replace(/\r\n/g, '\n')
    let fim: number
    while ((fim = resto.indexOf('\n\n')) >= 0) {
      const bruto = resto.slice(0, fim)
      resto = resto.slice(fim + 2)
      const dados = bruto
        .split('\n')
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.slice(5).trimStart())
        .join('\n')
      if (!dados || dados === '[DONE]') continue
      try {
        yield JSON.parse(dados)
      } catch {
        /* pedaço que não é JSON (comentário/ping): ignora */
      }
    }
  }
}

type MensagemApi =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: unknown[] }
  | { role: 'tool'; tool_call_id: string; content: string }

interface Volta {
  texto: string
  chamadas: Array<{ id: string; name: string; argumentos: string }>
  parada: string | null
}

async function umaVolta(
  p: ProvedorDaNira,
  corpo: Record<string, unknown>,
  aoTexto: (t: string) => void,
  signal?: AbortSignal,
): Promise<Volta> {
  const resposta = await fetch(`${p.base}/chat/completions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${p.chave}`, 'content-type': 'application/json' },
    body: JSON.stringify({ ...corpo, model: p.modelo, stream: true }),
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(p.timeoutMs)]) : AbortSignal.timeout(p.timeoutMs),
  })
  if (!resposta.ok || !resposta.body) {
    const detalhe = await resposta.text().catch(() => '')
    console.error(`[nira:${p.id}] ${resposta.status}: ${detalhe.slice(0, 300)}`)
    throw new ErroDoModelo(mensagemDoErro(p.nome, resposta.status), resposta.status, 'http')
  }
  let texto = ''
  let parada: string | null = null
  const chamadas = new Map<number, { id: string; name: string; argumentos: string }>()
  for await (const evento of lerEventosSse(resposta.body)) {
    const escolha = evento.choices?.[0]
    if (!escolha) continue
    const delta = escolha.delta ?? {}
    if (typeof delta.content === 'string' && delta.content) {
      texto += delta.content
      aoTexto(delta.content)
    }
    for (const c of delta.tool_calls ?? []) {
      const i = c.index ?? 0
      const atual = chamadas.get(i) ?? { id: '', name: '', argumentos: '' }
      if (c.id) atual.id = c.id
      if (c.function?.name) atual.name += c.function.name
      if (c.function?.arguments) atual.argumentos += c.function.arguments
      chamadas.set(i, atual)
    }
    if (escolha.finish_reason) parada = escolha.finish_reason
  }
  return {
    texto,
    chamadas: [...chamadas.values()].filter((c) => c.name).map((c, i) => ({ ...c, id: c.id || `chamada_${i}` })),
    parada,
  }
}

export interface PedidoAoModelo {
  sistema: string
  mensagens: MensagemDoModelo[]
  ferramentas: Ferramenta[]
  /** Roda a ferramenta e devolve o texto do resultado (JSON, em geral). */
  executar: (nome: string, entrada: Record<string, unknown>) => Promise<string>
  aoTexto: (texto: string) => void
  aoUsarFerramenta?: (nome: string, entrada: Record<string, unknown>) => void
  /** Avisa qual camada da cascata está respondendo. */
  aoEscolherProvedor?: (id: string, modelo: string) => void
  signal?: AbortSignal
  /** Tempo máximo de cada volta com o motor; relatórios longos pedem mais que o padrão do provedor. */
  tempoLimiteMs?: number
}

async function conversarCom(p: ProvedorDaNira, pedido: PedidoAoModelo, jaEscreveu: () => boolean): Promise<string> {
  const mensagens: MensagemApi[] = [
    { role: 'system', content: pedido.sistema },
    ...pedido.mensagens.map((m): MensagemApi => ({ role: m.role, content: m.content })),
  ]
  const ferramentas = pedido.ferramentas.map((f) => ({
    type: 'function',
    function: { name: f.name, description: f.description, parameters: f.input_schema },
  }))
  let texto = ''
  let separar = false

  for (let volta = 0; volta < MAX_VOLTAS; volta++) {
    const ultima = volta === MAX_VOLTAS - 1
    const r = await umaVolta(
      pedido.tempoLimiteMs ? { ...p, timeoutMs: pedido.tempoLimiteMs } : p,
      {
        max_tokens: MAX_TOKENS,
        messages: mensagens,
        ...(ferramentas.length > 0 ? { tools: ferramentas, tool_choice: ultima ? 'none' : 'auto' } : {}),
      },
      (pedaco) => {
        const prefixo = separar && texto ? '\n\n' : ''
        separar = false
        texto += prefixo + pedaco
        pedido.aoTexto(prefixo + pedaco)
      },
      pedido.signal,
    )
    if (r.chamadas.length === 0) {
      if (!texto.trim()) {
        throw new ErroDoModelo(
          r.parada === 'length' ? 'A resposta ficou longa demais e foi cortada antes de começar.' : 'A Nira não devolveu texto.',
          null,
          'resposta_vazia',
        )
      }
      return texto
    }
    mensagens.push({
      role: 'assistant',
      content: r.texto || null,
      tool_calls: r.chamadas.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: c.argumentos || '{}' } })),
    })
    const resultados = await Promise.all(
      r.chamadas.map(async (c): Promise<MensagemApi> => {
        let entrada: Record<string, unknown> = {}
        try {
          entrada = c.argumentos ? (JSON.parse(c.argumentos) as Record<string, unknown>) : {}
        } catch {
          /* argumentos quebrados: roda sem eles e a ferramenta reclama do que faltar */
        }
        pedido.aoUsarFerramenta?.(c.name, entrada)
        try {
          return { role: 'tool', tool_call_id: c.id, content: await pedido.executar(c.name, entrada) }
        } catch (causa) {
          return { role: 'tool', tool_call_id: c.id, content: causa instanceof Error ? causa.message : 'falha desconhecida' }
        }
      }),
    )
    mensagens.push(...resultados)
    separar = true
  }
  if (!texto.trim()) {
    throw new ErroDoModelo('A Nira consultou os dados, mas não conseguiu escrever a resposta.', null, 'resposta_vazia')
  }
  void jaEscreveu
  return texto
}

/** Pergunta e resposta pela cascata de provedores. Devolve o texto inteiro. */
export async function conversarComModelo(pedido: PedidoAoModelo): Promise<string> {
  if (PROVEDORES_DA_NIRA.length === 0) throw new ErroDoModelo('Nenhum motor da Nira está configurado.', null, 'sem_motor')
  let escreveu = false
  const envolto: PedidoAoModelo = { ...pedido, aoTexto: (t) => ((escreveu = true), pedido.aoTexto(t)) }
  let ultimoErro: unknown = null
  for (const p of PROVEDORES_DA_NIRA) {
    if (pedido.signal?.aborted) break
    try {
      pedido.aoEscolherProvedor?.(p.id, p.modelo)
      return await conversarCom(p, envolto, () => escreveu)
    } catch (causa) {
      ultimoErro = causa
      if (pedido.signal?.aborted || escreveu) throw causa
      console.warn(`[nira] ${p.nome} falhou, tentando a próxima camada:`, causa instanceof Error ? causa.message : causa)
    }
  }
  throw ultimoErro instanceof ErroDoModelo ? ultimoErro : new ErroDoModelo('Nenhum motor da Nira respondeu.', null, 'cascata_esgotada')
}

const INSTRUCAO_DO_DITADO = `Você recebe a transcrição automática de uma pergunta ditada em português do Brasil para a Nira, a assistente de saúde do HPVISION.
Reescreva só o que a pessoa disse: corrija pontuação, maiúsculas e palavras mal reconhecidas (siglas como HPV, SUS, SI-PNI, RNDS, IBGE e UF; nomes de estados e municípios brasileiros). Não responda à pergunta, não resuma, não traduza e não acrescente nada.
Devolva apenas o texto final, sem aspas e sem comentários.`

/** Ditado: a transcrição do Whisper ganha pontuação e siglas certas. */
export async function escreverDitado(transcricao: string, signal?: AbortSignal): Promise<string> {
  const texto = await conversarComModelo({
    sistema: INSTRUCAO_DO_DITADO,
    mensagens: [{ role: 'user', content: transcricao }],
    ferramentas: [],
    executar: async () => '',
    aoTexto: () => {},
    signal,
  })
  return texto.trim() || transcricao
}
