import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from 'sonner'

import { CookieBanner } from '@/features/legal/components/CookieBanner'
import { reiniciarConsentimentoParaTestes } from '@/features/legal/cookieConsent'
import { privacyService } from '@/services'
import { renderRoutes } from '@/test/render'

vi.mock('@/services', async (importar) => {
  const real = await importar<typeof import('@/services')>()
  return {
    ...real,
    privacyService: {
      consentimento: vi.fn(),
      registrarConsentimento: vi.fn(),
      removerConsentimento: vi.fn(),
    },
  }
})

const consentimento = vi.mocked(privacyService.consentimento)
const registrar = vi.mocked(privacyService.registrarConsentimento)

const SEM_ESCOLHA = { valido: false, consentimento: null }
const COM_ESCOLHA = {
  valido: true,
  consentimento: { versao: 1, confirmadoEm: '2026-11-05T12:00:00.000Z', preferencias: true, metricas: false },
}

function renderizar() {
  return renderRoutes([{ path: '/', element: <CookieBanner /> }], '/')
}
const aviso = () => screen.queryByRole('region', { name: /consentimento de cookies/i })

describe('CookieBanner (consentimento LGPD validado no servidor)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    reiniciarConsentimentoParaTestes()
    window.localStorage.clear()
    consentimento.mockResolvedValue(SEM_ESCOLHA)
    registrar.mockImplementation(async (e) => ({
      ok: true,
      consentimento: { versao: 1, confirmadoEm: '2026-11-05T12:00:00.000Z', ...e },
    }))
  })

  it('mostra o aviso quando o servidor diz que não há escolha válida neste navegador', async () => {
    renderizar()
    expect(await screen.findByRole('region', { name: /consentimento de cookies/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /aceitar todos/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /apenas essenciais/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /personalizar/i })).toBeInTheDocument()
  })

  it('não pisca o aviso enquanto o servidor ainda não respondeu', () => {
    consentimento.mockReturnValue(new Promise(() => {}))
    renderizar()
    expect(aviso()).not.toBeInTheDocument()
  })

  it('não mostra o aviso quando o servidor confirma uma escolha válida', async () => {
    consentimento.mockResolvedValue(COM_ESCOLHA)
    renderizar()
    await waitFor(() => expect(consentimento).toHaveBeenCalled())
    await act(async () => {})
    expect(aviso()).not.toBeInTheDocument()
  })

  it('o espelho local NÃO sustenta a decisão: sem cookie válido no servidor o aviso aparece', async () => {
    window.localStorage.setItem(
      'hpvision.cookie_consent',
      JSON.stringify({ versao: 1, dataConsentimento: '2026-10-30T10:00:00.000Z', preferencias: { essenciais: true, preferencias: true, metricas: true } }),
    )
    renderizar()
    expect(await screen.findByRole('region', { name: /consentimento de cookies/i })).toBeInTheDocument()
  })

  it('aceitar todos grava no servidor, mostra a confirmação uma vez e some', async () => {
    const sucesso = vi.spyOn(toast, 'success')
    renderizar()
    fireEvent.click(await screen.findByRole('button', { name: /aceitar todos/i }))

    await waitFor(() => expect(aviso()).not.toBeInTheDocument())
    expect(registrar).toHaveBeenCalledWith({ preferencias: true, metricas: true })
    expect(sucesso).toHaveBeenCalledTimes(1)
    expect(sucesso).toHaveBeenCalledWith('Cookies confirmados', expect.objectContaining({ description: expect.stringMatching(/Confirmado em/) }))
  })

  it('apenas essenciais envia tudo desligado', async () => {
    renderizar()
    fireEvent.click(await screen.findByRole('button', { name: /apenas essenciais/i }))
    await waitFor(() => expect(aviso()).not.toBeInTheDocument())
    expect(registrar).toHaveBeenCalledWith({ preferencias: false, metricas: false })
  })

  it('se o servidor não confirmar, avisa o erro e o aviso continua na tela', async () => {
    registrar.mockRejectedValue(new Error('rede'))
    const erro = vi.spyOn(toast, 'error')
    renderizar()
    fireEvent.click(await screen.findByRole('button', { name: /aceitar todos/i }))
    await waitFor(() => expect(erro).toHaveBeenCalled())
    expect(aviso()).toBeInTheDocument()
  })

  it('apagar os cookies do navegador faz o aviso voltar ao reabrir a aba', async () => {
    renderizar()
    fireEvent.click(await screen.findByRole('button', { name: /aceitar todos/i }))
    await waitFor(() => expect(aviso()).not.toBeInTheDocument())

    consentimento.mockResolvedValue(SEM_ESCOLHA) // o cookie assinado sumiu
    act(() => {
      window.dispatchEvent(new Event('focus'))
    })
    expect(await screen.findByRole('region', { name: /consentimento de cookies/i })).toBeInTheDocument()
  })

  it('abre o modal de gerenciamento ao clicar em personalizar', async () => {
    renderizar()
    fireEvent.click(await screen.findByRole('button', { name: /personalizar/i }))
    expect(screen.getByText('Preferências de cookies e privacidade')).toBeInTheDocument()
    expect(screen.getByText('Cookies estritamente essenciais')).toBeInTheDocument()
  })
})
