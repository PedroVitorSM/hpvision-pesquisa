import bcrypt from 'bcryptjs'
import { assinarToken, definirCookieDeSessao, limparCookieDeSessao } from '../auth.js'
import { Router, type Request } from 'express'

import { ArquivoInvalido, apagar, gravarDataUri } from '../arquivos.js'
import { conferirCodigo, emitirCodigo } from '../codigos.js'
import { pool } from '../db.js'
import { limitar } from '../limite.js'
import { registrarLog } from '../logs.js'
import {
  SENHA_MINIMA,
  emailValido,
  exigirContaAtiva,
  falhar,
  normalizarEmail,
  paraUsuario,
  senhaValida,
  textoOpcional,
  usuarioPorEmail,
  usuarioPorId,
  type LinhaUsuario,
} from '../usuarios.js'

/**
 * A conta de quem está logado — `/api/me/*`.
 *
 * Tudo aqui é do PRÓPRIO usuário: o id sai do token (e a conta, do banco, por
 * `exigirContaAtiva`). Nenhuma rota aceita "de quem" como parâmetro — é o que
 * impede uma conta de ler ou alterar a outra trocando um id na URL.
 */
export const meRoutes = Router()

meRoutes.use('/me', exigirContaAtiva)

const conta = (request: Request) => request.conta as LinhaUsuario
const corpo = (request: Request) => (request.body ?? {}) as Record<string, unknown>

/** Relê a conta depois de uma escrita — a resposta mostra o que ficou gravado. */
async function recarregada(id: string) {
  return paraUsuario((await usuarioPorId(id))!)
}

meRoutes.get('/me', (request, response) => {
  // Renova o cookie persistente de quem voltou: recarregar não encerra a sessão.
  definirCookieDeSessao(request, response, assinarToken({ sub: conta(request).id, email: conta(request).email }))
  response.setHeader('Cache-Control', 'no-store')
  response.json({ user: paraUsuario(conta(request)) })
})

meRoutes.patch('/me', async (request, response) => {
  const dados = corpo(request)
  const nome = dados.nome === undefined ? undefined : textoOpcional(dados.nome, 120)
  if (nome === null) {
    falhar(response, 400, 'dados-invalidos', 'O nome não pode ficar vazio.')
    return
  }
  const instituicao = dados.instituicao === undefined ? undefined : textoOpcional(dados.instituicao)

  await pool.query(
    `UPDATE usuarios
        SET nome = COALESCE($1, nome),
            instituicao = CASE WHEN $2::boolean THEN $3 ELSE instituicao END
      WHERE id = $4`,
    [nome ?? null, instituicao !== undefined, instituicao ?? null, conta(request).id],
  )
  await registrarLog('perfil.atualizado', request)
  response.json({ user: await recarregada(conta(request).id) })
})

/* ------------------------------------------------------------ preferências */

meRoutes.get('/me/preferencias', async (request, response) => {
  const r = await pool.query<{ dados: unknown }>('SELECT dados FROM preferencias WHERE usuario_id = $1', [
    conta(request).id,
  ])
  response.json({ preferencias: r.rows[0]?.dados ?? {} })
})

meRoutes.put('/me/preferencias', async (request, response) => {
  const { preferencias } = corpo(request)
  if (typeof preferencias !== 'object' || preferencias === null || Array.isArray(preferencias)) {
    falhar(response, 400, 'dados-invalidos', 'Preferências em formato inválido.')
    return
  }
  // Um blob pequeno e do próprio usuário; o teto evita que vire depósito.
  if (JSON.stringify(preferencias).length > 20_000) {
    falhar(response, 400, 'dados-invalidos', 'Preferências grandes demais.')
    return
  }
  const r = await pool.query<{ dados: unknown }>(
    `INSERT INTO preferencias (usuario_id, dados) VALUES ($1, $2::jsonb)
     ON CONFLICT (usuario_id) DO UPDATE SET dados = EXCLUDED.dados, atualizada_em = now()
     RETURNING dados`,
    [conta(request).id, JSON.stringify(preferencias)],
  )
  response.json({ preferencias: r.rows[0]?.dados ?? {} })
})

/* ---------------------------------------------------------------- senha */

