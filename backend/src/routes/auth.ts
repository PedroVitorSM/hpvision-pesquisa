import bcrypt from 'bcryptjs'
import { Router, type Request, type Response } from 'express'

import { randomBytes } from 'node:crypto'

import {
  COOKIE_PENDENCIA_GOOGLE,
  assinarPendenciaGoogle,
  cookieSeguro,
  definirCookieDeSessao,
  lerPendenciaGoogle,
  limparCookieDeSessao,
  lerCookie,
} from '../auth.js'
import { conferirCodigo, emitirCodigo, ultimoCodigoSemSmtp, type ResultadoConferencia } from '../codigos.js'
import { APP_URL, EM_PRODUCAO, PAPEL_PADRAO_SOLICITACAO, RESEND_API_KEY } from '../config.js'
import { LIMITE_POR_PAPEL, PAPEIS_DO_SISTEMA, pool } from '../db.js'
import { dispositivoConhecido, dispositivoDaRequisicao, registrarDispositivo } from '../dispositivos.js'
import { limitar } from '../limite.js'
import { registrarLog } from '../logs.js'
import {
  SENHA_MINIMA,
  ehPapel,
  emailValido,
  falhar,
  limparQuestionario,
  normalizarEmail,
  senhaValida,
  sessao,
  textoOpcional,
  usuarioPorEmail,
  usuarioPorId,
  type LinhaUsuario,
} from '../usuarios.js'

/**
 * Entrada na plataforma — as rotas públicas de `/api/auth`.
 *
 * O desenho tem duas provas por e-mail, e cada uma cobre um buraco diferente:
 *
 *   - **verificação da conta** (`verificacao`): quem se cadastra prova que o
 *     e-mail é dele. Só vale para conta `pendente`.
 *   - **verificação do navegador** (`dispositivo`): senha certa num navegador
 *     novo pede um código. Senha vazada, sozinha, deixa de bastar.
 *
 * Nenhum código abre sessão sozinho numa conta já ativa — a sessão de conta
 * ativa sempre passa pela senha (decisões/007, achado 2 da auditoria).
 *
 * As respostas que poderiam confirmar se um e-mail tem conta (recuperar senha,
 * reenviar código) dizem `ok` nos dois casos.
 */
const CONTAS_REVISAO = new Set((process.env.CONTAS_REVISAO ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean))

export const authRoutes = Router()

const MINUTO = 60 * 1000

/** A mesma frase para e-mail inexistente e senha errada — não se enumera conta. */
const CREDENCIAIS_INVALIDAS = 'E-mail ou senha incorretos.'

/** Quem se cadastrou depois de os quatro cargos terem titular. */
const AGUARDANDO_APROVACAO =
  'E-mail confirmado. Seu acesso como Visualizador aguarda a aprovação da administração.'

/** Confirmou o e-mail, mas a administração ainda não liberou: nunca entrou. */
const aguardandoAprovacao = (conta: LinhaUsuario) =>
  conta.situacao === 'inativo' && !!conta.email_verificado_em && !conta.last_access_em

const MENSAGEM_DO_CODIGO: Record<Exclude<ResultadoConferencia, 'ok'>, [string, string]> = {
  invalido: ['codigo-invalido', 'Código incorreto. Confira os seis dígitos.'],
  expirado: ['codigo-expirado', 'Este código expirou. Peça um novo.'],
  excedido: ['codigo-excedido', 'Tentativas demais com este código. Peça um novo.'],
  /* A conta inteira barrada (`codigos.ts`): é o resultado que ninguém quer
     ver, e o motivo pelo qual cada erro custa mais caro que o anterior. */
  bloqueado: [
    'codigo-bloqueado',
    'Tentativas demais: este acesso está barrado por alguns minutos. Aguarde e tente de novo.',
  ],
}

