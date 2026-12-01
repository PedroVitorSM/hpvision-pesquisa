import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AssistantHistoryPage } from '@/features/assistant/pages/AssistantHistoryPage'
import { assistantService } from '@/services'
import { renderRoutes } from '@/test/render'
import type { ConversationSummary } from '@/features/assistant/types'

const MOCK_CONVERSAS: ConversationSummary[] = [
  {
    id: 'conv-1',
    title: 'Análise de cobertura em Campinas',
    updatedAt: '2025-01-20T14:30:00Z',
    pesquisaProfunda: false,
  },
  {
    id: 'conv-2',
    title: 'Pesquisa sobre impacto de campanhas escolares',
    updatedAt: '2025-01-21T09:15:00Z',
    pesquisaProfunda: true,
  },
]

function renderizar(url = '/iris/historico', modo: 'historico' | 'pesquisas' = 'historico') {
  return renderRoutes(
    [{ path: url.split('?')[0], element: <AssistantHistoryPage modo={modo} /> }],
    url,
  )
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('AssistantHistoryPage', () => {
  it('renderiza o histórico de conversas com título e itens', async () => {
    vi.spyOn(assistantService, 'conversations').mockResolvedValue(MOCK_CONVERSAS)
    renderizar('/iris/historico', 'historico')

    expect(await screen.findByText('Análise de cobertura em Campinas')).toBeInTheDocument()
    expect(screen.getByText('Histórico da Nira')).toBeInTheDocument()
    expect(screen.getByText('Pesquisa sobre impacto de campanhas escolares')).toBeInTheDocument()
  })

  it('exibe apenas conversas com pesquisa profunda no modo pesquisas', async () => {
    vi.spyOn(assistantService, 'conversations').mockResolvedValue(MOCK_CONVERSAS)
    renderizar('/iris/pesquisas', 'pesquisas')

    expect(
      await screen.findByText('Pesquisa sobre impacto de campanhas escolares'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Pesquisas/i })).toBeInTheDocument()
    expect(screen.queryByText('Análise de cobertura em Campinas')).not.toBeInTheDocument()
  })

  it('mostra estado vazio quando não há conversas registradas', async () => {
    vi.spyOn(assistantService, 'conversations').mockResolvedValue([])
    renderizar('/iris/historico', 'historico')

    expect(await screen.findByText('Nenhuma conversa ainda')).toBeInTheDocument()
    expect(screen.getByText('Começar uma conversa')).toBeInTheDocument()
  })
})
