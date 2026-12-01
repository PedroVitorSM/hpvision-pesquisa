import { timingSafeEqual } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

import cors from 'cors'
import express, { type ErrorRequestHandler } from 'express'

import { exigirAutenticacao, temSessaoValida } from './auth.js'
import { cabecalhosDeSeguranca } from './cabecalhos.js'
import { EM_PRODUCAO, PORT, TRUST_PROXY } from './config.js'
import { initDatabase } from './db.js'
import { PAGINAS_EMBUTIDAS } from './embutido.js'
import { pastasDosEstaticos } from './estaticos.js'
import { origemPermitida } from './cors.js'
import { DocumentoInvalido } from './documentos.js'
import { limitar } from './limite.js'
import { encaminharParaApiDeDados } from './apiDeDados.js'
import { pool } from './db.js'
import { exigirContaAtiva } from './usuarios.js'
import { adminRoutes } from './routes/admin.js'
import { assistantRoutes } from './routes/assistant.js'
import { alertasRoutes } from './routes/alertas.js'
import { authRoutes } from './routes/auth.js'
import { privacidadeRoutes } from './routes/privacidade.js'
import { meRoutes } from './routes/me.js'
import { metasRoutes } from './routes/metas.js'
import { contatosRoutes } from './routes/contatos.js'
import { acoesRoutes } from './routes/acoes.js'
import { pontosRoutes } from './routes/pontos.js'
import { disparoRoutes, gerarAlertasAutomaticos } from './routes/disparo.js'
import { uploadsRoutes } from './routes/uploads.js'

/*
 * A regra de origem do CORS mora em `cors.ts` (comentada lá) — num arquivo
 * próprio para que um teste suba exatamente aquela regra com outro ambiente
 * sem importar `index.ts` (que rodaria `initDatabase()` de verdade).
 */

const app = express()

app.disable('x-powered-by')
/*
 * Quantos proxies à frente o backend confia — ver `TRUST_PROXY` em `config.ts`.
 *
 * Padrão (vazio) é NÃO confiar: o deploy documentado é porta 80 direta, e
 * confiar sem proxy na frente faria o `X-Forwarded-For` do cliente valer como
 * IP. Com um proxy (Caddy, nginx) na frente, o compose de produção passa `1` —
 * aí o freio de `limite.ts` conta o IP real de cada pessoa em vez do IP do
 * proxy para todo mundo.
 */
app.set('trust proxy', TRUST_PROXY)
/* CSP, frameguard e companhia — as regras do site, comentadas em `cabecalhos.ts`. */
app.use(cabecalhosDeSeguranca)
app.use(cors({ origin: origemPermitida }))

/*
 * Teto de requisições, ANTES de ler corpo ou provar a sessão: o excesso é
 * barrado no custo mínimo. Cada camada tem a sua conta — o geral protege a API
 * inteira; os de baixo, o que gasta IA, áudio e arquivo. Contam por sessão
 * (anônimo, por IP), porque atrás do proxy muita gente divide o mesmo IP.
 */
const MINUTO_MS = 60_000
app.use('/api/assistente/transcrever', limitar('iris-audio', 15, 10 * MINUTO_MS, { porSessao: true }))
app.use('/api/assistente/anexo', limitar('iris-anexo', 20, 10 * MINUTO_MS, { porSessao: true }))
app.use('/api/assistente', limitar('iris', 60, MINUTO_MS, { porSessao: true }))
app.use('/api/uploads', limitar('uploads', 30, 60 * MINUTO_MS, { porSessao: true }))
app.use('/api', limitar('api-geral', 900, MINUTO_MS, { porSessao: true }))

/* Resposta com dado de conta ou de conversa nunca fica em cache do navegador ou de proxy. */
app.use(['/api/auth', '/api/me', '/api/admin', '/api/assistente', '/api/alertas', '/api/contatos', '/api/metas', '/api/pontos-de-contato', '/api/acoes', '/api/notificacoes'], (_request, response, proximo) => {
  response.setHeader('Cache-Control', 'no-store')
  proximo()
})
/*
 * O teto do corpo é 1 MB — MENOS na rota de transcrição.
 *
 * Um áudio de 10 MB vira ~13,4 MB de base64 (a codificação infla um terço), e o
 * parser global recusaria antes de a rota existir. Subir o teto global para
 * caber nele daria a TODAS as rotas o direito de receber 15 MB, o que amplia a
 * superfície de abuso de cada uma delas por causa de uma.
 *
 * A ordem importa: este parser é registrado ANTES do global, então ele trata o
 * caminho dele e o global vê o corpo já lido e não faz nada.
 */