/** Marca o acesso e devolve a linha atualizada — o `lastAccessAt` da resposta já é o de agora. */
async function marcarAcesso(conta: LinhaUsuario): Promise<LinhaUsuario> {
  const r = await pool.query<{ last_access_em: Date }>(
    `UPDATE usuarios
        SET last_access_em = now(),
            reivindicado_em = COALESCE(reivindicado_em, now()),
            senha_inicial = NULL
      WHERE id = $1
      RETURNING last_access_em`,
    [conta.id],
  )
  return { ...conta, last_access_em: r.rows[0]?.last_access_em ?? new Date() }
}

const corpo = (request: Request) => (request.body ?? {}) as Record<string, unknown>

/** Grava a sessão no cookie HttpOnly e devolve só o usuário: o token não sai para o JavaScript. */
function entregarSessao(request: Request, response: Response, usuario: LinhaUsuario): void {
  const { token, user } = sessao(usuario)
  definirCookieDeSessao(request, response, token)
  response.json({ user })
}

/* ------------------------------------------------------------------ login */

authRoutes.post('/auth/login', limitar('login', 8, 5 * MINUTO), async (request, response) => {
  const { email, password } = corpo(request)
  if (!emailValido(email) || typeof password !== 'string' || !password) {
    falhar(response, 400, 'dados-invalidos', 'Informe e-mail e senha.')
    return
  }

  const conta = await usuarioPorEmail(email)
  const senhaConfere = conta ? await bcrypt.compare(password, conta.senha_hash) : false

  if (!conta || !senhaConfere) {
    await registrarLog('login.falha', request, { email: normalizarEmail(email) }, conta?.id)
    falhar(response, 401, 'credenciais-invalidas', CREDENCIAIS_INVALIDAS)
    return
  }

  // Os estados só são revelados DEPOIS da senha certa.
  if (aguardandoAprovacao(conta)) {
    falhar(response, 403, 'aguardando-aprovacao', AGUARDANDO_APROVACAO)
    return
  }
  if (conta.situacao === 'bloqueado' || conta.situacao === 'inativo') {
    await registrarLog('login.bloqueado', request, { situacao: conta.situacao }, conta.id)
    falhar(response, 403, 'usuario-bloqueado', 'Este acesso está desativado. Fale com a administração.')
    return
  }

  const dispositivoId = dispositivoDaRequisicao(request)
  // CONTAS_REVISAO (e-mails separados por vírgula): não pede código de navegador novo. Existe porque o site
  // ainda não envia e-mail em produção; só vale para os e-mails listados no ambiente do servidor. Lista mínima.
  const ehContaRevisao = CONTAS_REVISAO.has(conta.email)
  // Atalho de desenvolvimento: NUNCA em produção (lá, e-mail @hpvision.test ou falta de chave Resend não dispensam código).
  const ehContaLocal =
    !EM_PRODUCAO &&
    (conta.email === 'dev@hpvision.test' ||
      conta.email.endsWith('@hpvision.test') ||
      conta.email.endsWith('@hpvision.local') ||
      !RESEND_API_KEY)

  if (conta.situacao === 'pendente' || !conta.email_verificado_em) {
    if (ehContaLocal) {
      // Em contas locais/desenvolvimento, auto-ativa a conta no primeiro login.
      await pool.query('UPDATE usuarios SET email_verificado_em = now(), situacao = $1 WHERE id = $2', ['ativo', conta.id])
      conta.situacao = 'ativo'
      conta.email_verificado_em = new Date()
    } else {
      await emitirCodigo(conta.id, conta.email, 'verificacao', conta.nome)
      await registrarLog('login.nao-verificado', request, undefined, conta.id)
      const codigoDemonstracao = ultimoCodigoSemSmtp(conta.id, 'verificacao')
      response.status(403).json({
        code: 'email-nao-verificado',
        message: 'Confirme seu e-mail com o código que acabamos de enviar.',
        ...(codigoDemonstracao ? { codigoDemonstracao } : {}),
      })
      return
    }
  }

  if (ehContaLocal && dispositivoId && !(await dispositivoConhecido(conta.id, dispositivoId))) {
    await registrarDispositivo(conta.id, dispositivoId, request)
  }
  const ehDispositivoConhecido =
    ehContaLocal ||
    ehContaRevisao ||
    (dispositivoId === 'hpvision-dev-navegador-local-0001' && (await dispositivoConhecido(conta.id, dispositivoId))) ||
    (dispositivoId ? await dispositivoConhecido(conta.id, dispositivoId) : false)

  if (!ehDispositivoConhecido) {
    await emitirCodigo(conta.id, conta.email, 'dispositivo', conta.nome)
    await registrarLog('login.dispositivo-pendente', request, undefined, conta.id)
    const codigoDemonstracao = ultimoCodigoSemSmtp(conta.id, 'dispositivo')
    response.status(403).json({
      code: 'dispositivo-nao-verificado',
      message: 'Verificação obrigatória de acesso: enviamos um código de 6 dígitos para o seu e-mail.',
      ...(codigoDemonstracao ? { codigoDemonstracao } : {}),
    })
    return
  }

  const atual = await marcarAcesso(conta)
  await registrarLog('login.sucesso', request, undefined, conta.id)
  entregarSessao(request, response, atual)
})

