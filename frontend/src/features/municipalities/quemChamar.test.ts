import { describe, expect, it } from 'vitest'

import { montarListaDeChamada, prioridadeDaLinha } from '@/features/municipalities/quemChamar'
import type { HealthUnit, VaccinationGap } from '@/types/domain'

const lacuna = (id: string, faltam: number | null): VaccinationGap => ({
  municipalityId: id,
  name: id,
  uf: 'SP',
  popAlvo: 100,
  vacinados: 60,
  faltam,
  faltamMin: 0,
  faltamMax: 0,
  excessoRegistro: 0,
  confiabilidade: faltam === null ? 'INDETERMINADA' : 'ALTA',
})
const unidade = (id: string, municipio: string, status: HealthUnit['status'], doses: number) =>
  ({ id, name: id, municipalityId: municipio, status, dosesInPeriod: doses }) as HealthUnit

describe('montarListaDeChamada', () => {
  it('ordena pela maior lacuna, deixa indeterminado no fim e junta as unidades do município', () => {
    const linhas = montarListaDeChamada(
      [lacuna('a', 10), lacuna('b', null), lacuna('c', 50)],
      [
        unidade('u1', 'c', 'ativa', 5),
        unidade('u2', 'c', 'ativa', 9),
        unidade('u3', 'c', 'sem-registro', 1),
      ],
    )
    expect(linhas.map((l) => l.lacuna.municipalityId)).toEqual(['c', 'a', 'b'])
    expect(linhas[0]!.ativas.map((u) => u.id)).toEqual(['u2', 'u1'])
    expect(linhas[0]!.semRegistro).toHaveLength(1)
    expect(linhas[0]!.cobertura).toBe(60)
    expect(linhas[1]!.ativas).toHaveLength(0)
  })

  it('zero unidades numa UF fora da rede é falta de dado, não zero', () => {
    const [rj, sp] = montarListaDeChamada(
      [lacuna('3304557', 5), lacuna('3550308', 1)],
      [unidade('u', '3509502', 'ativa', 1)],
    )
    expect(rj!.redeCobre).toBe(false)
    expect(sp!.redeCobre).toBe(true)
  })
})

describe('prioridadeDaLinha', () => {
  it('alta: faltam 10 mil ou mais e cobertura abaixo da meta', () => {
    expect(prioridadeDaLinha(40, 12_000, 90)).toBe('alta')
  })
  it('média: faltam entre 1 mil e 10 mil com cobertura abaixo da meta', () => {
    expect(prioridadeDaLinha(60, 2_500, 90)).toBe('media')
  })
  it('baixa: cobertura já na meta, mesmo com muita gente faltando', () => {
    expect(prioridadeDaLinha(95, 50_000, 90)).toBe('baixa')
  })
  it('baixa: sem dado de cobertura ou de faltantes', () => {
    expect(prioridadeDaLinha(null, 50_000, 90)).toBe('baixa')
    expect(prioridadeDaLinha(40, null, 90)).toBe('baixa')
  })
})
