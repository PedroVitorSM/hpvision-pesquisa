import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AvisoDeCobertura } from '@/features/municipalities/componentes/AvisoDeCobertura'

describe('AvisoDeCobertura', () => {
  it('avisa em 2026 que o dado é parcial e cobre poucos municípios', () => {
    render(<AvisoDeCobertura anoReferencia={2026} municipiosComNumero={645} />)
    expect(screen.getByRole('note')).toHaveTextContent('Dados de 2026 parciais')
    expect(screen.getByRole('note')).toHaveTextContent('645 municípios')
  })

  it('não aparece em 2025', () => {
    render(<AvisoDeCobertura anoReferencia={2025} municipiosComNumero={5570} />)
    expect(screen.queryByRole('note')).toBeNull()
  })
})
