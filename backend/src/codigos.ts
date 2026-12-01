import { randomInt } from 'node:crypto'

import bcrypt from 'bcryptjs'

import { EM_PRODUCAO } from './config.js'
import { pool } from './db.js'
import { corpoDoCodigo, emailConfigurado, enviarEmail, type PropositoDeEmail } from './email.js'

/**
 * Códigos de uso único enviados por e-mail.
 *
 * Seis dígitos são fracos por natureza — o que os torna seguros é o cerco:
 * validade curta, teto de tentativas, uso único e um intervalo mínimo entre
 * envios. Nenhum desses quatro é opcional; tirar um transforma o código numa
 * senha de seis dígitos sem limite de tentativa.
 */

export type Proposito = PropositoDeEmail

/** Quanto tempo o código vale. */
const VALIDADE_MS = 15 * 60 * 1000
/** Quantos palpites antes de o código morrer. */
const MAX_TENTATIVAS = 5
/** Intervalo mínimo entre dois envios para o mesmo propósito. */
const INTERVALO_ENVIO_MS = 60 * 1000

/*
 * A cerca em volta do código — a parte que não cabe na linha do banco.
 *
 * O teto de 5 por código (`MAX_TENTATIVAS`) só segura aquele código; quem
 * pede outro recomeça com o contador no zero. Estas três regras fecham essa
 * volta: o atraso cresce a cada erro, a CONTA é barrada ao décimo erro na
 * janela, e o barramento escala se voltar a acontecer.
 *
 * Assim como em `limite.ts`, é estado em memória: contador de tentativa é
 * dado quente e descartável, reiniciar o processo zera é aceitável, e a
 * alternativa (uma escrita no Postgres por palpites) colocaria o banco no
 * caminho de justamente quem ataca.
 */
/** Erros de código antes de a conta inteira ser barrada de tentar. */
const MAX_FALHAS_CONTA = 10
/** Janela em que os erros contam — passou dela, a contagem recomeça. */
const JANELA_FALHAS_MS = 15 * 60 * 1000
/** Duração do primeiro barramento; dobra a cada novo na mesma janela, teto de 1 h. */
const BLOQUEIO_INICIAL_MS = 5 * 60 * 1000
const BLOQUEIO_MAXIMO_MS = 60 * 60 * 1000
/** Atraso da primeira falha e o teto do escalonamento — dobra a cada erro. */
const ATRASO_INICIAL_MS = 400
const ATRASO_MAXIMO_MS = 8000

export type ResultadoConferencia = 'ok' | 'invalido' | 'expirado' | 'excedido' | 'bloqueado'

interface ContaEmTentativa {
  /** Quando a janela de falhas começou. */
  desde: number
  /** Erros desde então. */
  falhas: number
  /** `0` = livre; além disso, hora em que a conta volta a ser aceita. */
  bloqueadaAte: number
  /** Quantos barramentos já houve na janela — dobra o próximo. */
  bloqueios: number
}

const contas = new Map<string, ContaEmTentativa>()
const ultimosCodigosSemSmtp = new Map<string, { codigo: string; expiraEm: number }>()

export function ultimoCodigoSemSmtp(usuarioId: string, proposito: Proposito): string | undefined {
  /* Em produção o código NUNCA volta na resposta: quem pede a recuperação de
     uma conta alheia receberia o código e trocaria a senha. Sem e-mail
     configurado, o código fica só no log do servidor. */
  if (EM_PRODUCAO) return undefined
  const item = ultimosCodigosSemSmtp.get(`${usuarioId}:${proposito}`)
  if (!item) return undefined
  if (item.expiraEm < Date.now()) {
    ultimosCodigosSemSmtp.delete(`${usuarioId}:${proposito}`)
    return undefined
  }
  return item.codigo
}

const dormir = (ms: number) => new Promise<void>((concluir) => setTimeout(concluir, ms))

/* Mesma faxina preguiçosa de `limite.ts`: roda no caminho da requisição,
   sem timer acordando o processo, e some com o que já venceu. */
let ultimaFaxina = Date.now()
const INTERVALO_FAXINA_MS = 10 * 60 * 1000

