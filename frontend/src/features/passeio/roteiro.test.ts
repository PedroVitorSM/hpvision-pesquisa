import { describe, expect, it } from 'vitest'

import { PARADAS, VERSAO_DO_PASSEIO, paradasPara } from './roteiro'

const tudo = () => true

describe('roteiro do passeio', () => {
  it('no computador mostra o menu lateral e não o botão do celular', () => {
    const ids = paradasPara(tudo, 'desktop').map((p) => p.id)
    expect(ids).toContain('menu')
    expect(ids).not.toContain('menu-celular')
  })

  it('no celular mostra o botão do menu e não o menu lateral', () => {
    const ids = paradasPara(tudo, 'celular').map((p) => p.id)
    expect(ids).toContain('menu-celular')
    expect(ids).not.toContain('menu')
  })

  it('tira a parada que o cargo não pode ver (regra 05)', () => {
    const ids = paradasPara((p) => p !== 'relatorios.gerar', 'desktop').map((p) => p.id)
    expect(ids).not.toContain('relatorios')
    expect(ids).toContain('mapa')
  })

  it('tem falas curtas, ids únicos, começa nas boas-vindas da Dashboard e termina no fim', () => {
    const ids = PARADAS.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const p of PARADAS) {
      expect(p.titulo.trim()).not.toBe('')
      expect(p.texto.trim()).not.toBe('')
      expect(p.texto.length).toBeLessThanOrEqual(200)
    }
    expect(PARADAS[0]).toMatchObject({ id: 'boas-vindas', rota: '/dashboard' })
    expect(PARADAS.at(-1)?.id).toBe('fim')
    expect(VERSAO_DO_PASSEIO).toBe('v1')
  })
})