/*
 * Autenticação ANTES de ler o corpo — nos dois parsers, por igual.
 *
 * Ler corpo custa CPU e memória no instante em que a requisição chega, e os
 * tetos altos (15 MB, e sobretudo os 100 MB do anexo) existem por causa de
 * uma rota que só quem tem sessão alcança. Sem esta camada, um anônimo
 * mandava 100 MB e o servidor gastava processamento para no fim devolver 401 —
 * o teto era pago antes da conta ser provada. Agora `exigirAutenticacao`
 * roda primeiro e, se falhar, a leitura do corpo nem começa.
 *
 * A ordem do Express é a ordem dos middlewares: por isso a autenticação
 * aparece NA CHAMADA, e não em algum lugar entre as rotas.
 */
app.use('/api/assistente/transcrever', exigirAutenticacao, express.json({ limit: '15mb' }))
/*
 * O anexo chega como BYTES, não como JSON.
 *
 * O parser aceita QUALQUER tipo de conteúdo, porque o navegador manda o mime
 * real do arquivo (docx, xlsx, …) e não `application/octet-stream`. Restringir
 * a um tipo faria o parser ignorar o corpo e a rota receber `undefined`.
 *
 * O nome vem em cabeçalho — é o único metadado que falta quando o corpo é o
 * arquivo inteiro.
 */
app.use('/api/assistente/anexo', exigirAutenticacao, express.raw({ type: '*/*', limit: '100mb' }))
app.use(express.json({ limit: '1mb' }))

/*
 * Arquivos enviados (logo do perfil) — a rota está em `routes/uploads.ts`,
 * com as conferências de nome, caminho e content-type comentadas ao lado.
 */
app.use(uploadsRoutes)

app.get('/api/health', async (_request, response) => {
  // confere o banco com prazo curto: saúde de verdade, não só "o processo está de pé"
  try {
    await Promise.race([pool.query('SELECT 1'), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 2000))])
    response.json({ ok: true, service: 'hpvision-backend' })
  } catch {
    response.status(503).json({ ok: false, service: 'hpvision-backend', banco: 'indisponivel' })
  }
})

/*
 * Alertas automáticos pelo Cron da Vercel (decisão 016): lá não há processo
 * vivo para o `setInterval` do fim deste arquivo. A Vercel chama esta rota uma
 * vez por dia com `Authorization: Bearer <CRON_SECRET>`. Sem o segredo
 * configurado, a rota não existe para ninguém (falha fechada).
 *
 * Fica ANTES das rotas montadas com `exigirAutenticacao` em `/api`, que
 * barrariam o pedido do cron por não ter sessão.
 */
app.get('/api/cron/alertas', async (request, response) => {
  const segredo = process.env.CRON_SECRET ?? ''
  const recebido = request.headers.authorization ?? ''
  const esperado = `Bearer ${segredo}`
  const confere =
    segredo.length >= 16 &&
    recebido.length === esperado.length &&
    timingSafeEqual(Buffer.from(recebido), Buffer.from(esperado))
  if (!confere) {
    response.status(404).json({ message: 'Rota não encontrada.' })
    return
  }
  const ids = await gerarAlertasAutomaticos({})
  console.log(`[alertas] cron: ${ids.length} novo(s)`)
  response.json({ ok: true, novos: ids.length })
})

app.use('/api', authRoutes)
app.use('/api', privacidadeRoutes)
app.use('/api', exigirAutenticacao, meRoutes)
app.use('/api', exigirAutenticacao, alertasRoutes)
app.use('/api', exigirAutenticacao, assistantRoutes)
app.use('/api', exigirAutenticacao, metasRoutes)
app.use('/api', exigirAutenticacao, contatosRoutes)
app.use('/api', exigirAutenticacao, pontosRoutes)
app.use('/api', exigirAutenticacao, acoesRoutes)
app.use('/api', disparoRoutes)
app.use('/api', adminRoutes)

