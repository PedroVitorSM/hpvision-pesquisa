import { screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import * as responsive from '@/hooks/useIsMobile'
import { renderWithProviders } from '@/test/render'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select'

afterEach(() => vi.restoreAllMocks())

function Selection() {
  return (
    <Select value="2025" onValueChange={() => {}}>
      <SelectTrigger aria-label="Ano">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="2025">2025</SelectItem>
        <SelectItem value="2024">2024</SelectItem>
      </SelectContent>
    </Select>
  )
}

it('mantém a ordem dos hooks ao alternar repetidamente entre folha e lista ancorada', () => {
  const media = vi.spyOn(responsive, 'useCamadaEmFolha').mockReturnValue(true)
  const { rerender } = renderWithProviders(<Selection />)
  expect(screen.getByRole('combobox', { name: 'Ano' })).toHaveTextContent('2025')
  for (const mobile of [false, true, false, true, false]) {
    media.mockReturnValue(mobile)
    rerender(<Selection />)
    expect(screen.getByRole('combobox', { name: 'Ano' })).toHaveTextContent('2025')
  }
})