/** Sessão aberta não é prova de identidade: trocar a senha exige a atual. */
/* Com sessão roubada, sem freio, a senha atual podia ser adivinhada à vontade. */
const MINUTO = 60_000
meRoutes.post('/me/senha', limitar('senha-atual', 10, 15 * MINUTO), async (request, response) => {
  const { senhaAtual, senhaNova } = corpo(request)
  if (typeof senhaAtual !== 'string' || !(await bcrypt.compare(senhaAtual, conta(request).senha_hash))) {
    falhar(response, 400, 'credenciais-invalidas', 'A senha atual não confere.')
    return
  }
  if (!senhaValida(senhaNova)) {
    falhar(response, 400, 'senha-fraca', `A senha nova precisa de ao menos ${SENHA_MINIMA} caracteres.`)
    return
  }
  await pool.query('UPDATE usuarios SET senha_hash = $1, senha_inicial = NULL, sessao_valida_desde = now() WHERE id = $2', [
    await bcrypt.hash(senhaNova, 10),
    conta(request).id,
  ])
  await registrarLog('senha.trocada', request)
  // as outras sessões caem (sessao_valida_desde); esta continua, com cookie novo
  definirCookieDeSessao(request, response, assinarToken({ sub: conta(request).id, email: conta(request).email }))
  response.json({ ok: true })
})

/* --------------------------------------------------------------- e-mail */

/**
 * Passo 1: o código vai para o endereço NOVO, e o endereço fica guardado em
 * `email_pendente`. O passo 2 só aceita esse endereço (decisões/007, achado 9).
 */
meRoutes.post('/me/email', limitar('senha-atual', 10, 15 * MINUTO), async (request, response) => {
  const { senha, email } = corpo(request)
  const eu = conta(request)
  if (typeof senha !== 'string' || !(await bcrypt.compare(senha, eu.senha_hash))) {
    falhar(response, 400, 'credenciais-invalidas', 'A senha não confere.')
    return
  }
  if (!emailValido(email)) {
    falhar(response, 400, 'dados-invalidos', 'Informe um e-mail válido.')
    return
  }
  const novo = normalizarEmail(email)
  if (novo === eu.email) {
    falhar(response, 400, 'dados-invalidos', 'Este já é o seu e-mail.')
    return
  }
  if (await usuarioPorEmail(novo)) {
    falhar(response, 409, 'email-em-uso', 'Este e-mail já pertence a outra conta.')
    return
  }
  await pool.query('UPDATE usuarios SET email_pendente = $1 WHERE id = $2', [novo, eu.id])
  await emitirCodigo(eu.id, novo, 'troca-email', eu.nome)
  response.json({ ok: true })
})

meRoutes.post('/me/email/confirmar', limitar('codigo-email', 20, 15 * MINUTO), async (request, response) => {
  const { email, codigo } = corpo(request)
  const eu = conta(request)
  if (!eu.email_pendente || !emailValido(email) || normalizarEmail(email) !== eu.email_pendente) {
    falhar(response, 400, 'codigo-invalido', 'Este e-mail não corresponde ao pedido de troca.')
    return
  }
  const resultado = await conferirCodigo(eu.id, 'troca-email', String(codigo ?? ''))
  if (resultado !== 'ok') {
    falhar(response, 400, `codigo-${resultado}`, 'Código incorreto, expirado ou já usado. Peça um novo.')
    return
  }
  if (await usuarioPorEmail(eu.email_pendente)) {
    falhar(response, 409, 'email-em-uso', 'Este e-mail passou a pertencer a outra conta.')
    return
  }
  await pool.query(
    'UPDATE usuarios SET email = email_pendente, email_pendente = NULL, email_verificado_em = now() WHERE id = $1',
    [eu.id],
  )
  await registrarLog('email.trocado', request, { de: eu.email, para: eu.email_pendente })
  response.json({ user: await recarregada(eu.id) })
})

/* ---------------------------------------------------------- dispositivos */

meRoutes.get('/me/dispositivos', async (request, response) => {
  const r = await pool.query<{ id: string; rotulo: string | null; ip: string | null; criado_em: Date; ultimo_uso_em: Date }>(
    `SELECT id, rotulo, ip, criado_em, ultimo_uso_em FROM dispositivos
      WHERE usuario_id = $1 ORDER BY ultimo_uso_em DESC`,
    [conta(request).id],
  )
  response.json({
    dispositivos: r.rows.map((d) => ({
      id: d.id,
      rotulo: d.rotulo ?? 'Navegador',
      ip: d.ip,
      criadoEm: d.criado_em.toISOString(),
      ultimoUsoEm: d.ultimo_uso_em.toISOString(),
    })),
  })
})

/** Revogar: a próxima entrada daquele navegador volta a pedir código. */
meRoutes.delete('/me/dispositivos/:id', async (request, response) => {
  const r = await pool.query('DELETE FROM dispositivos WHERE id::text = $1 AND usuario_id = $2', [
    request.params.id,
    conta(request).id,
  ])
  if (!r.rowCount) {
    falhar(response, 404, 'nao-encontrado', 'Navegador não encontrado.')
    return
  }
  await registrarLog('dispositivo.revogado', request, { id: request.params.id })
  response.json({ ok: true })
})