/*
 * Produção: a mesma porta serve o frontend buildado e a API.
 *
 * Em desenvolvimento o Vite cuida do frontend; na VPS não há Vite — o backend
 * entrega o `dist` do frontend e as chamadas `/api` vão para si mesmo (mesma
 * origem, sem CORS). O fallback SPA deixa rotas diretas funcionarem.
 */
const NA_VERCEL = Boolean(process.env.VERCEL)
const pastasEstaticas = pastasDosEstaticos(NA_VERCEL, process.cwd())
const distDoFrontend = pastasEstaticas.app

/*
 * Na Vercel quem entrega os estáticos é a função (decisão 019). Este cabeçalho
 * deixa a CDN guardar a resposta: só o primeiro pedido de cada arquivo chega à
 * função. O cache da CDN é por deploy, então um deploy novo não herda arquivo velho.
 */
const guardarNaCdn: Parameters<typeof express.static>[1] = NA_VERCEL
  ? { setHeaders: (resposta) => resposta.setHeader('Vercel-CDN-Cache-Control', 'max-age=31536000') }
  : {}

/**
 * Uma página HTML do build: a embutida pelo build da Vercel (`embutido.ts`,
 * decisão 016) ou a do disco, como no Docker. Lida uma vez, ao ligar.
 */
function lerPagina(chave: string, arquivo: string): string | null {
  const embutida = PAGINAS_EMBUTIDAS[chave]
  if (embutida !== undefined) return embutida
  return existsSync(arquivo) ? readFileSync(arquivo, 'utf8') : null
}

function enviarHtml(response: express.Response, html: string) {
  response.setHeader('Cache-Control', 'no-cache')
  response.type('html').send(html)
}

/*
 * A landing pública é um projeto à parte (`frontend/landing`, spec 2026-10-08):
 * o app compilado não tem mais o fonte da página inicial. Ela responde em `/`,
 * `/inicio` e `/landing`, com assets em `/landing-assets` e `/fotos` — prefixos
 * que não colidem com o `/assets` do app. Sem a landing no disco, `/` volta a
 * cair no SPA como antes.
 */
const distDaLanding = pastasEstaticas.landing
const paginaDaLanding = (nome: string) => lerPagina(`landing/${nome}`, path.join(distDaLanding, `${nome}.html`))
const landing = {
  inicio: paginaDaLanding('index'),
  termos: paginaDaLanding('termos'),
  privacidade: paginaDaLanding('privacidade'),
  excluirConta: paginaDaLanding('excluir-conta'),
}
const indiceDoApp = lerPagina('app/index', path.join(distDoFrontend, 'index.html'))

/*
 * Os `express.static` abaixo servem os arquivos no Docker e na Vercel. Lá, os
 * mesmos arquivos estão em `backend/public` (o build os copia para lá — ver
 * `scripts/embutir-para-vercel.mjs`), levados junto da função.
 */
if (EM_PRODUCAO && landing.inicio) {
  const inicio = landing.inicio
  app.use('/landing-assets', express.static(path.join(distDaLanding, 'landing-assets'), { ...guardarNaCdn, immutable: true, maxAge: '1y' }))
  app.use('/fotos', express.static(path.join(distDaLanding, 'fotos'), { ...guardarNaCdn, maxAge: '7d' }))
  app.get(['/', '/inicio', '/landing'], (request, response) => {
    /* Quem já entrou não vê a página inicial: vai direto ao painel. `?ver=1` abre a landing mesmo assim. */
    if (request.query.ver !== '1' && temSessaoValida(request)) {
      response.setHeader('Cache-Control', 'no-store')
      response.redirect(302, '/entrada')
      return
    }
    enviarHtml(response, inicio)
  })
  // Termos e Privacidade têm o visual da landing (2026-10-21); o app redireciona para cá.
  const publicas: Array<[string, string | null]> = [
    ['/termos', landing.termos],
    ['/privacidade', landing.privacidade],
    ['/excluir-conta', landing.excluirConta],
  ]
  for (const [rota, html] of publicas) {
    if (html) app.get(rota, (_request, response) => enviarHtml(response, html))
  }
  /* A página do app Android saiu (decisão 020); links antigos, QR code e PDFs caem na página inicial. */
  app.get('/app', (_request, response) => response.redirect(301, '/'))
}