authRoutes.post('/auth/logout', async (request, response) => {
  const { email } = corpo(request)
  const conta = emailValido(email) ? await usuarioPorEmail(email) : null
  await registrarLog('logout', request, undefined, conta?.id)
  limparCookieDeSessao(request, response)
  response.json({ ok: true })
})

/* ------------------------------------------------------------- cadastro */

/**
 * Cada cargo tem UM titular — o banco é quem sabe se a vaga está livre.
 *
 * Os quatro cargos, administrador inclusive, ficam no cadastro enquanto não
 * têm titular (`usuarios.titular_desde`, migração 010). Titular é quem
 * CONFIRMOU o e-mail: cadastro esquecido sem código não segura vaga. Com os
 * quatro ocupados o cadastro vira `normal`: entra-se como visualizador e a
 * administração aprova.
 */
async function vagasDePapel() {
  const { rows } = await pool.query<{ papel: string; n: number }>(
    'SELECT papel, count(*)::int AS n FROM usuarios WHERE titular_desde IS NOT NULL GROUP BY papel',
  )
  const titulares = new Map(rows.map((linha) => [linha.papel, linha.n]))
  /* Cada cargo tem 1 vaga (LIMITE_POR_PAPEL). */
  const papeis = PAPEIS_DO_SISTEMA.map((papel) => ({
    papel,
    disponivel: (titulares.get(papel) ?? 0) < LIMITE_POR_PAPEL[papel],
    vagas: Math.max(0, LIMITE_POR_PAPEL[papel] - (titulares.get(papel) ?? 0)),
  }))
  const modo: 'cargos' | 'normal' = papeis.some((p) => p.disponivel) ? 'cargos' : 'normal'
  return { papeis, cadastroAberto: true, modo }
}

/**
 * Tenta ficar com uma vaga de titular do cargo. A contagem e a gravação rodam
 * sob uma trava por cargo, então duas confirmações simultâneas não passam do
 * limite; o índice único do banco (migração 020) é a segunda barreira.
 * Devolve `false` quando as vagas já estão cheias (a conta vira cadastro normal).
 */
