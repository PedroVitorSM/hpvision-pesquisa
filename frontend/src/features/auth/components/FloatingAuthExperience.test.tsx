import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { FloatingAuthExperience } from '@/features/auth/components/FloatingAuthExperience'
import { authService } from '@/services'
import { ApiError } from '@/services/apiClient'
import { useAuthStore } from '@/stores/authStore'
import { renderRoutes } from '@/test/render'

describe('FloatingAuthExperience', () => {
  it('mostra "Quase lá" quando o e-mail é confirmado mas o acesso aguarda aprovação', async () => {
    const mensagem =
      'E-mail confirmado. Seu acesso como Visualizador aguarda a aprovação da administração.'
    vi.spyOn(authService, 'verificarCodigo').mockRejectedValue(
      new ApiError(mensagem, 403, 'aguardando-aprovacao'),
    )

    renderRoutes(
      [
        {
          path: '/verificar-email',
          element: (
            <FloatingAuthExperience initialMode="codigo" defaultVerificationPurpose="verificacao" />
          ),
        },
      ],
      '/verificar-email',
    )

    fireEvent.change(screen.getByLabelText('E-mail'), {
      target: { value: 'pessoa@exemplo.gov.br' },
    })
    fireEvent.change(screen.getByLabelText('Código'), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByRole('heading', { name: 'Quase lá' })).toBeInTheDocument()
    expect(screen.getByText(mensagem)).toBeInTheDocument()
    expect(useAuthStore.getState().user).toBeNull()
  })
})
