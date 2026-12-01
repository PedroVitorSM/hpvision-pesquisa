import { afterEach, beforeEach, expect, it } from 'vitest'

import { iniciarPasseio, usePasseio } from './passeioStore'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import type { Role } from '@/types/auth'

function entrarComo(role: Role) {
  useAuthStore.getState().signIn({
    user: {
      id: `u-${role}`,
      name: 'Ana',
      email: 'ana@example.test',
      role,
      status: 'ativo',
      institution: null,
      lastAccessAt: null,
    },
  })
}

beforeEach(() => {
  useUIStore.setState({ passeioVisto: null })
  usePasseio.setState({ ativo: false, indice: 0, paradas: [] })
})

afterEach(() => useAuthStore.getState().signOut())

it('começa na primeira parada', () => {
  entrarComo('administrador')
  iniciarPasseio()
  expect(usePasseio.getState()).toMatchObject({ ativo: true, indice: 0 })
  expect(usePasseio.getState().paradas[0]?.id).toBe('boas-vindas')
})

it('voltar na primeira parada não sai dela', () => {
  entrarComo('administrador')
  iniciarPasseio()
  usePasseio.getState().voltar()
  expect(usePasseio.getState().indice).toBe(0)
})

it('passar da última parada conclui e grava que já viu', () => {
  entrarComo('administrador')
  iniciarPasseio()
  const total = usePasseio.getState().paradas.length
  for (let i = 0; i < total; i++) usePasseio.getState().avancar()
  expect(usePasseio.getState().ativo).toBe(false)
  expect(useUIStore.getState().passeioVisto).toBe('v1')
})

it('pular também grava que já viu', () => {
  entrarComo('administrador')
  iniciarPasseio()
  usePasseio.getState().encerrar('pulado')
  expect(usePasseio.getState().ativo).toBe(false)
  expect(useUIStore.getState().passeioVisto).toBe('v1')
})

it('visualizador não recebe a parada de relatórios', () => {
  entrarComo('visualizador')
  iniciarPasseio()
  expect(usePasseio.getState().paradas.map((p) => p.id)).not.toContain('relatorios')
})
