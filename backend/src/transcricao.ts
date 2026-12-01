import {
  TRANSCRICAO_CHAVE,
  TRANSCRICAO_MODELO,
  TRANSCRICAO_URL,
  transcricaoConfigurada,
} from './config.js'

/**
 * Áudio vira texto.
 *
 * Existem dois caminhos que precisam disto — o ditado do microfone e o anexo de
 * áudio — e eles diferem só em tamanho e em paciência. O que não muda é a
 * conversa com o serviço, e é ela que mora aqui.
 *
 * O serviço é o `faster-whisper-server` do próprio compose, que fala a API de
 * áudio da OpenAI. Trocar por outro provedor é trocar três variáveis de
 * ambiente, não este arquivo.
 */

/** Formatos que o decodificador do Whisper aceita, por extensão. */
export const EXTENSOES_DE_AUDIO = new Set([
  'aac',
  'aiff',
  'amr',
  'flac',
  'm4a',
  'mp3',
  'mp4',
  'mpeg',
  'mpga',
  'oga',
  'ogg',
  'opus',
  'wav',
  'weba',
  'webm',
  'wma',
])

export function ehAudio(nome: string): boolean {
  const extensao = nome.split('.').pop()?.toLowerCase() ?? ''
  return EXTENSOES_DE_AUDIO.has(extensao)
}

/** O motivo pelo qual não deu — para a rota escolher o status HTTP. */
export type FalhaDeTranscricao = 'indisponivel' | 'recusado' | 'demorou' | 'falhou'

export class TranscricaoInvalida extends Error {
  constructor(
    readonly motivo: FalhaDeTranscricao,
    mensagem: string,
    readonly detalhe?: string,
  ) {
    super(mensagem)
    this.name = 'TranscricaoInvalida'
  }
}

/**
 * Manda os bytes e devolve o que foi dito.
 *
 * `nomeArquivo` não é enfeite: os serviços de transcrição escolhem o
 * decodificador pela EXTENSÃO do nome, não pelo mime da parte multipart. Um
 * `.wav` chamado `audio` volta como erro de formato.
 *
 * `tempoLimiteMs` é do chamador porque um ditado de trinta segundos e uma
 * reunião de uma hora não merecem a mesma espera.
 */
