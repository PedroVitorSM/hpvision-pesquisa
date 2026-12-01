import { describe, expect, it } from 'vitest'

import { buscar, normalizar, pontuar } from './busca'

describe('normalizar', () => {
  it('tira acento, caixa e pontuação', () => {
    expect(normalizar('São Paulo')).toBe('sao paulo')
    expect(normalizar('Xique-Xique')).toBe('xique xique')
    expect(normalizar("Santa Bárbara d'Oeste")).toBe('santa barbara d oeste')
  })
})

describe('pontuar', () => {
  it('acha o nome acentuado sem o acento — e o contrário', () => {
    expect(pontuar('Vitória', 'vitoria')).not.toBeNull()
    expect(pontuar('Vitoria', 'vitória')).not.toBeNull()
  })

  it('põe o nome exato à frente de quem só o contém', () => {
    const exato = pontuar('São Paulo', 'sao paulo')!
    const contem = pontuar('São Paulo das Missões', 'sao paulo')!
    expect(exato).toBeLessThan(contem)
  })

  it('aceita palavras fora de ordem e iniciais', () => {
    expect(pontuar('São Bernardo do Campo', 'campo bernardo')).not.toBeNull()
    expect(pontuar('São Paulo', 's paulo')).not.toBeNull()
  })

  it('recusa o que não responde', () => {
    expect(pontuar('Curitiba', 'sorocaba')).toBeNull()
  })
})

describe('buscar', () => {
  const nomes = ['Curitibanos', 'Curitiba', 'São Paulo das Missões', 'São Paulo', 'Sorocaba']

  it('traz o mais curto primeiro dentro da mesma faixa', () => {
    expect(buscar(nomes, 'curitiba', (n) => n)).toEqual(['Curitiba', 'Curitibanos'])
  })

  it('traz o nome exato primeiro', () => {
    expect(buscar(nomes, 'sao paulo', (n) => n)[0]).toBe('São Paulo')
  })

  it('sem termo, devolve a lista como veio', () => {
    expect(buscar(nomes, '  ', (n) => n)).toEqual(nomes)
  })
})
