// @ts-nocheck — usa APIs de Node (a tsconfig do app não carrega @types/node)
import { execFileSync } from 'node:child_process'
import { mkdtempSync, cpSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const base = join(__dirname, '../../../landing/dist-base-2026-10-26')
const dados = JSON.parse(readFileSync(join(__dirname, '../../../landing/src/legal/dados-do-controlador.json'), 'utf8'))

describe('gerar-legais --publicar', () => {
  it('recusa publicar enquanto houver [a preencher] (ou passa se os dados foram preenchidos)', () => {
    const out = mkdtempSync(join(tmpdir(), 'legais-'))
    cpSync(join(base, 'landing-assets'), join(out, 'landing-assets'), { recursive: true })
    const preenchido = ['controlador', 'dpo', 'dpoEmail', 'contato', 'comarca'].every((k) => dados[k])
    const rodar = () => execFileSync('node', [join(__dirname, '../../../landing/scripts/gerar-legais.mjs'), out, '--publicar'], { stdio: 'pipe' })
    if (preenchido) expect(rodar).not.toThrow()
    else expect(rodar).toThrow()
  })
})
