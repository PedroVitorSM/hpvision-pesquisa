import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { Hint } from './tooltip'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import { renderWithProviders } from '@/test/render'

it('mostra a dica visual e preserva o clique de um gatilho de popover composto', async () => {
  renderWithProviders(
    <Popover>
      <PopoverTrigger asChild>
        <Hint content="Conversas da Nira" side="right">
          <button aria-label="Conversas">Conversas</button>
        </Hint>
      </PopoverTrigger>
      <PopoverContent>Lista de conversas</PopoverContent>
    </Popover>,
  )
  const user = userEvent.setup()
  const trigger = screen.getByRole('button', { name: 'Conversas' })
  expect(trigger).not.toHaveAttribute('title')
  await user.hover(trigger)
  expect(await screen.findByRole('tooltip')).toHaveTextContent('Conversas da Nira')
  expect(document.querySelector('[data-slot="tooltip-content"]')).toHaveClass('hpv-popup')
  await user.click(trigger)
  expect(await screen.findByRole('dialog')).toHaveTextContent('Lista de conversas')
})