/* ---------------------------------------------------------------- resumo */

/** Os números do próprio uso — todos contados no banco, nenhum estimado. */
meRoutes.get('/me/resumo', async (request, response) => {
  const eu = conta(request)
  const r = await pool.query<{ conversas: number; perguntas: number; dispositivos: number; alertas: number }>(
    `SELECT
       (SELECT COUNT(*)::int FROM conversas WHERE usuario_id = $1) AS conversas,
       (SELECT COUNT(*)::int FROM mensagens m JOIN conversas c ON c.id = m.conversa_id
         WHERE c.usuario_id = $1 AND m.papel = 'user') AS perguntas,
       (SELECT COUNT(*)::int FROM dispositivos WHERE usuario_id = $1) AS dispositivos,
       (SELECT COUNT(*)::int FROM alertas WHERE reconhecido_por = $1 OR resolvido_por = $1) AS alertas`,
    [eu.id],
  )
  const l = r.rows[0]!
  response.json({
    conversas: l.conversas,
    perguntas: l.perguntas,
    dispositivos: l.dispositivos,
    alertasTratados: l.alertas,
    membroDesde: eu.criado_em.toISOString(),
    ultimoAcesso: eu.last_access_em?.toISOString() ?? null,
  })
})

/* ---------------------------------------------------------- logo e foto */

/** A logo institucional vai para a tabela `arquivos` (`arquivos.ts`); `null` remove. */
meRoutes.put('/me/logo', async (request, response) => {
  const { logo } = corpo(request)
  const eu = conta(request)
  let nome: string | null = null
  if (logo !== null) {
    if (typeof logo !== 'string') {
      falhar(response, 400, 'dados-invalidos', 'Envie a imagem como data URI.')
      return
    }
    try {
      nome = await gravarDataUri(logo)
    } catch (erro) {
      if (erro instanceof ArquivoInvalido) {
        falhar(response, 400, 'dados-invalidos', erro.message)
        return
      }
      throw erro
    }
  }
  await pool.query('UPDATE usuarios SET logo_arquivo = $1 WHERE id = $2', [nome, eu.id])
  await apagar(eu.logo_arquivo)
  response.json({ user: await recarregada(eu.id) })
})

/** Teto do avatar: ~300 KB de data URI (um JPEG de 256px cabe em ~30 KB). */
const AVATAR_MAXIMO = 300_000

meRoutes.put('/me/avatar', async (request, response) => {
  const { avatar } = corpo(request)
  const eu = conta(request)
  if (avatar !== null) {
    const valido =
      typeof avatar === 'string' &&
      avatar.length <= AVATAR_MAXIMO &&
      // Sem SVG: imagem com script não entra numa coluna que vai para toda tela.
      /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(avatar)
    if (!valido) {
      falhar(response, 400, 'dados-invalidos', 'Envie uma foto PNG, JPEG ou WebP de até 300 KB.')
      return
    }
  }
  await pool.query('UPDATE usuarios SET avatar = $1 WHERE id = $2', [avatar, eu.id])
  response.json({ user: await recarregada(eu.id) })
})

/* ------------------------------------------------------- excluir a conta */

/**
 * Exclusão da própria conta (exigência da LGPD, art. 18 VI).
 *
 * Pede a senha. Apaga o usuário e, por cascata, conversas, preferências, dispositivos, códigos e alertas lidos;
 * o que ele registrou (contatos, ações, metas) fica sem autor (`ON DELETE SET NULL`) porque é dado do município, não da pessoa.
 * O último administrador ativo não pode se excluir: o sistema ficaria sem quem o gerencie.
 */
meRoutes.delete('/me', limitar('excluir-conta', 5, 15 * MINUTO), async (request, response) => {
  const eu = conta(request)
  const { senha } = corpo(request)
  if (typeof senha !== 'string' || !senha || !(await bcrypt.compare(senha, eu.senha_hash))) {
    falhar(response, 400, 'credenciais-invalidas', 'A senha não confere.')
    return
  }
  if (eu.papel === 'administrador') {
    const outros = await pool.query<{ n: string }>(
      "SELECT count(*)::text AS n FROM usuarios WHERE papel = 'administrador' AND situacao = 'ativo' AND id <> $1",
      [eu.id],
    )
    if (Number(outros.rows[0]?.n ?? 0) === 0) {
      falhar(response, 409, 'ultimo-administrador', 'Você é o único administrador. Passe o cargo para outra pessoa antes de excluir a conta.')
      return
    }
  }
  await registrarLog('conta.excluida', request, { papel: eu.papel }, eu.id)
  await pool.query('DELETE FROM usuarios WHERE id = $1', [eu.id])
  limparCookieDeSessao(request, response)
  response.json({ ok: true })
})
