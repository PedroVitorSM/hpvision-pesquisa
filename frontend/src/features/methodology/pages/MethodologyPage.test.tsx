import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { MethodologyPage } from '@/features/methodology/pages/MethodologyPage'
import { renderRoutes } from '@/test/render'

function renderizar() {
  return renderRoutes([{ path: '/metodologia', element: <MethodologyPage /> }], '/metodologia')
}

describe('MethodologyPage', () => {
  it('renderiza o título metodológico, sumário e capítulos explicativos', () => {
    renderizar()

    expect(screen.getByText('Metodologia')).toBeInTheDocument()
    expect(screen.getAllByText('O que esta plataforma conta')[0]).toBeInTheDocument()
    expect(screen.getAllByText('Duas séries, dois métodos')[0]).toBeInTheDocument()
    expect(screen.getAllByText('Cobertura acima de 100%')[0]).toBeInTheDocument()
    expect(screen.getAllByText('O denominador')[0]).toBeInTheDocument()
    expect(screen.getAllByText('A margem, e o que ela não é')[0]).toBeInTheDocument()
    expect(screen.getAllByText('Glossário')[0]).toBeInTheDocument()
  })

  it('o glossário filtra pelo termo, sem acento', () => {
    renderizar()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Procurar no glossário' }), {
      target: { value: 'previsao' },
    })
    expect(screen.getByText('Horizonte de previsão')).toBeInTheDocument()
    expect(screen.queryByText('Faltam vacinar')).not.toBeInTheDocument()
  })
})
