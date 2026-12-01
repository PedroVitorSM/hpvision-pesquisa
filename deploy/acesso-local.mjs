/**
 * Cria um acesso de administrador para desenvolvimento local — sem e-mail.
 *
 * Por que existe: o fluxo real de entrada tem duas provas por e-mail (o codigo
 * de verificacao da conta e o codigo que libera um navegador novo), e os dois
 * codigos sao gravados como hash bcrypt. Sem RESEND_API_KEY, o e-mail nao sai;
 * e como o hash e de mao unica, nao ha como ler o codigo do banco. Localmente,
 * portanto, nao existe caminho pela interface: a conta precisa nascer pronta.
 *
 * O que ele faz, e nada alem disso:
 *   1. insere (ou reaproveita) um usuario `ativo` com papel `administrador`;
 *   2. registra UM dispositivo com id fixo, para o login nao pedir o segundo
 *      codigo — e o passo que substitui o e-mail.
 *
 * Rodar DENTRO do container do backend, que ja tem `pg` e `bcrypt`:
 *   docker compose exec -T backend node --input-type=module < deploy/acesso-local.mjs
 *
 * Nunca rodar contra producao: o id de dispositivo aqui e publico, esta neste
 * arquivo, e quem o conhece pula a verificacao de navegador.
 */
import { createHash } from 'node:crypto'
import bcrypt from 'bcryptjs'
import pg from 'pg'

/*
 * `.test`, e NUNCA `.local`.
 *
 * `removerContasDeDemonstracao()` em backend/src/db.ts roda a cada boot do
 * backend e apaga toda conta que casa com `%@hpvision.local` — e uma decisao
 * deliberada do produto, nao um efeito colateral. Semear nesse dominio cria
 * uma conta que funciona ate o proximo `docker compose up` e some sem aviso,
 * com o login voltando 401 sem explicacao. `.test` e reservado pela RFC 2606
 * para justamente isto e nao casa com aquele DELETE.
 */
const EMAIL = process.env.SEED_EMAIL ?? 'dev@hpvision.test'
const SENHA = process.env.SEED_SENHA ?? 'hpvision-local-2026'
const NOME = process.env.SEED_NOME ?? 'Administrador local'
const DISPOSITIVO = process.env.SEED_DISPOSITIVO ?? 'hpvision-dev-navegador-local-0001'

if (SENHA.length < 8) throw new Error('A senha precisa de ao menos 8 caracteres.')
if (DISPOSITIVO.length < 16) throw new Error('O id de dispositivo precisa de ao menos 16 caracteres.')

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })

/* `situacao` nasce 'ativo' e `email_verificado_em` preenchido: sao exatamente
   as duas coisas que o e-mail de verificacao faria. */
const { rows } = await pool.query(
  `INSERT INTO usuarios (email, nome, papel, situacao, senha_hash, email_verificado_em)
   VALUES ($1, $2, 'administrador', 'ativo', $3, now())
   ON CONFLICT (email) DO UPDATE
     SET senha_hash = EXCLUDED.senha_hash,
         situacao = 'ativo',
         papel = 'administrador',
         email_verificado_em = now()
   RETURNING id`,
  [EMAIL.toLowerCase(), NOME, await bcrypt.hash(SENHA, 10)],
)
const usuarioId = rows[0].id

/* Se o cargo de administrador ainda não tem titular, esta conta passa a ser:
   sem isso, o cadastro público continuaria oferecendo "Administrador"
   (migração 010). O índice único impede um segundo titular. */
await pool
  .query(
    `UPDATE usuarios SET titular_desde = now()
      WHERE id = $1
        AND NOT EXISTS (SELECT 1 FROM usuarios WHERE papel = 'administrador' AND titular_desde IS NOT NULL)`,
    [usuarioId],
  )
  .catch((causa) => {
    if (causa.code !== '23505') throw causa
  })

/* O backend guarda o sha256 do id, nunca o id em claro — o mesmo que
   `hashDoDispositivo` faz em backend/src/dispositivos.ts. */
await pool.query(
  `INSERT INTO dispositivos (usuario_id, dispositivo_hash, rotulo, ip)
   VALUES ($1, $2, 'Navegador de desenvolvimento', '127.0.0.1')
   ON CONFLICT (usuario_id, dispositivo_hash) DO NOTHING`,
  [usuarioId, createHash('sha256').update(DISPOSITIVO).digest('hex')],
)

await pool.end()

console.log(`
Acesso local pronto.

  e-mail:  ${EMAIL}
  senha:   ${SENHA}

Antes do primeiro login, cole isto no console do navegador em
http://localhost:3001 — e o que diz ao servidor que este navegador ja foi
verificado. Sem isso o login pede um codigo por e-mail; sem RESEND_API_KEY o
codigo sai no log: ./hpvision.sh logs backend | grep RESEND

  localStorage.setItem('hpvision.dispositivo', '${DISPOSITIVO}')

Depois recarregue a pagina e entre normalmente.
`)
