import { describe, expect, it } from 'vitest'

import { metaDoMunicipio, type MetasDoAno } from '@/features/municipalities/metas'

const ano: MetasDoAno = {
  ano: 2025,
  padrao: 90,
  metas: [
    { codIbge: '3550308', ano: 2025, metaPercentual: 95, atualizadaEm: '2026-10-29T10:00:00Z' },
  ],
}

describe('metaDoMunicipio', () => {
  it('usa a meta gravada quando existe', () => {
    expect(metaDoMunicipio(ano, '3550308')).toEqual({ valor: 95, definida: true })
  })

  it('cai na referência de 90% quando nenhuma meta foi gravada', () => {
    expect(metaDoMunicipio(ano, '1100015')).toEqual({ valor: 90, definida: false })
  })

  it('sem dado ainda, mostra a referência de 90%', () => {
    expect(metaDoMunicipio(undefined, '3550308')).toEqual({ valor: 90, definida: false })
  })
})
