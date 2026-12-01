/**
 * Confere se cada link oficial de `BASES` continua aberto e grava o resultado.
 *
 * Só lê: abre cada endereço público com GET, sem enviar dado nenhum do projeto,
 * e não altera o código. O resultado vai para `docs/FONTES-STATUS.json`, que
 * diz o código HTTP, o endereço final (depois de redirecionamentos) e o momento
 * da checagem. Link que falha vira aviso, não remoção: quem decide trocar é
 * uma pessoa, lendo o `.ts`.
 *
 * Uso: node frontend/scripts/checar-fontes.mts <raiz do projeto>
 */
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Sem argumento, a raiz é a pasta que contém `frontend/`.
const raiz = process.argv[2] ?? resolve(import.meta.dirname, '../..')

const { BASES } = await import(`file:///${raiz.replace(/\\/g, '/')}/frontend/src/constants/fontesDeDados.ts`)

const TEMPO_LIMITE_MS = 20_000

interface Resultado {
  base: string
  link: string | null
  estado: 'ok' | 'falhou' | 'sem-link'
  http: number | null
  enderecoFinal: string | null
  erro: string | null
  verificadoEm: string
}

async function conferir(id: string, base: { nome: string; link: string | null }): Promise<Resultado> {
  const verificadoEm = new Date().toISOString()
  if (!base.link) {
    return { base: id, link: null, estado: 'sem-link', http: null, enderecoFinal: null, erro: null, verificadoEm }
  }
  try {
    const resposta = await fetch(base.link, {
      redirect: 'follow',
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
      headers: { 'User-Agent': 'HPVISION-checagem-de-fontes/1.0' },
    })
    await resposta.body?.cancel()
    return {
      base: id,
      link: base.link,
      estado: resposta.ok ? 'ok' : 'falhou',
      http: resposta.status,
      enderecoFinal: resposta.url,
      erro: null,
      verificadoEm,
    }
  } catch (causa) {
    const erro = causa instanceof Error ? causa.message : String(causa)
    return { base: id, link: base.link, estado: 'falhou', http: null, enderecoFinal: null, erro, verificadoEm }
  }
}

const resultados: Resultado[] = []
for (const [id, base] of Object.entries<{ nome: string; link: string | null }>(BASES)) {
  resultados.push(await conferir(id, base))
}

const resumo = {
  verificadoEm: new Date().toISOString(),
  total: resultados.length,
  ok: resultados.filter((r) => r.estado === 'ok').length,
  falharam: resultados.filter((r) => r.estado === 'falhou').length,
  semLink: resultados.filter((r) => r.estado === 'sem-link').length,
}

writeFileSync(`${raiz}/docs/FONTES-STATUS.json`, JSON.stringify({ resumo, resultados }, null, 2) + '\n')
console.log(JSON.stringify(resumo))
for (const r of resultados.filter((x) => x.estado !== 'ok')) {
  console.log(`${r.estado} ${r.base} http=${r.http ?? '-'} ${r.erro ?? ''}`)
}
