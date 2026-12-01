import { describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/services/apiClient'

import { comTrocaDeCargoConfirmada } from './useUsuarios'

const ocupado = () => new ApiError('O cargo de analista já é de Ana.', 409, 'cargo-ocupado')

describe('troca de cargo de login único', () => {
  it('sem conflito, chama uma vez sem substituir', async () => {
    const chamar = vi.fn().mockResolvedValue('ok')
    await expect(comTrocaDeCargoConfirmada(chamar, () => true)).resolves.toBe('ok')
    expect(chamar).toHaveBeenCalledTimes(1)
    expect(chamar).toHaveBeenCalledWith(false)
  })

  it('cargo ocupado e confirmado: repete com substituir', async () => {
    const chamar = vi.fn().mockRejectedValueOnce(ocupado()).mockResolvedValueOnce('trocado')
    const confirmar = vi.fn().mockReturnValue(true)
    await expect(comTrocaDeCargoConfirmada(chamar, confirmar)).resolves.toBe('trocado')
    expect(confirmar).toHaveBeenCalledWith('O cargo de analista já é de Ana.')
    expect(chamar).toHaveBeenLastCalledWith(true)
  })

  it('cargo ocupado e recusado: devolve o erro, sem repetir', async () => {
    const chamar = vi.fn().mockRejectedValue(ocupado())
    await expect(comTrocaDeCargoConfirmada(chamar, () => false)).rejects.toMatchObject({ code: 'cargo-ocupado' })
    expect(chamar).toHaveBeenCalledTimes(1)
  })

  it('outros erros passam direto', async () => {
    const chamar = vi.fn().mockRejectedValue(new ApiError('falhou', 500))
    await expect(comTrocaDeCargoConfirmada(chamar, () => true)).rejects.toMatchObject({ status: 500 })
  })
})
