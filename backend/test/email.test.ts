import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { corpoDoCodigo, corpoDoTeste, imagensEmbutidas } from '../src/email.js'

describe('modelos de e-mail', () => {
  it('o código aparece sozinho, sem botão de copiar nem link para outra tela', () => {
    const { assunto, html, texto } = corpoDoCodigo('482913', 'verificacao', {
      nome: 'Maria <b>Silva</b>',
      email: 'maria@exemplo.gov.br',
    })
    assert.equal(assunto, 'Confirme seu e-mail — HPVISION')
    assert.doesNotMatch(html, /\/codigo/)
    assert.doesNotMatch(html, /copiar/i)
    assert.match(html, />482913</)
    /* Imagens embutidas: nada de link para `localhost` que o Gmail não alcança. */
    assert.match(html, /src="cid:logo-claro"/)
    assert.match(html, /src="cid:logo-escuro"/)
    assert.doesNotMatch(html, /\/email\/[a-z-]+\.png/)
    const anexos = imagensEmbutidas(html)
    assert.deepEqual(anexos.map((a) => a.content_id).sort(), ['logo-claro', 'logo-escuro'])
    assert.ok(anexos.every((a) => a.content_type === 'image/png' && a.content.length > 100))
    assert.match(html, /prefers-color-scheme: dark/)
    /* Nome é texto de usuário: vai escapado. */
    assert.match(html, /Olá, Maria\./)
    assert.doesNotMatch(html, /<b>Silva<\/b>/)
    assert.match(texto, /Código: 482913/)
  })

  it('o teste usa a mesma moldura', () => {
    const { html } = corpoDoTeste({ nome: 'Ana', email: 'ana@exemplo.gov.br' })
    assert.match(html, /O envio de e-mail está funcionando/)
    assert.deepEqual(imagensEmbutidas(html).map((a) => a.content_id).sort(), ['logo-claro', 'logo-escuro'])
  })
})
