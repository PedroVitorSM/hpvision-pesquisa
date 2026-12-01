import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { BuscaDoTopo } from '@/components/layout/BuscaDoTopo'
import { renderRoutes } from '@/test/render'

function renderizar() {
  return renderRoutes(
    [
      { path: '/', element: <BuscaDoTopo /> },
      { path: '/cobertura-vacinal', element: <div>Tela de Cobertura</div> },
      { path: '/dados/fontes', element: <div>Tela de Fontes</div> },
    ],
    '/',
  )
}

describe('BuscaDoTopo', () => {
  it('localiza indicadores epidemiológicos e fontes de dados por termo de busca', async () => {
    renderizar()

    const campo = screen.getByRole('searchbox', { name: /buscar município/i })

    // Busca indicador
    fireEvent.change(campo, { target: { value: 'cobertura' } })
    expect(await screen.findByText('Cobertura Vacinal HPV')).toBeInTheDocument()

    // Busca fonte oficial
    fireEvent.change(campo, { target: { value: 'ibge' } })
    expect(await screen.findByText(/IBGE/i)).toBeInTheDocument()

    // Clica no resultado e navega
    fireEvent.click(screen.getByText(/IBGE/i))
    expect(await screen.findByText('Tela de Fontes')).toBeInTheDocument()
  })
})