async function tomarVagaDeTitular(contaId: string, papel: string): Promise<boolean> {
  const limite = (LIMITE_POR_PAPEL as Record<string, number>)[papel] ?? 0
  const cliente = await pool.connect()
  try {
    await cliente.query('BEGIN')
    await cliente.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`titular:${papel}`])
    const { rows } = await cliente.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM usuarios WHERE papel = $1 AND titular_desde IS NOT NULL AND id <> $2',
      [papel, contaId],
    )
    if ((rows[0]?.n ?? 0) >= limite) {
      await cliente.query('ROLLBACK')
      return false
    }
    await cliente.query('UPDATE usuarios SET titular_desde = now() WHERE id = $1', [contaId])
    await cliente.query('COMMIT')
    return true
  } catch (causa) {
    await cliente.query('ROLLBACK').catch(() => undefined)
    if ((causa as { code?: string }).code === '23505') return false
    throw causa
  } finally {
    cliente.release()
  }
}

authRoutes.get('/auth/papeis', limitar('papeis', 30, MINUTO), async (_request, response) => {
  response.json(await vagasDePapel())
})

authRoutes.post('/auth/solicitar-acesso', limitar('cadastro', 5, 30 * MINUTO), async (request, response) => {
  const dados = corpo(request)
  const nome = textoOpcional(dados.nome, 120)
  if (!nome || !emailValido(dados.email)) {
    falhar(response, 400, 'dados-invalidos', 'Preencha nome e e-mail.')
    return
  }
  if (!senhaValida(dados.senha)) {
    falhar(response, 400, 'senha-fraca', `A senha precisa de ao menos ${SENHA_MINIMA} caracteres.`)
    return
  }

  /* Com cargo livre, a pessoa escolhe um deles; sem nenhum, o cargo vem daqui e
     o que o navegador mandar é ignorado. */
  const vagas = await vagasDePapel()
  let papel: string = PAPEL_PADRAO_SOLICITACAO
  if (vagas.modo === 'cargos') {
    if (!ehPapel(dados.papel)) {
      falhar(response, 400, 'dados-invalidos', 'Escolha o cargo.')
      return
    }
    if (!vagas.papeis.find((p) => p.papel === dados.papel)?.disponivel) {
      falhar(response, 409, 'papel-ocupado', 'Este cargo acabou de ser ocupado. Escolha outro.')
      return
    }
    papel = dados.papel
  }

  const existente = await usuarioPorEmail(dados.email)
  if (existente) {
    // Conta pendente pede o código de novo; conta ativa não é revelada.
    if (existente.situacao === 'pendente') {
      await emitirCodigo(existente.id, existente.email, 'verificacao', existente.nome)
      const codigoDemonstracao = ultimoCodigoSemSmtp(existente.id, 'verificacao')
      response.json({ ok: true, ...(codigoDemonstracao ? { codigoDemonstracao } : {}) })
      return
    }
    response.json({ ok: true })
    return
  }

  const r = await pool.query<{ id: string; email: string }>(
    `INSERT INTO usuarios (email, nome, instituicao, papel, situacao, senha_hash)
     VALUES ($1, $2, $3, $4, 'pendente', $5)
     RETURNING id, email`,
    [normalizarEmail(dados.email), nome, textoOpcional(dados.instituicao), papel, await bcrypt.hash(dados.senha, 10)],
  )
  const nova = r.rows[0]!

  const questionario = limparQuestionario(dados.questionario)
  if (questionario) {
    await pool
      .query(
        `INSERT INTO preferencias (usuario_id, dados, atualizada_em)
         VALUES ($1, $2::jsonb, now())
         ON CONFLICT (usuario_id) DO UPDATE
           SET dados = preferencias.dados || EXCLUDED.dados,
               atualizada_em = now()`,
        [nova.id, JSON.stringify({ questionario })],
      )
      .catch(() => undefined)
  }

  await emitirCodigo(nova.id, nova.email, 'verificacao', nome)
  await registrarLog(
    'acesso.solicitado',
    request,
    {
      papel,
      modo: vagas.modo,
      instituicao: textoOpcional(dados.instituicao, 160),
      motivo: textoOpcional(dados.motivo, 500),
      questionario,
    },
    nova.id,
  )
  const codigoDemonstracao = ultimoCodigoSemSmtp(nova.id, 'verificacao')
  response.json({ ok: true, ...(codigoDemonstracao ? { codigoDemonstracao } : {}) })
})

