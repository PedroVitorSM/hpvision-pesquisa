import bcrypt from 'bcryptjs'
import { Router, type Request } from 'express'

import {
  API_DADOS_URL,
  PROVEDORES_DA_NIRA,
  EMAIL_REMETENTE,
  TRANSCRICAO_URL,
  transcricaoConfigurada,
} from '../config.js'
import { LIMITE_POR_PAPEL, PAPEIS_DE_LOGIN_UNICO, pool } from '../db.js'
import { verificarProvedor } from '../modelos.js'
import { corpoDoTeste, emailConfigurado, enviarEmail, remetenteDeTeste } from '../email.js'
import { registrarLog } from '../logs.js'
import {
  SENHA_MINIMA,
  ehPapel,
  ehSituacao,
  emailValido,
  exigirAdministrador,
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
 * Administração — `/api/admin/*`.
 *
 * É montado em `/api` SEM autenticação no `index.ts`, então a guarda mora aqui,
 * no prefixo: token válido E conta administradora ativa conferida no BANCO.
 * Um papel no token não vale nada — ele foi assinado quando a pessoa era admin,
 * e pode não ser mais.
 */
export const adminRoutes = Router()

adminRoutes.use('/admin', exigirAdministrador)

const eu = (request: Request) => request.conta as LinhaUsuario
const corpo = (request: Request) => (request.body ?? {}) as Record<string, unknown>

/** Quantos administradores ativos restam, fora o `excetoId`. */
async function outrosAdministradoresAtivos(excetoId: string): Promise<number> {
  const r = await pool.query<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM usuarios
      WHERE papel = 'administrador' AND situacao = 'ativo' AND id <> $1`,
    [excetoId],
  )
  return r.rows[0]?.n ?? 0
}

const ehLoginUnico = (papel: unknown): boolean => (PAPEIS_DE_LOGIN_UNICO as readonly unknown[]).includes(papel)

/**
 * Quem já ocupa um cargo de login único (conta ativa, titular ou não), fora `excetoId`.
 * Só a administração muda esse dono, e só com `substituir: true` — o dono atual vira
 * visualizador na mesma transação, então o cargo nunca fica duplicado nem vazio.
 */
async function donoDoCargo(papel: string, excetoId: string | null) {
  const r = await pool.query<{ id: string; nome: string; email: string }>(
    `SELECT id, nome, email FROM usuarios
      WHERE papel = $1 AND situacao = 'ativo' AND ($2::uuid IS NULL OR id <> $2)
      ORDER BY titular_desde NULLS LAST, criado_em LIMIT 1`,
    [papel, excetoId],
  )
  return r.rows[0] ?? null
}

const ROTULO_DO_CARGO: Record<string, string> = { administrador: 'administrador', pesquisador: 'pesquisador', analista: 'analista' }

/* ---------------------------------------------------------------- usuários */

adminRoutes.get('/admin/usuarios', async (_request, response) => {
  const r = await pool.query<LinhaUsuario>(
    `SELECT id, email, nome, instituicao, papel, situacao, senha_hash, criado_em, last_access_em,
            email_verificado_em, avatar, logo_arquivo, email_pendente
       FROM usuarios ORDER BY criado_em`,
  )
  response.json({ usuarios: r.rows.map(paraUsuario) })
})

/** Conta criada pela administração nasce ativa e verificada: quem cria responde por ela. */
adminRoutes.post('/admin/usuarios', async (request, response) => {
  const dados = corpo(request)
  const nome = textoOpcional(dados.nome, 120)
  if (!nome || !emailValido(dados.email) || !ehPapel(dados.papel)) {
    falhar(response, 400, 'dados-invalidos', 'Informe nome, e-mail e papel.')
    return
  }
  if (!senhaValida(dados.senha)) {
    falhar(response, 400, 'senha-fraca', `A senha precisa de ao menos ${SENHA_MINIMA} caracteres.`)
    return
  }
  if (await usuarioPorEmail(dados.email)) {
    falhar(response, 409, 'email-em-uso', 'Já existe uma conta com este e-mail.')
    return
  }
  const substituir = dados.substituir === true
  let substituido: { id: string; nome: string } | null = null
  if (ehLoginUnico(dados.papel)) {
    const dono = await donoDoCargo(dados.papel as string, null)
    if (dono && !substituir) {
      falhar(
        response,
        409,
        'cargo-ocupado',
        `O cargo de ${ROTULO_DO_CARGO[dados.papel as string]} já é de ${dono.nome}. Só existe um login por cargo: confirme a troca para que ${dono.nome} passe a visualizador.`,
      )
      return
    }
    substituido = dono
  }
  const cliente = await pool.connect()
  let novoId = ''
  try {
    await cliente.query('BEGIN')
    await cliente.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`titular:${dados.papel}`])
    if (substituido) {
      await cliente.query(`UPDATE usuarios SET papel = 'visualizador', titular_desde = NULL WHERE id = $1`, [substituido.id])
    }
    const r = await cliente.query<{ id: string }>(
      `INSERT INTO usuarios (email, nome, instituicao, papel, situacao, senha_hash, email_verificado_em)
       VALUES ($1, $2, $3, $4, 'ativo', $5, now()) RETURNING id`,
      [normalizarEmail(dados.email), nome, textoOpcional(dados.instituicao), dados.papel, await bcrypt.hash(dados.senha, 10)],
    )
    novoId = r.rows[0]!.id
    /* Titular do cargo, se a vaga (1 por cargo) estiver livre. */
    await cliente.query(
      `UPDATE usuarios SET titular_desde = now()
        WHERE id = $1
          AND NOT EXISTS (SELECT 1 FROM usuarios t WHERE t.papel = $2 AND t.titular_desde IS NOT NULL AND t.id <> $1)`,
      [novoId, dados.papel],
    )
    await cliente.query('COMMIT')
  } catch (causa) {
    await cliente.query('ROLLBACK').catch(() => undefined)
    throw causa
  } finally {
    cliente.release()
  }
  if (substituido) await registrarLog('admin.cargo.substituido', request, { cargo: dados.papel, anterior: substituido.id, novo: novoId })
  const criado = (await usuarioPorId(novoId))!
  await registrarLog('admin.usuario.criado', request, { usuario: criado.id, papel: criado.papel })
  response.status(201).json({ usuario: paraUsuario(criado) })
})

adminRoutes.patch('/admin/usuarios/:id', async (request, response) => {
  const alvo = await usuarioPorId(request.params.id)
  if (!alvo) {
    falhar(response, 404, 'nao-encontrado', 'Usuário não encontrado.')
    return
  }
  const dados = corpo(request)
  const nome = dados.nome === undefined ? null : textoOpcional(dados.nome, 120)
  const papel = dados.papel === undefined ? null : dados.papel
  const situacao = dados.situacao === undefined ? null : dados.situacao
  if ((papel !== null && !ehPapel(papel)) || (situacao !== null && !ehSituacao(situacao))) {
    falhar(response, 400, 'dados-invalidos', 'Papel ou situação inválidos.')
    return
  }

  // A plataforma nunca fica sem administrador ativo — nem por engano de clique.
  const deixaDeSerAdmin =
    alvo.papel === 'administrador' &&
    alvo.situacao === 'ativo' &&
    ((papel !== null && papel !== 'administrador') || (situacao !== null && situacao !== 'ativo'))
  if (deixaDeSerAdmin && (await outrosAdministradoresAtivos(alvo.id)) === 0) {
    falhar(response, 409, 'conflito', 'Este é o último administrador ativo; promova outra pessoa antes.')
    return
  }

  /* Cargo de login único (administrador, pesquisador, analista): se já tem dono, a troca
     só acontece com `substituir: true`, e o dono atual vira visualizador junto. */
  let substituido: { id: string; nome: string } | null = null
  const papelFinal = (papel ?? alvo.papel) as string
  const ficaAtivo = (situacao ?? alvo.situacao) === 'ativo'
  const passaAOcuparOCargo = papel !== alvo.papel || alvo.situacao !== 'ativo'
  if (ehLoginUnico(papelFinal) && ficaAtivo && passaAOcuparOCargo) {
    const dono = await donoDoCargo(papelFinal, alvo.id)
    if (dono && dados.substituir !== true) {
      falhar(
        response,
        409,
        'cargo-ocupado',
        `O cargo de ${ROTULO_DO_CARGO[papelFinal]} já é de ${dono.nome}. Só existe um login por cargo: confirme a troca para que ${dono.nome} passe a visualizador.`,
      )
      return
    }
    substituido = dono
  }

  /* Trocar o cargo leva a titularidade junto (migrações 010 e 020): a conta assume o
     cargo novo se ele não tem titular; senão perde a do antigo. */
  const cliente = await pool.connect()
  try {
    await cliente.query('BEGIN')
    if (papel !== null) await cliente.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`titular:${papel}`])
    if (substituido) {
      await cliente.query(`UPDATE usuarios SET papel = 'visualizador', titular_desde = NULL WHERE id = $1`, [substituido.id])
    }
    await cliente.query(
      `UPDATE usuarios
          SET nome = COALESCE($1, nome),
              papel = COALESCE($2, papel),
              situacao = COALESCE($3, situacao),
              titular_desde = CASE
                /* Conta desativada deixa de ocupar a vaga do cargo. */
                WHEN $3::text IS NOT NULL AND $3 <> 'ativo' THEN NULL
                WHEN $2::text IS NULL OR $2 = papel THEN titular_desde
                WHEN (
                  SELECT count(*) FROM usuarios t WHERE t.papel = $2 AND t.titular_desde IS NOT NULL AND t.id <> $4
                ) < $5::int THEN now()
                ELSE NULL
              END
        WHERE id = $4`,
      [nome, papel, situacao, alvo.id, papel ? (LIMITE_POR_PAPEL[papel as keyof typeof LIMITE_POR_PAPEL] ?? 0) : 0],
    )
    await cliente.query('COMMIT')
  } catch (causa) {
    await cliente.query('ROLLBACK').catch(() => undefined)
    throw causa
  } finally {
    cliente.release()
  }
  if (substituido) await registrarLog('admin.cargo.substituido', request, { cargo: papel, anterior: substituido.id, novo: alvo.id })
  await registrarLog('admin.usuario.atualizado', request, { usuario: alvo.id, papel, situacao })
  response.json({ usuario: paraUsuario((await usuarioPorId(alvo.id))!) })
})

/**
 * Apagar é para cadastro feito por engano — a cascata leva conversas, alertas
 * lidos, dispositivos e códigos. Para quem saiu da equipe, o certo é `inativo`.
 */
adminRoutes.delete('/admin/usuarios/:id', async (request, response) => {
  const alvo = await usuarioPorId(request.params.id)
  if (!alvo) {
    falhar(response, 404, 'nao-encontrado', 'Usuário não encontrado.')
    return
  }
  if (alvo.id === eu(request).id) {
    falhar(response, 409, 'conflito', 'Você não pode apagar a própria conta.')
    return
  }
  if (alvo.papel === 'administrador' && alvo.situacao === 'ativo' && (await outrosAdministradoresAtivos(alvo.id)) === 0) {
    falhar(response, 409, 'conflito', 'Este é o último administrador ativo.')
    return
  }
  await pool.query('DELETE FROM usuarios WHERE id = $1', [alvo.id])
  await registrarLog('admin.usuario.apagado', request, { usuario: alvo.id, email: alvo.email })
  response.json({ ok: true })
})

/** Mesma senha mínima de todos os outros caminhos (achado 17). */
adminRoutes.post('/admin/usuarios/:id/senha', async (request, response) => {
  const alvo = await usuarioPorId(request.params.id)
  if (!alvo) {
    falhar(response, 404, 'nao-encontrado', 'Usuário não encontrado.')
    return
  }
  const { senha } = corpo(request)
  if (!senhaValida(senha)) {
    falhar(response, 400, 'senha-fraca', `A senha precisa de ao menos ${SENHA_MINIMA} caracteres.`)
    return
  }
  await pool.query('UPDATE usuarios SET senha_hash = $1, sessao_valida_desde = now() WHERE id = $2', [await bcrypt.hash(senha, 10), alvo.id])
  await registrarLog('admin.usuario.senha', request, { usuario: alvo.id })
  response.json({ ok: true })
})

/* --------------------------------------------------------------- auditoria */

adminRoutes.get('/admin/logs', async (request, response) => {
  const limite = Math.min(Math.max(Number(request.query.limite) || 200, 1), 1000)
  const evento = typeof request.query.evento === 'string' && request.query.evento ? request.query.evento : null
  const r = await pool.query<{ id: string; evento: string; email: string | null; detalhe: unknown; ip: string | null; criado_em: Date }>(
    `SELECT l.id, l.evento, u.email, l.detalhe, l.ip, l.criado_em
       FROM logs l LEFT JOIN usuarios u ON u.id = l.usuario_id
      WHERE ($1::text IS NULL OR l.evento LIKE '%' || $1 || '%')
      ORDER BY l.criado_em DESC
      LIMIT $2`,
    [evento, limite],
  )
  response.json({
    logs: r.rows.map((l) => ({
      id: l.id,
      event: l.evento,
      email: l.email,
      detail: l.detalhe,
      ip: l.ip,
      createdAt: l.criado_em.toISOString(),
    })),
  })
})

/* ------------------------------------------------------------------ sistema */

type Componente = {
  id: string
  name: string
  status: 'operacional' | 'atencao' | 'indisponivel'
  detail: string
  latencyMs: number | null
  checkedAt: string
}

/** Mede uma checagem; qualquer exceção vira "indisponível" com o motivo. */
async function checar(
  id: string,
  name: string,
  teste: () => Promise<{ status?: Componente['status']; detail: string }>,
): Promise<Componente> {
  const inicio = Date.now()
  try {
    const r = await teste()
    return { id, name, status: r.status ?? 'operacional', detail: r.detail, latencyMs: Date.now() - inicio, checkedAt: new Date().toISOString() }
  } catch (erro) {
    return {
      id,
      name,
      status: 'indisponivel',
      detail: erro instanceof Error ? erro.message : 'sem resposta',
      latencyMs: null,
      checkedAt: new Date().toISOString(),
    }
  }
}

adminRoutes.get('/admin/sistema', async (_request, response) => {
  const componentes = await Promise.all([
    checar('postgres', 'Banco de contas (Postgres)', async () => {
      await pool.query('SELECT 1')
      return { detail: 'Respondendo.' }
    }),
    checar('api-dados', 'API de dados científicos', async () => {
      if (!API_DADOS_URL) return { status: 'atencao', detail: 'API_DADOS_URL não configurada.' }
      const r = await fetch(`${API_DADOS_URL.replace(/\/$/, '')}/health`, { signal: AbortSignal.timeout(5000) })
      const corpo = (await r.json()) as { banco?: string }
      return corpo.banco === 'ok'
        ? { detail: 'Snapshot SQLite aberto.' }
        : { status: 'atencao', detail: 'A API responde, mas o snapshot não abriu.' }
    }),
    checar('nira-motor', 'Nira (motores de IA)', async () => {
      if (!PROVEDORES_DA_NIRA.length)
        return {
          status: 'atencao',
          detail: 'Sem NVIDIA_API_KEY: a Nira não responde.',
        }
      const resultados = await Promise.all(
        PROVEDORES_DA_NIRA.map((p) =>
          verificarProvedor(p).then(
            () => `${p.nome} (${p.modelo}): ok`,
            (e: Error) => `${p.nome}: ${e.message}`,
          ),
        ),
      )
      const falhou = resultados.some((r) => !r.endsWith(': ok'))
      return { status: falhou ? 'atencao' : undefined, detail: resultados.join(' · ') }
    }),
    /* Chamada de verdade, e não só "há configuração": a chave pode existir com o
       serviço fora do ar — e a tela afirmava "operacional" sobre um container parado. */
    checar('transcricao', 'Transcrição de voz', async () => {
      if (!transcricaoConfigurada()) return { status: 'atencao', detail: 'Sem chave: o ditado por voz fica desligado.' }
      try {
        await fetch(new URL(TRANSCRICAO_URL).origin, { signal: AbortSignal.timeout(3000) })
        return { detail: `Respondendo em ${new URL(TRANSCRICAO_URL).host}.` }
      } catch {
        return { status: 'atencao', detail: 'Não está rodando: o ditado é do Assistente, adiado nesta instalação (decisões/008).' }
      }
    }),
    checar('email', 'Envio de e-mail (Resend)', async () => {
      if (!emailConfigurado())
        return { status: 'atencao', detail: 'Sem RESEND_API_KEY: os códigos vão só para o log do servidor.' }
      if (remetenteDeTeste())
        return {
          status: 'atencao',
          detail: `Remetente de teste (${EMAIL_REMETENTE}): só entrega para o dono da conta Resend. Verifique um domínio.`,
        }
      return { detail: `Resend configurada. Remetente: ${EMAIL_REMETENTE}. Use "Enviar teste" para confirmar a entrega.` }
    }),
  ])
  /* Retrato da base: contagens reais do snapshot; sem a API, a tela mostra que não há. */
  let base: unknown = null
  if (API_DADOS_URL) {
    try {
      const r = await fetch(`${API_DADOS_URL.replace(/\/$/, '')}/base-resumo`, { signal: AbortSignal.timeout(5000) })
      if (r.ok) base = await r.json()
    } catch {
      /* base fica nula */
    }
  }
  response.json({ componentes, base })
})

/**
 * E-mail de teste — SÓ para o próprio administrador.
 *
 * Aceitar um destinatário qualquer transformaria esta rota num envio aberto em
 * nome do domínio da plataforma.
 */
adminRoutes.post('/admin/sistema/email-teste', async (request, response) => {
  if (!emailConfigurado()) {
    falhar(response, 409, 'sem-email', 'Configure a RESEND_API_KEY antes de testar.')
    return
  }
  const conta = eu(request)
  const { assunto, html, texto } = corpoDoTeste({ nome: conta.nome, email: conta.email })
  try {
    await enviarEmail({ para: conta.email, assunto, html, texto })
  } catch (causa) {
    falhar(response, 502, 'envio-falhou', `O e-mail não saiu: ${causa instanceof Error ? causa.message : 'erro'}.`)
    return
  }
  response.json({ enviadoPara: conta.email })
})

/* ------------------------------------------------------------ configurações */

adminRoutes.get('/admin/configuracoes', async (_request, response) => {
  const r = await pool.query<{ chave: string; valor: unknown; descricao: string | null; atualizada_em: Date }>(
    'SELECT chave, valor, descricao, atualizada_em FROM configuracoes ORDER BY chave',
  )
  response.json({
    configuracoes: r.rows.map((c) => ({
      chave: c.chave,
      valor: c.valor,
      descricao: c.descricao,
      atualizadaEm: c.atualizada_em.toISOString(),
    })),
  })
})

/** Só atualiza chaves que JÁ existem — a tela não cria configuração nova por engano. */
adminRoutes.put('/admin/configuracoes', async (request, response) => {
  const { configuracoes } = corpo(request)
  if (typeof configuracoes !== 'object' || configuracoes === null || Array.isArray(configuracoes)) {
    falhar(response, 400, 'dados-invalidos', 'Envie um objeto { chave: valor }.')
    return
  }
  for (const [chave, valor] of Object.entries(configuracoes)) {
    await pool.query('UPDATE configuracoes SET valor = $1::jsonb, atualizada_em = now() WHERE chave = $2', [
      JSON.stringify(valor),
      chave,
    ])
  }
  await registrarLog('admin.configuracoes', request, { chaves: Object.keys(configuracoes) })
  response.json({ ok: true })
})
