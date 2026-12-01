import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DosesPage } from '@/features/doses/pages/DosesPage'
import { doseService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { DoseOverview } from '@/types/domain'

const MOCK_DOSES: DoseOverview = {
  updatedAt: '2026-10-01',
  source: 'RNDS',
  period: '2024',
  firstDose: 84.2,
  secondDose: 69.5,
  completeSchedule: 69.5,
  dropout: 14.7,
  byAgeGroup: [
    { id: '9-14', label: '9 a 14 anos', firstDose: 84.2, secondDose: 69.5, dropout: 14.7 },
    { id: '15-19', label: '15 a 19 anos', firstDose: 72.0, secondDose: 55.0, dropout: 17.0 },
  ],
  worstMunicipalities: [
    { id: '3550308', label: 'São Paulo', firstDose: 82.0, secondDose: 62.0, dropout: 20.0 },
    { id: '3509502', label: 'Campinas', firstDose: 85.0, secondDose: 68.0, dropout: 17.0 },
  ],
}

function renderizar() {
  return renderRoutes([{ path: '/doses', element: <DosesPage /> }], '/doses')
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('DosesPage', () => {
  it('renderiza os KPIs de doses, abandono e tabela de municípios', async () => {
    vi.spyOn(doseService, 'overview').mockResolvedValue(MOCK_DOSES)
    renderizar()

    expect(await screen.findByText('Municípios com maior abandono')).toBeInTheDocument()
    expect(screen.getByText('Doses e Esquema')).toBeInTheDocument()
    expect(screen.getAllByText('1ª dose').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Abandono entre doses').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('2ª dose')).toBeInTheDocument()
  })

  it('exibe estado de erro e botão de nova tentativa', async () => {
    vi.spyOn(doseService, 'overview').mockRejectedValue(new Error('Erro no servidor'))
    renderizar()

    expect(await screen.findByText('Não foi possível carregar os dados.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument()
  })
})