export async function transcrever(
  bytes: Buffer,
  nomeArquivo: string,
  tempoLimiteMs: number,
): Promise<string> {
  if (!transcricaoConfigurada()) {
    throw new TranscricaoInvalida(
      'indisponivel',
      'A transcrição de áudio não está configurada nesta instalação.',
    )
  }

  if (ehAssemblyAI()) return transcreverComAssemblyAI(bytes, tempoLimiteMs)

  const formulario = new FormData()
  formulario.append('file', new Blob([new Uint8Array(bytes)]), nomeArquivo)
  formulario.append('model', TRANSCRICAO_MODELO)
  formulario.append('language', 'pt')

  let resposta: Response
  try {
    resposta = await fetch(TRANSCRICAO_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${TRANSCRICAO_CHAVE}` },
      body: formulario,
      signal: AbortSignal.timeout(tempoLimiteMs),
    })
  } catch (causa) {
    /* Sem resposta nenhuma (conexão recusada, nome que não resolve) é o serviço
       fora do ar — e quem usa precisa saber disso, não de um "não foi possível". */
    const expirou = causa instanceof Error && causa.name === 'TimeoutError'
    throw new TranscricaoInvalida(
      expirou ? 'demorou' : 'indisponivel',
      expirou
        ? 'A transcrição demorou demais. Tente um áudio mais curto.'
        : 'O serviço de transcrição de voz está desligado. O ditado volta quando ele for ligado.',
      causa instanceof Error ? causa.message : 'desconhecido',
    )
  }

  if (!resposta.ok) {
    const detalhe = await resposta.text().catch(() => '')
    throw new TranscricaoInvalida(
      'recusado',
      'O serviço de transcrição recusou o áudio.',
      `${resposta.status} ${detalhe.slice(0, 300)}`,
    )
  }

  const dados = (await resposta.json()) as { text?: string }
  return (dados.text ?? '').trim()
}

/* --------------------------------------------------------------- AssemblyAI */

/** `TRANSCRICAO_URL=https://api.assemblyai.com` liga o AssemblyAI no lugar do serviço estilo OpenAI. */
export const ehAssemblyAI = (url: string = TRANSCRICAO_URL): boolean => /(^|\/\/|\.)assemblyai\.com/i.test(url)

const baseDoAssemblyAI = (url: string = TRANSCRICAO_URL): string => `${new URL(url).origin}/v2`

/**
 * AssemblyAI: sobe os bytes, abre o trabalho e consulta até terminar. Mesmos erros do caminho
 * padrão, para as rotas não saberem qual provedor está ligado.
 */
export async function transcreverComAssemblyAI(
  bytes: Buffer,
  tempoLimiteMs: number,
  opcoes: { url?: string; chave?: string; esperaMs?: number } = {},
): Promise<string> {
  const base = baseDoAssemblyAI(opcoes.url)
  const chave = opcoes.chave ?? TRANSCRICAO_CHAVE
  const esperaMs = opcoes.esperaMs ?? 1000
  const limite = Date.now() + tempoLimiteMs
  const cabecalho = { authorization: chave }
  const restante = () => AbortSignal.timeout(Math.max(1000, limite - Date.now()))
  const recusar = async (resposta: Response): Promise<never> => {
    const detalhe = await resposta.text().catch(() => '')
    throw new TranscricaoInvalida(
      'recusado',
      'O serviço de transcrição recusou o áudio.',
      `${resposta.status} ${detalhe.slice(0, 300)}`,
    )
  }
  const desligado = (causa: unknown): never => {
    const expirou = causa instanceof Error && causa.name === 'TimeoutError'
    throw new TranscricaoInvalida(
      expirou ? 'demorou' : 'indisponivel',
      expirou
        ? 'A transcrição demorou demais. Tente um áudio mais curto.'
        : 'O serviço de transcrição de voz está desligado. O ditado volta quando ele for ligado.',
      causa instanceof Error ? causa.message : 'desconhecido',
    )
  }

  try {
    const subida = await fetch(`${base}/upload`, {
      method: 'POST',
      headers: { ...cabecalho, 'content-type': 'application/octet-stream' },
      body: new Uint8Array(bytes),
      signal: restante(),
    })
    if (!subida.ok) return await recusar(subida)
    const { upload_url: audioUrl } = (await subida.json()) as { upload_url?: string }

    const abertura = await fetch(`${base}/transcript`, {
      method: 'POST',
      headers: { ...cabecalho, 'content-type': 'application/json' },
      body: JSON.stringify({ audio_url: audioUrl, language_code: 'pt', speech_models: ['universal-3-pro', 'universal-2'] }),
      signal: restante(),
    })
    if (!abertura.ok) return await recusar(abertura)
    const { id } = (await abertura.json()) as { id?: string }

    while (Date.now() < limite) {
      await new Promise((resolver) => setTimeout(resolver, esperaMs))
      const consulta = await fetch(`${base}/transcript/${id}`, { headers: cabecalho, signal: restante() })
      if (!consulta.ok) return await recusar(consulta)
      const dados = (await consulta.json()) as { status?: string; text?: string | null; error?: string }
      if (dados.status === 'completed') return (dados.text ?? '').trim()
      if (dados.status === 'error') {
        throw new TranscricaoInvalida('recusado', 'O serviço de transcrição recusou o áudio.', String(dados.error ?? '').slice(0, 300))
      }
    }
    throw new TranscricaoInvalida('demorou', 'A transcrição demorou demais. Tente um áudio mais curto.')
  } catch (causa) {
    if (causa instanceof TranscricaoInvalida) throw causa
    return desligado(causa)
  }
}