/* ------------------------------------------------------------ códigos */

authRoutes.post('/auth/verificar-codigo', limitar('codigo', 20, 15 * MINUTO), async (request, response) => {
  const { email, codigo } = corpo(request)
  const conta = emailValido(email) ? await usuarioPorEmail(email) : null

  // Só conta PENDENTE abre sessão com o código sozinho (achado 2).
  if (!conta || conta.situacao !== 'pendente' || typeof codigo !== 'string') {
    falhar(response, 400, 'codigo-invalido', MENSAGEM_DO_CODIGO.invalido[1])
    return
  }

  const resultado = await conferirCodigo(conta.id, 'verificacao', codigo)
  if (resultado !== 'ok') {
    const [code, message] = MENSAGEM_DO_CODIGO[resultado]
    falhar(response, 400, code, message)
    return
  }

  /* A titularidade do cargo é decidida AQUI, pelo índice único da migração 010:
     se outra conta já é titular (cadastro normal, ou alguém confirmou o mesmo
     cargo primeiro), o UPDATE falha com 23505 e esta conta vira visualizador
     aguardando aprovação — nunca um segundo titular. */
  const titular = await tomarVagaDeTitular(conta.id, conta.papel)

  if (!titular) {
    await pool.query(
      `UPDATE usuarios
          SET papel = $2, situacao = 'inativo', email_verificado_em = now()
        WHERE id = $1`,
      [conta.id, PAPEL_PADRAO_SOLICITACAO],
    )
    await registrarLog('acesso.aguardando-aprovacao', request, { pediu: conta.papel }, conta.id)
    falhar(response, 403, 'aguardando-aprovacao', AGUARDANDO_APROVACAO)
    return
  }

  await pool.query(
    `UPDATE usuarios SET situacao = 'ativo', email_verificado_em = now() WHERE id = $1`,
    [conta.id],
  )
  // Quem acabou de provar o e-mail NESTE navegador não precisa prová-lo de novo.
  const dispositivo = dispositivoDaRequisicao(request)
  if (dispositivo) await registrarDispositivo(conta.id, dispositivo, request)

  const atual = await marcarAcesso({ ...conta, situacao: 'ativo', email_verificado_em: new Date() })
  await registrarLog('conta.verificada', request, undefined, conta.id)
  entregarSessao(request, response, atual)
})

authRoutes.post('/auth/verificar-dispositivo', limitar('codigo', 20, 15 * MINUTO), async (request, response) => {
  const { email, senha, codigo } = corpo(request)
  const conta = emailValido(email) ? await usuarioPorEmail(email) : null
  const senhaConfere = conta && typeof senha === 'string' ? await bcrypt.compare(senha, conta.senha_hash) : false

  if (!conta || !senhaConfere) {
    falhar(response, 401, 'credenciais-invalidas', CREDENCIAIS_INVALIDAS)
    return
  }
  // A conta pode ter sido bloqueada entre o login e o código (achado 8).
  if (conta.situacao !== 'ativo') {
    falhar(response, 403, 'usuario-bloqueado', 'Este acesso está desativado. Fale com a administração.')
    return
  }

  const dispositivo = dispositivoDaRequisicao(request)
  if (!dispositivo) {
    falhar(response, 400, 'dados-invalidos', 'Este navegador não enviou identificação. Recarregue a página.')
    return
  }

  const resultado = await conferirCodigo(conta.id, 'dispositivo', String(codigo ?? ''))
  if (resultado !== 'ok') {
    const [code, message] = MENSAGEM_DO_CODIGO[resultado]
    falhar(response, 400, code, message)
    return
  }

  await registrarDispositivo(conta.id, dispositivo, request)
  const atual = await marcarAcesso(conta)
  await registrarLog('dispositivo.verificado', request, undefined, conta.id)
  entregarSessao(request, response, atual)
})

