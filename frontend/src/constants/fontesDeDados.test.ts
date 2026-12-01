import { describe, expect, it } from 'vitest'

import { BASES, INDICADORES, baseDoTexto, linkDaFonte } from '@/constants/fontesDeDados'

describe('fontesDeDados', () => {
  it('acha a base oficial pelo texto de procedência da API', () => {
    expect(baseDoTexto('Microdado de vacinação da RNDS/PNI, com população do IBGE.')?.id).toBe(
      'rnds',
    )
    expect(baseDoTexto('TabNet/PNI (DATASUS) — doses de HPV')?.id).toBe('tabnetDoses')
    expect(baseDoTexto('Modelo preditivo do HPVISION')).toBeNull()
  })

  it('todo indicador aponta para bases existentes e ids não se repetem', () => {
    const ids = INDICADORES.map((i) => i.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const i of INDICADORES) for (const b of i.bases) expect(BASES[b]).toBeDefined()
  })
})

describe('linkDaFonte', () => {
  const texto =
    'TabNet/PNI (DATASUS) até 2022 e microdado de vacinação da RNDS/PNI de 2023 em diante'
  it('com indicador vale o registro: risco é cálculo próprio, sem link', () => {
    expect(linkDaFonte(texto, 'risco')).toBeNull()
    expect(linkDaFonte(texto, 'coortes')).toBe(BASES.tabnetDoses!.link)
    expect(linkDaFonte(texto, 'cobertura-resumo')).toBe(BASES.rnds!.link)
  })
  it('sem indicador, a base citada no texto', () => {
    expect(linkDaFonte(texto)).toBe(BASES.rnds!.link)
  })
})
