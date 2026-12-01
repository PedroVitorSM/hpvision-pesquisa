import { gzip } from 'node:zlib'
import { promisify } from 'node:util'

import type { Request, Response } from 'express'
import jwt from 'jsonwebtoken'

import { API_DADOS_URL, JWT_SECRET } from './config.js'
const comprimir = promisify(gzip)

/**
 * A previsão é a única rota da API que exige token: ela confere a assinatura de
 * quem chama. O backend assina, para aquele pedido, um token de 60 segundos com a
 * mesma chave que a API conhece. O token da pessoa não atravessa a fronteira.
 */
export function tokenDeServico(request: Request): string {
  return jwt.sign({ sub: request.conta?.id ?? 'hpvision-backend', servico: 'backend' }, JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: 60,
  })
}

/**
 * Encaminha para a API científica o que este backend não atende.
 *
 * ## Por que por exclusão, e não por lista
 *
 * As rotas de `/api` se dividem em duas famílias: as operacionais, que são
 * deste backend (auth, perfil, alertas, Assistente, administração), e as
 * científicas, que são do snapshot epidemiológico. O frontend já mantém essa
 * divisão em `services/rotasDeDados.ts` — e o comentário de lá avisa do preço
 * de duplicá-la: *"foi assim que os alertas passaram meses mostrando fixture
 * com o Postgres vazio"*.
 *
 * Copiar a lista para cá criaria exatamente a segunda cópia contra a qual
 * aquele comentário adverte. Então este módulo não tem lista nenhuma: ele é
 * montado DEPOIS das rotas próprias e antes do 404, e encaminha o que sobrou.
 * O backend não precisa saber quais rotas são científicas — só as suas, que ele
 * já declarou logo acima.
 *
 * ## Em desenvolvimento isto não roda
 *
 * Lá quem separa é o proxy do Vite. Aqui é para a produção, onde o mesmo
 * processo entrega o `dist` do frontend e atende `/api` na mesma origem.
 */
export async function encaminharParaApiDeDados(
  request: Request,
  response: Response,
  proximo: (erro?: unknown) => void,
): Promise<void> {
  /* Sem endereço configurado, o pedido segue para o 404 — que é a resposta
     honesta de um backend que não tem aquela rota nem para onde mandá-la. */
  if (!API_DADOS_URL) {
    proximo()
    return
  }
  // `/api/../metrics` seria normalizado por `new URL` e alcançaria a raiz da API de dados: caminho com `..` é recusado.
  const caminho = String(request.originalUrl).split('?')[0] ?? ''
  if (/(^|\/)\.\.(\/|$)/.test(caminho) || /%2e|%2f|%5c/i.test(caminho) || caminho.includes('\\')) {
    response.status(400).json({ message: 'Caminho inválido.', code: 'dados-invalidos' })
    return
  }

  try {
    const resposta =
      request.method === 'GET' ?
        await buscarGuardado(request.originalUrl, () => buscarNaApi(request))
      : await buscarNaApi(request)
    response.status(resposta.status)
    if (resposta.tipo) response.type(resposta.tipo)
    /* Mapa e lacuna têm ~1 MB de JSON e saíam sem compressão: em gzip viram ~10%. */
    response.vary('Accept-Encoding')
    if (resposta.corpo.length > 1024 && request.acceptsEncodings('gzip') === 'gzip') {
      resposta.gzip ??= await comprimir(resposta.corpo)
      response.setHeader('Content-Encoding', 'gzip')
      response.send(resposta.gzip)
      return
    }
    response.send(resposta.corpo)
  } catch (causa) {
    /*
     * A API fora do ar não pode virar erro genérico da plataforma: as telas de
     * dados precisam distinguir "não há esse dado" de "a fonte não respondeu",
     * e é o 502 que carrega essa diferença.
     */
    console.error('[api-de-dados] falha ao encaminhar', request.originalUrl, causa)
    response.status(502).json({
      message: 'A base de dados científica não respondeu.',
    })
  }
}

interface RespostaDaApi {
  status: number
  tipo: string | null
  corpo: string
  /** O corpo comprimido, feito na primeira vez que alguém o pede e guardado junto. */
  gzip?: Buffer
}