authRoutes.post('/auth/reenviar-codigo', limitar('reenvio', 6, 15 * MINUTO), async (request, response) => {
  const { email, proposito } = corpo(request)
  const conta = emailValido(email) ? await usuarioPorEmail(email) : null
  let codigoDemonstracao: string | undefined

  if (conta) {
    // Verificação só para quem ainda não verificou (achado 2); recuperação para qualquer conta.
    if (proposito === 'verificacao' && conta.situacao === 'pendente') {
      await emitirCodigo(conta.id, conta.email, 'verificacao', conta.nome)
      codigoDemonstracao = ultimoCodigoSemSmtp(conta.id, 'verificacao')
    } else if (proposito === 'recuperacao') {
      await emitirCodigo(conta.id, conta.email, 'recuperacao', conta.nome)
      codigoDemonstracao = ultimoCodigoSemSmtp(conta.id, 'recuperacao')
    } else if (proposito === 'dispositivo' && conta.situacao === 'ativo') {
      await emitirCodigo(conta.id, conta.email, 'dispositivo', conta.nome)
      codigoDemonstracao = ultimoCodigoSemSmtp(conta.id, 'dispositivo')
    }
  }
  response.json({ ok: true, ...(codigoDemonstracao ? { codigoDemonstracao } : {}) })
})

/* --------------------------------------------------------- senha */

authRoutes.post('/auth/recuperar-senha', limitar('recuperacao', 5, 30 * MINUTO), async (request, response) => {
  const { email } = corpo(request)
  const conta = emailValido(email) ? await usuarioPorEmail(email) : null
  let codigoDemonstracao: string | undefined
  if (conta && conta.situacao !== 'bloqueado') {
    await emitirCodigo(conta.id, conta.email, 'recuperacao', conta.nome)
    await registrarLog('senha.recuperacao-pedida', request, undefined, conta.id)
    codigoDemonstracao = ultimoCodigoSemSmtp(conta.id, 'recuperacao')
  }
  response.json({ ok: true, ...(codigoDemonstracao ? { codigoDemonstracao } : {}) })
})

/** Passo 2 da recuperação. Não devolve sessão de propósito: quem redefine, entra pela porta. */
authRoutes.post('/auth/redefinir-senha', limitar('redefinicao', 5, 60 * MINUTO), async (request, response) => {
  const { email, codigo, senha } = corpo(request)
  const conta = emailValido(email) ? await usuarioPorEmail(email) : null
  if (!conta || typeof codigo !== 'string') {
    falhar(response, 400, 'codigo-invalido', MENSAGEM_DO_CODIGO.invalido[1])
    return
  }
  if (!senhaValida(senha)) {
    falhar(response, 400, 'senha-fraca', `A senha precisa de ao menos ${SENHA_MINIMA} caracteres.`)
    return
  }

  const resultado = await conferirCodigo(conta.id, 'recuperacao', codigo)
  if (resultado !== 'ok') {
    const [code, message] = MENSAGEM_DO_CODIGO[resultado]
    falhar(response, 400, code, message)
    return
  }

  await pool.query('UPDATE usuarios SET senha_hash = $1, senha_inicial = NULL, sessao_valida_desde = now() WHERE id = $2', [
    await bcrypt.hash(senha, 10),
    conta.id,
  ])
  await registrarLog('senha.redefinida', request, undefined, conta.id)
  response.json({ ok: true })
})

/* ------------------------------------------------------- entrar com Google */

