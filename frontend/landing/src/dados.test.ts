import { describe, expect, it } from 'vitest'

import { diferencaPct, fmt, NUMEROS, resumo, ufs } from './dados'

describe('dados da landing', () => {
  it('tem as 27 UFs ordenadas por posição', () => {
    expect(ufs).toHaveLength(27)
    expect(ufs[0]?.posicao).toBe(1)
    expect(ufs[0]?.uf).toBe('RR')
    expect(ufs[26]?.uf).toBe('AP')
  })
  it('formata em pt-BR', () => {
    expect(fmt(2848311)).toBe('2.848.311')
    expect(fmt(148.5, 1)).toBe('148,5')
  })
  it('calcula a distância entre as pontas', () => {
    expect(diferencaPct(resumo.menor.porMil, resumo.maior.porMil)).toBe(44)
  })
  it('não traz números proibidos', () => {
    expect(NUMEROS.municipios).toBe(5570)
    expect(NUMEROS.serie).toBe('2014–2025')
  })
})
