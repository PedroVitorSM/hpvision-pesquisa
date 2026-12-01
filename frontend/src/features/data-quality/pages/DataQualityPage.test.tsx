import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DataQualityPage } from '@/features/data-quality/pages/DataQualityPage'
import { dataService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { DataQuality } from '@/types/operations'

const MOCK_DATA_QUALITY: DataQuality = {
  total: 3500000,
  valid: 3380000,
  missing: 45000,
  duplicated: 35000,
  inconsistent: 25000,
  rejected: 15000,
  history: [
    { period: '2023', validRate: 94.2 },
    { period: '2024', validRate: 96.5 },
  ],
  issues: [
    {
      source: 'RNDS',
      field: 'co_municipio_residencia',
      kind: 'Código de município inválido',
      records: 1250,
    },
    {
      source: 'TabNet',
      field: 'idade_simples',
      kind: 'Ausência de idade exata',
      records: 3500,
    },
  ],
  updatedAt: '2026-10-01',
}

function renderizar() {
  return renderRoutes(
    [{ path: '/dados/qualidade', element: <DataQualityPage /> }],
    '/dados/qualidade',
  )
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('DataQualityPage', () => {
  it('renderiza os KPIs de qualidade, margem de erro e tabela de problemas', async () => {
    vi.spyOn(dataService, 'quality').mockResolvedValue(MOCK_DATA_QUALITY)
    vi.spyOn(dataService, 'margemDeErro').mockResolvedValue({
      municipal_pp: null,
      motivo: 'A validação existente é estadual; a municipal depende do Gate 2.',
    })
    renderizar()

    expect(await screen.findByText('co_municipio_residencia')).toBeInTheDocument()
    expect(await screen.findByText('Margem de erro')).toBeInTheDocument()
    expect(screen.getByText('Qualidade dos Dados')).toBeInTheDocument()
    expect(screen.getByText('Não medida no nível municipal')).toBeInTheDocument()
    expect(screen.getAllByText('Registros válidos').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('Ausentes')).toBeInTheDocument()
    expect(screen.getByText('Duplicados')).toBeInTheDocument()
    expect(screen.getByText('Inconsistentes')).toBeInTheDocument()
    expect(screen.getByText('Rejeitados')).toBeInTheDocument()

    // Itens na tabela
    expect(screen.getByText('co_municipio_residencia')).toBeInTheDocument()
    expect(screen.getByText('idade_simples')).toBeInTheDocument()
  })

  it('exibe estado de erro ao falhar carregamento e permite nova tentativa', async () => {
    vi.spyOn(dataService, 'quality').mockRejectedValue(new Error('Erro de carregamento'))
    vi.spyOn(dataService, 'margemDeErro').mockResolvedValue({
      municipal_pp: null,
      motivo: 'Sem dados',
    })
    renderizar()

    expect(await screen.findByText('Não foi possível carregar os dados.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument()
  })
})
