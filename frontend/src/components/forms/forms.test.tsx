import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { MunicipalitySelect } from '@/components/forms/MunicipalitySelect'
import { SeletorComBusca } from '@/components/forms/SeletorComBusca'
import { GlobalFilters } from '@/components/layout/GlobalFilters'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { renderWithProviders } from '@/test/render'

describe('seletores', () => {
  it('SeletorComBusca mostra a opção escolhida', () => {
    renderWithProviders(
      <SeletorComBusca
        value="SP"
        onChange={() => {}}
        options={[
          { value: 'SP', label: 'São Paulo (SP)' },
          { value: 'AC', label: 'Acre (AC)' },
        ]}
      />,
    )
    expect(screen.getByRole('combobox')).toHaveTextContent('São Paulo (SP)')
  })

  it('MunicipalitySelect sem escolha mostra o texto de todos', () => {
    renderWithProviders(<MunicipalitySelect value={null} onChange={() => {}} />)
    expect(screen.getByRole('combobox')).toHaveTextContent('Todos os municípios')
  })

  it('Select do computador mostra o valor no gatilho', () => {
    renderWithProviders(
      <Select value="b" onValueChange={() => {}}>
        <SelectTrigger aria-label="Ordem">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Alfa</SelectItem>
          <SelectItem value="b">Beta</SelectItem>
        </SelectContent>
      </Select>,
    )
    expect(screen.getByRole('combobox', { name: 'Ordem' })).toHaveTextContent('Beta')
  })
})

describe('GlobalFilters', () => {
  it('mostra o recorte, sem painel de campos nem botão de imprimir (que é global)', () => {
    renderWithProviders(<GlobalFilters />)
    expect(screen.queryByRole('button', { name: 'Imprimir' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Aplicar' })).toBeNull()
  })
})
