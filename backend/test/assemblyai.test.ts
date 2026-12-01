import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'

import { ehAssemblyAI, transcreverComAssemblyAI, TranscricaoInvalida } from '../src/transcricao.js'

test('reconhece o endereço do AssemblyAI', () => {
  assert.equal(ehAssemblyAI('https://api.assemblyai.com'), true)
  assert.equal(ehAssemblyAI('https://api.assemblyai.com/v2'), true)
  assert.equal(ehAssemblyAI('https://api.openai.com/v1/audio/transcriptions'), false)
})

function servidorFalso(final: Record<string, unknown>) {
  let consultas = 0
  const servidor = createServer((req, res) => {
    const json = (corpo: unknown, status = 200) => {
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(corpo))
    }
    if (req.headers.authorization !== 'chave-boa') return json({ error: 'sem chave' }, 401)
    if (req.url === '/v2/upload') return req.resume().on('end', () => json({ upload_url: 'https://cdn.exemplo/audio' }))
    if (req.url === '/v2/transcript' && req.method === 'POST') return req.resume().on('end', () => json({ id: 't1' }))
    if (req.url === '/v2/transcript/t1') return json(++consultas < 2 ? { status: 'processing' } : final)
    json({}, 404)
  })
  return servidor
}

async function comServidor<T>(final: Record<string, unknown>, uso: (url: string) => Promise<T>): Promise<T> {
  const servidor = servidorFalso(final)
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok))
  const porta = (servidor.address() as { port: number }).port
  try {
    return await uso(`http://127.0.0.1:${porta}`)
  } finally {
    servidor.close()
  }
}

test('sobe, abre o trabalho, espera e devolve o texto', async () => {
  const texto = await comServidor({ status: 'completed', text: ' olá mundo ' }, (url) =>
    transcreverComAssemblyAI(Buffer.from('x'), 10_000, { url, chave: 'chave-boa', esperaMs: 10 }),
  )
  assert.equal(texto, 'olá mundo')
})

test('chave recusada vira falha "recusado"', async () => {
  await comServidor({ status: 'completed', text: '' }, async (url) => {
    await assert.rejects(
      transcreverComAssemblyAI(Buffer.from('x'), 10_000, { url, chave: 'errada', esperaMs: 10 }),
      (e: unknown) => e instanceof TranscricaoInvalida && e.motivo === 'recusado',
    )
  })
})

test('erro do trabalho vira "recusado"', async () => {
  await comServidor({ status: 'error', error: 'sem fala' }, async (url) => {
    await assert.rejects(
      transcreverComAssemblyAI(Buffer.from('x'), 10_000, { url, chave: 'chave-boa', esperaMs: 10 }),
      (e: unknown) => e instanceof TranscricaoInvalida && e.motivo === 'recusado',
    )
  })
})