/* Credenciais do cliente OAuth (Google Cloud). Sem elas não há como entrar. */
const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID ?? '').trim()
const GOOGLE_CLIENT_SECRET = (process.env.GOOGLE_CLIENT_SECRET ?? '').trim()
const GOOGLE_CONFIGURADO = Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET)
/* Origem pela qual o navegador chega ao site: a mesma cadastrada no Google. */
const BASE_DO_GOOGLE = (process.env.GOOGLE_REDIRECT_BASE ?? APP_URL).replace(/\/$/, '')
const COOKIE_ESTADO_GOOGLE = 'hpv_google_estado'
const COOKIE_DISPOSITIVO_GOOGLE = 'hpv_google_dispositivo'
const DISPOSITIVO_VALIDO = /^[A-Za-z0-9_-]{8,80}$/
const CAMINHO_GOOGLE = '/api/auth/google'
const URI_DE_RETORNO_GOOGLE = `${BASE_DO_GOOGLE}${CAMINHO_GOOGLE}/callback`

/*
 * A tela de acesso pergunta antes se o botão do Google tem para onde ir.
 *
 * Sem isto, o clique navegava a página inteira para `/api/auth/google` e, numa
 * instalação sem as credenciais, o navegador parava num JSON de erro — fora do
 * login e sem caminho de volta. Público de propósito: a resposta é só um sim ou
 * não, não revela nenhuma credencial.
 */
authRoutes.get('/auth/google/disponivel', (_request, response) => {
  response.set('Cache-Control', 'no-store').json({ disponivel: GOOGLE_CONFIGURADO })
})

authRoutes.get('/auth/google', (request, response) => {
  if (!GOOGLE_CONFIGURADO) {
    /* Acesso direto (link salvo, cliente antigo): volta ao login com o aviso,
       em vez de despejar JSON na tela. */
    response.redirect(`${BASE_DO_GOOGLE}/login?erro=google-indisponivel`)
    return
  }
  /* O estado amarra a volta do Google a este navegador (proteção contra CSRF no login). */
  const estado = randomBytes(24).toString('hex')
  /* O id do navegador vem na URL e vira cookie: é a prova de que o dispositivo já é conhecido. */
  const dispositivoRecebido = typeof request.query.dispositivo === 'string' ? request.query.dispositivo : ''
  response.cookie(COOKIE_DISPOSITIVO_GOOGLE, DISPOSITIVO_VALIDO.test(dispositivoRecebido) ? dispositivoRecebido : '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: request.secure,
    path: CAMINHO_GOOGLE,
    maxAge: 10 * 60 * 1000,
  })
  response.cookie(COOKIE_ESTADO_GOOGLE, estado, {
    httpOnly: true,
    sameSite: 'lax',
    secure: request.secure,
    path: CAMINHO_GOOGLE,
    maxAge: 10 * 60 * 1000,
  })
  const destino = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  destino.searchParams.set('client_id', GOOGLE_CLIENT_ID)
  destino.searchParams.set('redirect_uri', URI_DE_RETORNO_GOOGLE)
  destino.searchParams.set('response_type', 'code')
  destino.searchParams.set('scope', 'openid email profile')
  destino.searchParams.set('state', estado)
  destino.searchParams.set('prompt', 'select_account')
  response.redirect(destino.toString())
})

