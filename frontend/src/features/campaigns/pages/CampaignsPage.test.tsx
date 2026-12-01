import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { CampaignsPage } from '@/features/campaigns/pages/CampaignsPage'
import { campaignService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { Campaign } from '@/types/domain'

const MOCK_CAMPAIGNS: Campaign[] = [
  {
    id: 'cmp-1',
    title: 'Campanha de Intensificação Escolar HPV',
    municipalityId: '3550308',
    municipalityLabel: 'São Paulo (SP)',
    startsAt: '2026-03-01',
    endsAt: '2026-03-31',
    location: 'Escolas Estaduais e Municipais',
    status: 'em-andamento',
  },
  {
    id: 'cmp-2',
    title: 'Sábado da Vacinação na Praça',
    municipalityId: '3509502',
    municipalityLabel: 'Campinas (SP)',
    startsAt: '2026-04-10',
    endsAt: '2026-04-10',
    location: 'Largo do Rosário',
    status: 'planejada',
  },
]

function renderizar() {
  return renderRoutes([{ path: '/campanhas', element: <CampaignsPage /> }], '/campanhas')
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('CampaignsPage', () => {
  it('renderiza os cards e tabela com as campanhas cadastradas', async () => {
    vi.spyOn(campaignService, 'list').mockResolvedValue({
      items: MOCK_CAMPAIGNS,
      source: 'SIPNI / Coordenação Estadual de Imunizações',
      period: '2026',
    })
    renderizar()

    const titulos = await screen.findAllByText('Campanha de Intensificação Escolar HPV')
    expect(titulos.length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Sábado da Vacinação na Praça').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Em andamento').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Planejada').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Escolas Estaduais e Municipais').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Largo do Rosário').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Ver detalhes').length).toBeGreaterThanOrEqual(1)
  })

  it('abre a folha de detalhes ao clicar na linha da tabela', async () => {
    const user = userEvent.setup()
    vi.spyOn(campaignService, 'list').mockResolvedValue({
      items: MOCK_CAMPAIGNS,
      source: 'SIPNI / Coordenação Estadual de Imunizações',
      period: '2026',
    })
    renderizar()

    const titulos = await screen.findAllByText('Campanha de Intensificação Escolar HPV')
    expect(titulos.length).toBeGreaterThanOrEqual(1)

    await user.click(titulos[titulos.length - 1]!)

    expect(await screen.findByText('Ver município')).toBeInTheDocument()
    expect(screen.getByText('Início')).toBeInTheDocument()
    expect(screen.getByText('Encerramento')).toBeInTheDocument()
  })

  it('renderiza empty state quando não há campanhas no período', async () => {
    vi.spyOn(campaignService, 'list').mockResolvedValue({
      items: [],
      source: 'SIPNI',
      period: '2026',
    })
    renderizar()

    expect(await screen.findByText('Nenhuma campanha registrada')).toBeInTheDocument()
  })
})
