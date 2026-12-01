import assert from 'node:assert/strict'
import { test } from 'node:test'

import { escolherUrlDoBanco } from '../src/config.js'

/*
 * Na Vercel, o Neon criado pelo painel dela preenche DATABASE_URL com o
 * endereço COM pooling (PgBouncer, modo transação) e DATABASE_URL_UNPOOLED com
 * a conexão direta. As migrações seguram `pg_advisory_lock` numa conexão só;
 * pelo pooler, o lock e o unlock podem cair em conexões diferentes do servidor,
 * e o lock fica preso. Por isso a conexão direta vem primeiro (decisão 016).
 */

const PADRAO = 'postgres://hpvision:hpvision@localhost:5432/hpvision'

test('usa a conexão direta do Neon quando a Vercel a cria', () => {
  const url = escolherUrlDoBanco({
    DATABASE_URL: 'postgresql://u:s@ep-x-pooler.us-east-1.aws.neon.tech/neondb',
    DATABASE_URL_UNPOOLED: 'postgresql://u:s@ep-x.us-east-1.aws.neon.tech/neondb',
  })
  assert.equal(url, 'postgresql://u:s@ep-x.us-east-1.aws.neon.tech/neondb')
})

test('aceita também o nome antigo, POSTGRES_URL_NON_POOLING', () => {
  const url = escolherUrlDoBanco({
    DATABASE_URL: 'postgresql://u:s@ep-x-pooler.us-east-1.aws.neon.tech/neondb',
    POSTGRES_URL_NON_POOLING: 'postgresql://u:s@ep-x.us-east-1.aws.neon.tech/neondb',
  })
  assert.equal(url, 'postgresql://u:s@ep-x.us-east-1.aws.neon.tech/neondb')
})

test('sem conexão direta, usa a DATABASE_URL (Docker e PC)', () => {
  assert.equal(escolherUrlDoBanco({ DATABASE_URL: 'postgres://a@b/c' }), 'postgres://a@b/c')
})

test('variável vazia não conta', () => {
  assert.equal(escolherUrlDoBanco({ DATABASE_URL_UNPOOLED: '', DATABASE_URL: 'postgres://a@b/c' }), 'postgres://a@b/c')
})

test('sem nada, cai no banco local de desenvolvimento', () => {
  assert.equal(escolherUrlDoBanco({}), PADRAO)
})
