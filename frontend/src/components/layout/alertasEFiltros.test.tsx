import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { GlobalFilters } from '@/components/layout/GlobalFilters'
import { Notifications } from '@/components/layout/Notifications'
import { Aviso } from '@/features/alerts/componentes/caixa/Aviso'
import { alertService } from '@/services'
import { useAlertsStore } from '@/stores/alertsStore'
import { DEFAULT_FILTERS, useFilterStore } from '@/stores/filterStore'
import { useUIStore } from '@/stores/uiStore'
import { renderRoutes, renderWithProviders } from '@/test/render'

import type { Alert } from '@/types/domain'

const ALERTA: Alert = {
  id: 'a1',
  title: 'Cobertura D1 abaixo da meta',
  description: '',
  severity: 'critico',
  municipalityId: '3509502',
  municipalityLabel: 'Campinas (SP)',
  createdAt: new Date().toISOString(),
  read: false,
  resolved: false,
  source: 'SI-PNI',
  indicator: 'Cobertura D1 (9 a 14 anos)',
  value: '41,2%',
  referenceDate: '2026-03-31',
}

beforeEach(() => {
  vi.restoreAllMocks()
  useAlertsStore.getState().restore()
  useFilterStore.setState({ applied: DEFAULT_FILTERS, draft: DEFAULT_FILTERS })
})

describe('alertas', () => {
  it('o sino mostra vazio quando a API não tem alerta, sem lista de demonstração', async () => {
    vi.spyOn(alertService, 'list').mockResolvedValue([])
    useUIStore.setState({ notificationsOpen: true })
    renderRoutes([{ path: '/', element: <Notifications /> }], '/')
    expect(await screen.findByText('Nenhum alerta')).toBeInTheDocument()
    expect(screen.queryByText(/Carapicuíba/)).not.toBeInTheDocument()
    useUIStore.setState({ notificationsOpen: false })
  })

  it('o aviso traz município, indicador com valor, fonte e data do dado', () => {
    renderRoutes([{ path: '/', element: <Aviso alerta={ALERTA} /> }], '/')
    expect(screen.getByText('Campinas (SP)')).toBeInTheDocument()
    expect(screen.getByText('Cobertura D1 (9 a 14 anos): 41,2%')).toBeInTheDocument()
    expect(screen.getByText('SI-PNI')).toBeInTheDocument()
    expect(screen.getByText('Data do dado')).toBeInTheDocument()
  })

  it('alerta sem fonte diz que ela não foi informada', () => {
    renderRoutes([{ path: '/', element: <Aviso alerta={{ ...ALERTA, source: null }} /> }], '/')
    expect(screen.getByText('Não informada')).toBeInTheDocument()
  })
})

describe('filtros', () => {
  it('limpar filtros restaura o recorte padrão', async () => {
    const user = userEvent.setup()
    useFilterStore.setState({
      applied: { ...DEFAULT_FILTERS, uf: 'AC' },
      draft: { ...DEFAULT_FILTERS, uf: 'AC' },
    })
    renderWithProviders(<GlobalFilters />)
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(useFilterStore.getState().applied.uf).toBeNull()
  })

  it('a barra da página não duplica o botão de filtros do cabeçalho', () => {
    renderWithProviders(<GlobalFilters />)
    expect(screen.queryByRole('button', { name: 'Filtros' })).toBeNull()
  })
})
