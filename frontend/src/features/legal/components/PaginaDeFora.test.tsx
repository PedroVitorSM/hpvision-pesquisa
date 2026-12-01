import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PaginaDeFora } from './PaginaDeFora'

const Antiga = () => <p>antiga</p>

describe('PaginaDeFora', () => {
  beforeEach(() => sessionStorage.clear())

  it('redireciona na primeira visita', () => {
    const replace = vi.fn()
    vi.stubGlobal('location', { ...window.location, replace })
    render(<PaginaDeFora para="/termos" antiga={Antiga} />)
    expect(replace).toHaveBeenCalledWith('/termos')
    expect(screen.queryByText('antiga')).toBeNull()
  })

  it('mostra a página de reserva se acabou de tentar (quebra o laço)', () => {
    sessionStorage.setItem('hpv-fora', `/termos|${Date.now()}`)
    render(<PaginaDeFora para="/termos" antiga={Antiga} />)
    expect(screen.getByText('antiga')).toBeTruthy()
  })

  it('marca antiga não prende quem volta depois', () => {
    const replace = vi.fn()
    vi.stubGlobal('location', { ...window.location, replace })
    sessionStorage.setItem('hpv-fora', `/termos|${Date.now() - 60_000}`)
    render(<PaginaDeFora para="/termos" antiga={Antiga} />)
    expect(replace).toHaveBeenCalledWith('/termos')
  })
})
