import { screen } from '@testing-library/react'
import { ArrowRight, Search } from 'lucide-react'
import { expect, it } from 'vitest'
import { Anchor, Link, NavLink } from './link'
import { renderRoutes } from '@/test/render'

it('indica navegação em links textuais sem alterar os nomes acessíveis', () => {
  renderRoutes(
    [
      {
        path: '/',
        element: (
          <>
            <Link to="/risco" indicator>
              Abrir análise de risco
            </Link>
            <Anchor href="https://example.test" target="_blank" rel="noopener noreferrer">
              Fonte oficial
            </Anchor>
            <NavLink to="/" indicator>{({ isActive }) => (isActive ? 'Visão geral' : 'Início')}</NavLink>
          </>
        ),
      },
    ],
    '/',
  )
  for (const name of ['Abrir análise de risco', 'Fonte oficial', 'Visão geral']) {
    const link = screen.getByRole('link', { name })
    expect(link.querySelectorAll('[data-link-arrow]')).toHaveLength(1)
    expect(link.querySelector('[data-link-arrow]')).toHaveAttribute('aria-hidden', 'true')
  }
  expect(screen.getByRole('link', { name: 'Fonte oficial' })).toHaveAttribute(
    'rel',
    'noopener noreferrer',
  )
})

it('não põe seta em link interno por padrão', () => {
  renderRoutes([{ path: '/', element: <Link to="/risco">Risco</Link> }], '/')
  expect(screen.getByRole('link', { name: 'Risco' }).querySelector('[data-link-arrow]')).toBeNull()
})

it('preserva links só com ícone e não duplica uma seta já existente', () => {
  renderRoutes(
    [
      {
        path: '/',
        element: (
          <>
            <Link to="/busca" aria-label="Buscar">
              <Search />
            </Link>
            <Link to="/risco">
              Ver risco <ArrowRight />
            </Link>
          </>
        ),
      },
    ],
    '/',
  )
  expect(screen.getByRole('link', { name: 'Buscar' }).querySelector('[data-link-arrow]')).toBeNull()
  expect(screen.getByRole('link', { name: 'Ver risco' }).querySelectorAll('svg')).toHaveLength(1)
})