if (EM_PRODUCAO && indiceDoApp) {
  /* Arquivos do build têm hash no nome: podem ser guardados um ano sem risco de versão velha. */
  app.use('/assets', express.static(path.join(distDoFrontend, 'assets'), { ...guardarNaCdn, immutable: true, maxAge: '1y' }))
  app.use(express.static(distDoFrontend, { ...guardarNaCdn, index: false }))
  app.use((request, response, next) => {
    if ((request.method !== 'GET' && request.method !== 'HEAD') || request.path.startsWith('/api')) {
      next()
      return
    }
    enviarHtml(response, indiceDoApp)
  })
}

/*
 * O que sobrou de `/api` é da API científica.
 *
 * Aqui, e não antes: as rotas próprias já foram declaradas acima, então o que
 * chega neste ponto é justamente o que este backend não atende. Encaminhar por
 * exclusão evita manter uma segunda lista de rotas científicas — o frontend já
 * mantém a dele em `services/rotasDeDados.ts`, e duas listas divergem na
 * primeira mudança.
 *
 * Sem `API_DADOS_URL` configurada, o encaminhamento não acontece e o pedido
 * segue para o 404 logo abaixo.
 */
app.use('/api', exigirContaAtiva, encaminharParaApiDeDados)

app.use((_request, response) => {
  response.status(404).json({ message: 'Rota não encontrada.' })
})

/**
 * Erro não tratado: JSON, sempre.
 *
 * Sem isto o Express responde a própria página HTML de erro — e um cliente que
 * espera JSON mostra `<!DOCTYPE html>` na tela. Acontecia de verdade quando um
 * anexo passava do limite: o `body-parser` lança antes de qualquer rota rodar,
 * então nenhum `try` de rota alcança esse caso.
 *
 * O detalhe do erro fica no log do servidor, não na resposta.
 */
app.use(((erro, _request, response, proximo) => {
  if (response.headersSent) {
    proximo(erro)
    return
  }
  const tipo = (erro as { type?: string } | null)?.type
  if (tipo === 'entity.too.large') {
    response.status(413).json({
      message: 'O arquivo passou do tamanho máximo aceito.',
      code: 'arquivo-grande',
    })
    return
  }
  if (tipo === 'entity.parse.failed') {
    response.status(400).json({ message: 'Corpo da requisição inválido.', code: 'corpo-invalido' })
    return
  }
  if (erro instanceof DocumentoInvalido) {
    /*
     * Arquivo que a leitura recusou: 400 para conteúdo ilegível e 413 para
     * estouro de teto (zip bomb) — ver `DocumentoInvalido.status`, em
     * `documentos.ts`. A mensagem é a que a pessoa entende; o detalhe fica no
     * log.
     */
    response.status(erro.status).json({ message: erro.message, code: 'documento-invalido' })
    return
  }
  console.error('erro não tratado:', erro)
  response.status(500).json({ message: 'Erro interno.', code: 'erro-interno' })
}) as ErrorRequestHandler)

await initDatabase()

/*
 * Na Vercel (`VERCEL=1`), o app é a função: ela o importa e chama a cada
 * pedido, sem `listen` nem processo vivo. Os alertas diários vêm do cron
 * (`/api/cron/alertas`, `vercel.json`). Fora dela, como sempre.
 */

if (!NA_VERCEL) {
  app.listen(PORT, () => {
    console.log(`hpvision-backend ouvindo em http://0.0.0.0:${PORT}`)
  })

  /*
   * Alertas automáticos: um minuto depois de subir (a API de dados precisa estar de pé) e a
   * cada 24 horas. Idempotente: o índice único impede repetição, e o teto mantém só os mais urgentes.
   */
  const gerarAlertas = () =>
    gerarAlertasAutomaticos({})
      .then((ids) => console.log(`[alertas] disparo automático: ${ids.length} novo(s)`))
      .catch((erro) => console.warn('[alertas] disparo automático adiado:', erro instanceof Error ? erro.message : erro))
  setTimeout(gerarAlertas, 60_000).unref()
  setInterval(gerarAlertas, 24 * 60 * 60_000).unref()
}

export default app
// Uma promessa rejeitada e esquecida não deve derrubar o servidor inteiro: registra alto e segue.
process.on('unhandledRejection', (motivo) => {
  console.error('[erro] promessa rejeitada sem tratamento:', motivo)
})
