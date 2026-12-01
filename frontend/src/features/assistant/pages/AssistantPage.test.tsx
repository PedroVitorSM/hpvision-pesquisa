import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { assistantBackend } from '@/features/assistant/api/assistantBackend'
import { AssistantPage } from '@/features/assistant/pages/AssistantPage'
import { assistantService } from '@/services'
import { ApiError } from '@/services/apiClient'
import { renderRoutes } from '@/test/render'

function renderizar() {
  return renderRoutes([{ path: '/iris', element: <AssistantPage /> }], '/iris')
}

beforeEach(() => {
  vi.restoreAllMocks()
  /* O jsdom não rola: a conversa desce até a última fala. */
  Element.prototype.scrollIntoView = vi.fn()
  vi.spyOn(assistantService, 'disponivel').mockResolvedValue(true)
  vi.spyOn(assistantService, 'transcricaoDisponivel').mockResolvedValue(false)
  vi.spyOn(assistantService, 'conversations').mockResolvedValue([])
  vi.spyOn(assistantBackend, 'models').mockResolvedValue([
    { id: 'nvidia/mistralai/mistral-large-4-1t-a52b', nome: 'NVIDIA', caso: '', recomendado: true } as never,
  ])
})

describe('AssistantPage', () => {
  it('mostra o convite e a caixa de pergunta quando há quem responda', async () => {
    renderizar()
    expect(await screen.findByText('Como posso ajudar?')).toBeInTheDocument()
    expect(screen.queryByText('Onde agir')).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Mensagem para a Nira' })).toBeInTheDocument()
  })

  it('503 do servidor troca a caixa de pergunta pelo aviso de "sem motor"', async () => {
    vi.spyOn(assistantService, 'ask').mockImplementation(async function* () {
      throw new ApiError('Nenhum motor credenciado.', 503, 'motor-nao-credenciado')
    })
    renderizar()

    const campo = await screen.findByRole('textbox', { name: 'Mensagem para a Nira' })
    fireEvent.change(campo, { target: { value: 'Panorama?' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pergunta para a Nira' }))

    expect(await screen.findByRole('heading', { name: /sem motor/i })).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Mensagem para a Nira' })).not.toBeInTheDocument()
  })

  it('apagar a conversa sai pelo menu lateral', async () => {
    const ID = '11111111-1111-4111-8111-111111111111'
    const PERGUNTA = '22222222-2222-4222-8222-222222222222'
    const RESPOSTA = '33333333-3333-4333-8333-333333333333'
    vi.spyOn(assistantService, 'conversations').mockResolvedValue([
      {
        id: ID,
        title: 'Qual a cobertura?',
        updatedAt: '2026-10-29T10:00:01Z',
        modelo: 'nvidia/mistralai/mistral-large-4-1t-a52b',
      } as never,
    ])
    vi.spyOn(assistantService, 'conversation').mockImplementation(async () => ({
      id: ID,
      title: 'Qual a cobertura?',
      updatedAt: '2026-10-29T10:00:01Z',
      messages: [
        {
          id: PERGUNTA,
          role: 'user' as const,
          content: 'Qual a cobertura?',
          createdAt: '2026-10-29T10:00:00Z',
        },
        {
          id: RESPOSTA,
          role: 'assistant' as const,
          content: 'Cobertura de 80%.',
          createdAt: '2026-10-29T10:00:01Z',
          motor: { tipo: 'ia' as const, modelo: 'nvidia/mistralai/mistral-large-4-1t-a52b' },
        },
      ],
    }))
    const apagarConversa = vi
      .spyOn(assistantService, 'apagarConversa')
      .mockResolvedValue({ ok: true } as never)

    renderRoutes([{ path: '/iris/:conversationId', element: <AssistantPage /> }], '/iris/' + ID)
    expect(await screen.findByText('Cobertura de 80%.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Abrir o menu' }))
    fireEvent.click(
      await screen.findByRole('button', { name: 'Apagar a conversa Qual a cobertura?' }),
    )
    expect(await screen.findByText('Apagar esta conversa?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))

    await vi.waitFor(() => expect(apagarConversa).toHaveBeenCalledWith(ID))
  })

  it('não oferece apagar mensagem dentro da resposta da Nira', async () => {
    const ID = '11111111-1111-4111-8111-111111111111'
    const RESPOSTA = '33333333-3333-4333-8333-333333333333'
    vi.spyOn(assistantService, 'conversations').mockResolvedValue([])
    vi.spyOn(assistantService, 'conversation').mockImplementation(async () => ({
      id: ID,
      title: 'Qual a cobertura?',
      updatedAt: '2026-10-29T10:00:01Z',
      messages: [
        {
          id: RESPOSTA,
          role: 'assistant' as const,
          content: 'Cobertura de 80%.',
          createdAt: '2026-10-29T10:00:01Z',
          motor: { tipo: 'ia' as const, modelo: 'nvidia/mistralai/mistral-large-4-1t-a52b' },
        },
      ],
    }))
    renderRoutes([{ path: '/iris/:conversationId', element: <AssistantPage /> }], '/iris/' + ID)
    expect(await screen.findByText('Cobertura de 80%.')).toBeInTheDocument()

    /* Apagar não fica dentro da resposta: apagar é da conversa, no histórico. */
    expect(screen.queryByRole('button', { name: 'Apagar resposta' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Apagar mensagem' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copiar resposta' })).toBeInTheDocument()
  })

  it('o servidor dizendo "indisponível" já abre sem a caixa de pergunta', async () => {
    vi.spyOn(assistantService, 'disponivel').mockResolvedValue(false)
    renderizar()
    expect(await screen.findByRole('heading', { name: /sem motor/i })).toBeInTheDocument()
  })
})