function faxinar(agora: number): void {
  if (agora - ultimaFaxina < INTERVALO_FAXINA_MS) return
  ultimaFaxina = agora
  for (const [chave, estado] of contas) {
    if (estado.bloqueadaAte < agora && agora - estado.desde > JANELA_FALHAS_MS) {
      contas.delete(chave)
    }
  }
}

/** Lê (e renova, se venceu) o estado de tentativas da conta. */
function estadoDaConta(usuarioId: string, proposito: Proposito, agora: number): ContaEmTentativa {
  faxinar(agora)
  const chave = `${usuarioId}:${proposito}`
  const existente = contas.get(chave)
  if (!existente) {
    const novo: ContaEmTentativa = { desde: agora, falhas: 0, bloqueadaAte: 0, bloqueios: 0 }
    contas.set(chave, novo)
    return novo
  }
  if (agora - existente.desde > JANELA_FALHAS_MS) {
    existente.desde = agora
    existente.falhas = 0
    existente.bloqueios = 0
    existente.bloqueadaAte = 0
  }
  return existente
}

/**
 * Anota um erro de código e cobra o preço em TEMPO.
 *
 * Primeiro o atraso escalonado: cada erro custa o dobro do anterior até o
 * teto, então um script de força bruta paga segundos por palpites e uma
 * pessoa que erra uma vírgula não sente nada na primeira. Ao décimo erro na
 * janela, a conta é barrada e passa a ser recusada na entrada — sem esperar o
 * atraso, que seria irrelevante a partir daí.
 */
async function falha(
  usuarioId: string,
  proposito: Proposito,
  estado: ContaEmTentativa,
  agora: number,
): Promise<void> {
  estado.falhas += 1
  if (estado.falhas >= MAX_FALHAS_CONTA) {
    const duracao = Math.min(BLOQUEIO_INICIAL_MS * 2 ** estado.bloqueios, BLOQUEIO_MAXIMO_MS)
    estado.bloqueios += 1
    estado.falhas = 0
    estado.bloqueadaAte = agora + duracao
    /* Rastro no log do SERVIDOR, não no banco: escrever uma linha por erro
       daria a quem insiste o poder de encher a tabela de auditoria. */
    console.warn(
      `[HPVISION] conta ${usuarioId} barrada de códigos (${proposito}) por ${Math.round(duracao / 1000)}s — ${MAX_FALHAS_CONTA} erros na janela.`,
    )
    return
  }
  await dormir(Math.min(ATRASO_INICIAL_MS * 2 ** (estado.falhas - 1), ATRASO_MAXIMO_MS))
}

interface LinhaCodigo {
  id: string
  codigo_hash: string
  expira_em: Date
  usado_em: Date | null
  tentativas: number
}

/** Seis dígitos, com os zeros à esquerda preservados. */
function sortearCodigo(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0')
}

/**
 * Emite um código e o envia por e-mail.
 *
 * Devolve `false` quando o pedido foi rápido demais depois do anterior — quem
 * chama responde a mesma coisa nos dois casos, para a resposta não virar um
 * cronômetro que confirma a existência da conta.
 */
