import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DataSourcesPage } from '@/features/data-quality/pages/DataSourcesPage'
import { dataService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { DataSource, ProcedenciaDaBase } from '@/types/domain'

const MOCK_FONTES: DataSource[] = [
  {
    id: 'rnds',
    name: 'Rede Nacional de Dados em Saúde (RNDS)',
    status: 'atualizado',
    updatedAt: '2026-10-01',
    records: 3369717,
    description: 'Microdados nominais de doses aplicadas com idade e município de residência.',
  },
  {
    id: 'tabnet',
    name: 'TabNet / DATASUS',
    status: 'atualizado',
    updatedAt: '2026-09-15',
    records: 4890000,
    description: 'Série histórica agregada municipal de 2014 a 2022.',
  },
]

const MOCK_PROCEDENCIA: ProcedenciaDaBase = {
  generatedAt: '2026-10-01T12:00:00Z',
  origin: 'ETL_RNDS_OFICIAL',
  isPrimaryDownload: true,
  finalYear: 2026,
  note: 'Dados extraídos via pipeline automatizado diretamente da API do Ministério da Saúde.',
}

function renderizar() {
  return renderRoutes([{ path: '/dados/fontes', element: <DataSourcesPage /> }], '/dados/fontes')
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('DataSourcesPage', () => {
  it('renderiza o bloco de procedência e a lista de fontes de dados', async () => {
    vi.spyOn(dataService, 'sources').mockResolvedValue(MOCK_FONTES)
    vi.spyOn(dataService, 'provenance').mockResolvedValue(MOCK_PROCEDENCIA)
    renderizar()

    expect(
      await screen.findByText('O insumo desta base veio de download verificado da fonte primária.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Fontes de Dados' })).toBeInTheDocument()
    expect(screen.getByText('2 bases sustentam o território.')).toBeInTheDocument()
    expect(screen.getByText('Rede Nacional de Dados em Saúde (RNDS)')).toBeInTheDocument()
    expect(screen.getByText('TabNet / DATASUS')).toBeInTheDocument()
  })

  it('exibe estado de erro ao falhar carregamento e permite nova tentativa', async () => {
    vi.spyOn(dataService, 'sources').mockRejectedValue(new Error('Erro nas fontes'))
    vi.spyOn(dataService, 'provenance').mockResolvedValue(null)
    renderizar()

    expect(await screen.findByText('Não foi possível carregar os dados.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument()
  })
})