authRoutes.get('/auth/google/callback', async (request, response) => {
  const voltarAoLogin = (motivo: string) => response.redirect(`${BASE_DO_GOOGLE}/login?erro=${motivo}`)
  const codigo = typeof request.query.code === 'string' ? request.query.code : ''
  const estadoRecebido = typeof request.query.state === 'string' ? request.query.state : ''
  const estadoEsperado = lerCookie(request, COOKIE_ESTADO_GOOGLE)
  response.clearCookie(COOKIE_ESTADO_GOOGLE, { path: CAMINHO_GOOGLE })
  if (!codigo || !estadoEsperado || estadoRecebido !== estadoEsperado) return voltarAoLogin('google-estado')

  /* Troca o código por um id_token e pede ao próprio Google que valide esse token. */
  const troca = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: codigo,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      redirect_uri: URI_DE_RETORNO_GOOGLE,
      grant_type: 'authorization_code',
    }),
  }).catch(() => null)
  if (!troca?.ok) return voltarAoLogin('google-token')
  const { id_token: idToken } = (await troca.json()) as { id_token?: string }
  if (!idToken) return voltarAoLogin('google-token')

  const validacao = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`).catch(
    () => null,
  )
  if (!validacao?.ok) return voltarAoLogin('google-token')
  const dados = (await validacao.json()) as { aud?: string; email?: string; email_verified?: string | boolean }
  const emailVerificado = dados.email_verified === true || dados.email_verified === 'true'
  if (dados.aud !== GOOGLE_CLIENT_ID || !dados.email || !emailVerificado) return voltarAoLogin('google-token')

  /* Sem cadastro automático: só entra quem já tem conta aprovada com esse e-mail. */
  const conta = await usuarioPorEmail(dados.email)
  if (!conta) return voltarAoLogin('google-sem-conta')
  if (conta.situacao !== 'ativo') return voltarAoLogin('google-conta-inativa')

  const dispositivo = lerCookie(request, COOKIE_DISPOSITIVO_GOOGLE) ?? ''
  response.clearCookie(COOKIE_DISPOSITIVO_GOOGLE, { path: CAMINHO_GOOGLE })
  const conhecido = DISPOSITIVO_VALIDO.test(dispositivo) && (await dispositivoConhecido(conta.id, dispositivo))
  if (!conhecido) {
    /* Dispositivo novo: o código vai por e-mail e a sessão só abre depois dele. */
    await emitirCodigo(conta.id, conta.email, 'dispositivo', conta.nome)
    await registrarLog('login.google.dispositivo-pendente', request, undefined, conta.id)
    response.cookie(COOKIE_PENDENCIA_GOOGLE, assinarPendenciaGoogle({ sub: conta.id, email: conta.email, dispositivo }), {
      httpOnly: true,
      sameSite: 'lax',
      secure: cookieSeguro(request),
      path: CAMINHO_GOOGLE,
      maxAge: 10 * 60 * 1000,
    })
    response.redirect(`${BASE_DO_GOOGLE}/login?verificar=google`)
    return
  }

  const atual = await marcarAcesso(conta)
  await registrarLog('login.google', request, undefined, conta.id)
  definirCookieDeSessao(request, response, sessao(atual).token)
  response.redirect(`${BASE_DO_GOOGLE}/entrada`)
})

/* Confirma o código de dispositivo de quem entrou pelo Google. */
authRoutes.post('/auth/google/verificar', limitar('codigo', 20, 15 * MINUTO), async (request, response) => {
  const pendencia = lerPendenciaGoogle(lerCookie(request, COOKIE_PENDENCIA_GOOGLE))
  if (!pendencia) {
    falhar(response, 401, 'pendencia-expirada', 'Este pedido de entrada expirou. Entre com o Google de novo.')
    return
  }
  if (!DISPOSITIVO_VALIDO.test(pendencia.dispositivo)) {
    falhar(response, 400, 'dados-invalidos', 'Este navegador não enviou identificação. Recarregue a página.')
    return
  }
  const conta = await usuarioPorId(pendencia.sub)
  if (!conta || conta.situacao !== 'ativo') {
    falhar(response, 403, 'usuario-bloqueado', 'Este acesso está desativado. Fale com a administração.')
    return
  }
  const { codigo } = corpo(request)
  const resultado = await conferirCodigo(conta.id, 'dispositivo', String(codigo ?? ''))
  if (resultado !== 'ok') {
    const [code, message] = MENSAGEM_DO_CODIGO[resultado]
    falhar(response, 400, code, message)
    return
  }
  await registrarDispositivo(conta.id, pendencia.dispositivo, request)
  response.clearCookie(COOKIE_PENDENCIA_GOOGLE, { path: CAMINHO_GOOGLE })
  const atual = await marcarAcesso(conta)
  await registrarLog('login.google.verificado', request, undefined, conta.id)
  entregarSessao(request, response, atual)
})