export async function emitirCodigo(
  usuarioId: string,
  email: string,
  proposito: Proposito,
  /* O nome de quem recebe — o e-mail cumprimenta a pessoa em vez de despejar
     seis dígitos sem contexto, que é como um phishing se parece. */
  nome = '',
): Promise<boolean> {
  const recente = await pool.query(
    `SELECT 1 FROM codigos
     WHERE usuario_id = $1 AND proposito = $2 AND criado_em > now() - ($3 || ' milliseconds')::interval
     LIMIT 1`,
    [usuarioId, proposito, INTERVALO_ENVIO_MS],
  )
  if (recente.rowCount) return false

  const codigo = sortearCodigo()

  /* Os códigos anteriores morrem: dois códigos válidos ao mesmo tempo dobram a
     superfície de adivinhação sem servir a ninguém. */
  await pool.query(
    `UPDATE codigos SET usado_em = now()
     WHERE usuario_id = $1 AND proposito = $2 AND usado_em IS NULL`,
    [usuarioId, proposito],
  )
  const emitido = await pool.query<{ id: string }>(
    `INSERT INTO codigos (usuario_id, proposito, codigo_hash, expira_em)
     VALUES ($1, $2, $3, now() + ($4 || ' milliseconds')::interval)
     RETURNING id`,
    [usuarioId, proposito, await bcrypt.hash(codigo, 10), VALIDADE_MS],
  )

  const { assunto, html, texto } = corpoDoCodigo(codigo, proposito, { nome, email })
  let entreguePorEmail = false
  if (emailConfigurado()) {
    try {
      /* Um código, um e-mail: o id do código é a chave de idempotência. */
      await enviarEmail({ para: email, assunto, html, texto, idempotencia: `codigo-${emitido.rows[0]?.id}` })
      entreguePorEmail = true
      ultimosCodigosSemSmtp.delete(`${usuarioId}:${proposito}`)
    } catch (erro) {
      console.warn(
        `[HPVISION] E-mail de ${proposito} para ${email} não saiu:`,
        erro instanceof Error ? erro.message : erro,
      )
    }
  }
  if (!entreguePorEmail) {
    ultimosCodigosSemSmtp.set(`${usuarioId}:${proposito}`, {
      codigo,
      expiraEm: Date.now() + VALIDADE_MS,
    })
    /* Em produção o código não vai para o log: quem lê o log leria a conta alheia. */
    console.warn(
      EM_PRODUCAO
        ? `[HPVISION] E-mail de ${proposito} não entregue para ${email} (sem envio ou falha de envio)`
        : `[HPVISION] E-mail não entregue via SMTP — código de ${proposito} para ${email}: ${codigo}`,
    )
  }
  return true
}

/**
 * Confere um código e o consome.
 *
 * O incremento de tentativas acontece ANTES da comparação: uma comparação que
 * falha e não deixa marca é uma tentativa grátis, e força bruta é feita de
 * tentativas grátis.
 *
 * A volta em volta do teto por código é fechada aqui dentro: cada erro chama
 * `falha()`, que atrasa a resposta em escala e barra a conta ao décimo erro na
 * janela (o resultado `bloqueado`). Conta barrada é recusada ANTES de gastar
 * bcrypt — quem está tentando não recebe nem a informação de que o código
 * existe.
 */
export async function conferirCodigo(
  usuarioId: string,
  proposito: Proposito,
  codigo: string,
): Promise<ResultadoConferencia> {
  const agora = Date.now()
  const estado = estadoDaConta(usuarioId, proposito, agora)
  if (estado.bloqueadaAte > agora) return 'bloqueado'

  const resultado = await pool.query<LinhaCodigo>(
    `SELECT id, codigo_hash, expira_em, usado_em, tentativas
     FROM codigos
     WHERE usuario_id = $1 AND proposito = $2 AND usado_em IS NULL
     ORDER BY criado_em DESC
     LIMIT 1`,
    [usuarioId, proposito],
  )
  const linha = resultado.rows[0]
  if (!linha) {
    /* Chutar código sem nenhum emitido é tentativa como as outras: conta. */
    await falha(usuarioId, proposito, estado, agora)
    return 'invalido'
  }
  /* Expirado não é palpite — não revela nada e não adianta adivinhar. */
  if (linha.expira_em.getTime() < agora) return 'expirado'
  if (linha.tentativas >= MAX_TENTATIVAS) {
    await falha(usuarioId, proposito, estado, agora)
    return 'excedido'
  }

  await pool.query('UPDATE codigos SET tentativas = tentativas + 1 WHERE id = $1', [linha.id])

  if (!(await bcrypt.compare(codigo.trim(), linha.codigo_hash))) {
    await falha(usuarioId, proposito, estado, agora)
    return 'invalido'
  }

  /* Acertou: quem sabe o código é dono da conta — a janela fecha aqui. */
  estado.desde = agora
  estado.falhas = 0
  estado.bloqueios = 0
  estado.bloqueadaAte = 0

  await pool.query('UPDATE codigos SET usado_em = now() WHERE id = $1', [linha.id])
  return 'ok'
}
