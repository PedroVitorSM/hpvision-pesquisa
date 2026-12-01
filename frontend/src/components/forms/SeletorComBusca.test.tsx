import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { SeletorComBusca } from '@/components/forms/SeletorComBusca'

const OPCOES = [
  { value: 'sp', label: 'São Paulo' },
  { value: 'rj', label: 'Rio de Janeiro' },
  { value: 'mg', label: 'Minas Gerais' },
]

describe('SeletorComBusca', () => {
  it('abre as opções e seleciona um item', () => {
    const onChange = vi.fn()
    render(<SeletorComBusca value="sp" onChange={onChange} options={OPCOES} placeholder="Selecione o estado" />)

    const gatilho = screen.getByRole('combobox')
    expect(gatilho).toHaveTextContent('São Paulo')

    fireEvent.click(gatilho)
    const opcaoRJ = screen.getByText('Rio de Janeiro')
    expect(opcaoRJ).toBeInTheDocument()

    fireEvent.click(opcaoRJ)
    expect(onChange).toHaveBeenCalledWith('rj')
  })
})
