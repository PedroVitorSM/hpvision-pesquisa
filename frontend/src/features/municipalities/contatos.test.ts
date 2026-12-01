import { describe, expect, it } from 'vitest'

import { contatoDoMunicipio, type ContatosDoAno } from '@/features/municipalities/contatos'

const dados: ContatosDoAno = {
  ano: 2025,
  situacoes: ['a_contatar', 'contatado', 'em_acao', 'concluido'],
  contatos: [
    {
      codIbge: '3550308',
      ano: 2025,
      situacao: 'contatado',
      observacao: 'Visita feita',
      atualizadoEm: '2026-10-29T10:00:00Z',
    },
  ],
}

describe('contatoDoMunicipio', () => {
  it('usa o contato registrado', () => {
    expect(contatoDoMunicipio(dados, '3550308').situacao).toBe('contatado')
  })

  it('sem registro, o município está a contatar', () => {
    expect(contatoDoMunicipio(dados, '1100015').situacao).toBe('a_contatar')
  })

  it('sem dado ainda, também está a contatar', () => {
    expect(contatoDoMunicipio(undefined, '3550308').situacao).toBe('a_contatar')
  })
})