/**
 * GET repetido sai da memória, sem ir à API.
 *
 * ## O que estourava
 *
 * A API limita 120 pedidos/min por IP. Cada carga do painel faz 19 (4 da tela,
 * 15 da pré-carga de `warmup.ts`), então dez recargas num minuto davam ~150 e
 * as telas caíam em 429. Uma secretaria inteira atrás do mesmo IP divide esse
 * limite: sete pessoas entrando no mesmo minuto já bastavam.
 *
 * ## Por que pode ser compartilhado entre usuários
 *
 * A API lê um snapshot somente leitura e não sabe quem pede — o `authorization`
 * não atravessa (ver `buscarNaApi`). A resposta de um GET é função só da URL.
 * Quem chega aqui já passou por `exigirAutenticacao`, montado antes em `index.ts`.
 *
 * ## O que continua protegido
 *
 * O que chega à API — URL nova ou vencida — segue no limite de 120/min por IP,
 * e é ali que mora o custo (painel e mapa levam ~0,4 s cada). O pedido
 * idêntico sai daqui ao custo de servir um arquivo.
 *
 * Só 200 é guardado: um 429 ou 502 guardado seria servido à secretaria inteira
 * por cinco minutos.
 *
 * shortcut: memória de um processo, e até `VALIDADE_MS` atrasado depois de
 * trocar o snapshot (os carimbos `updatedAt` também envelhecem até isso).
 * Com mais de uma réplica, ou snapshot trocado sem reiniciar, mover para Redis.
 */
const VALIDADE_MS = 5 * 60_000 // o mesmo `staleTime` das consultas do frontend
/* Uma combinação de filtros soma ~5,4 MB (mapa, lacuna, risco e unidades têm
   0,9 a 1,7 MB cada); o teto guarda umas dez delas. */
const TETO_CARACTERES = 64 * 1024 * 1024
const TETO_ENTRADAS = 400

interface Guardada {
  ate: number
  /* A promessa, e não o corpo: dez cargas simultâneas da mesma tela viram uma
     ida só à API, em vez de dez que chegam todas antes da primeira voltar. */
  resposta: Promise<RespostaDaApi>
  caracteres: number
}

const guardadas = new Map<string, Guardada>()
let caracteresGuardados = 0

function esquecer(chave: string): void {
  const guardada = guardadas.get(chave)
  if (!guardada) return
  caracteresGuardados -= guardada.caracteres
  guardadas.delete(chave)
}

export function buscarGuardado(
  chave: string,
  buscar: () => Promise<RespostaDaApi>,
): Promise<RespostaDaApi> {
  const agora = Date.now()
  const guardada = guardadas.get(chave)
  if (guardada && guardada.ate > agora) return guardada.resposta
  esquecer(chave)

  const entrada: Guardada = { ate: agora + VALIDADE_MS, resposta: buscar(), caracteres: 0 }
  guardadas.set(chave, entrada)
  while (guardadas.size > TETO_ENTRADAS) esquecer(guardadas.keys().next().value!)
  entrada.resposta.then(
    (resposta) => {
      if (guardadas.get(chave) !== entrada) return
      if (resposta.status !== 200) {
        esquecer(chave)
        return
      }
      entrada.caracteres = Buffer.byteLength(chave) + Buffer.byteLength(resposta.corpo) * 2
      caracteresGuardados += entrada.caracteres
      // O `Map` itera na ordem de inserção: o primeiro é o mais antigo.
      while (caracteresGuardados > TETO_CARACTERES && guardadas.size > 0) {
        esquecer(guardadas.keys().next().value!)
      }
    },
    () => { if (guardadas.get(chave) === entrada) esquecer(chave) },
  )
  return entrada.resposta
}

async function buscarNaApi(request: Request): Promise<RespostaDaApi> {
  const destino = new URL(request.originalUrl, API_DADOS_URL)
  const enviado = await fetch(destino, {
    /* O mesmo prazo do frontend (`TIMEOUT_MS`): sem ele, um pedido pendurado
       ficaria guardado como a resposta daquela URL e todos esperariam nele. */
    signal: AbortSignal.timeout(30_000),
    method: request.method,
    headers: {
      /* Só o que a API científica usa. Repassar o cabeçalho inteiro levaria
         junto o `authorization` desta plataforma para outro serviço, e
         credencial não atravessa fronteira sem motivo. */
      accept: request.get('accept') ?? 'application/json',
      ...(request.get('content-type') ? { 'content-type': request.get('content-type')! } : {}),
      /* A API limita pedidos por IP e confia em um proxy (`trust proxy 1`).
         Sem este cabeçalho, todo usuário chegava lá com o IP deste backend e
         dividia um único limite de 120/min. */
      ...(request.ip ? { 'x-forwarded-for': request.ip } : {}),
      ...(request.method === 'POST' && request.path === '/predicoes' ?
        { authorization: `Bearer ${tokenDeServico(request)}` }
      : {}),
    },
    body:
      request.method === 'GET' || request.method === 'HEAD' ?
        undefined
      : JSON.stringify(request.body),
  })
  return { status: enviado.status, tipo: enviado.headers.get('content-type'), corpo: await enviado.text() }
}
