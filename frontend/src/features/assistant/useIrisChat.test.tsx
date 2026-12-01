import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useIrisChat } from '@/features/assistant/useIrisChat'
import { assistantService } from '@/services'

import type { ChatMessage, EventoDaIris } from '@/features/assistant/types'

describe('useIrisChat', () => {
  it('não apaga a resposta quando a cópia do servidor chega no meio do fluxo', async () => {
    let liberar!: () => void
    const pausa = new Promise<void>((resolver) => {
      liberar = resolver
    })
    vi.spyOn(assistantService, 'ask').mockImplementation(
      async function* (): AsyncGenerator<EventoDaIris> {
        yield { tipo: 'etapa', rotulo: 'Lendo o panorama · Brasil, 2025' }
        yield { tipo: 'texto', texto: 'Cobertura de **76,2%**.' }
        await pausa
      },
    )

    const { result, rerender } = renderHook(
      ({ inicial, id }: { inicial?: ChatMessage[]; id?: string }) => useIrisChat(inicial, id),
      { initialProps: {} as { inicial?: ChatMessage[]; id?: string } },
    )

    let envio!: Promise<void>
    act(() => {
      envio = result.current.send({ question: 'Panorama?' })
    })

    /* A página abre a conversa criada e o servidor devolve só a pergunta. */
    rerender({
      id: 'conversa-1',
      inicial: [
        { id: 'u1', role: 'user', content: 'Panorama?', createdAt: new Date().toISOString() },
      ],
    })

    await act(async () => {
      liberar()
      await envio
    })

    const resposta = result.current.messages.at(-1)
    expect(resposta?.role).toBe('assistant')
    expect(resposta?.content).toBe('Cobertura de **76,2%**.')
    expect(resposta?.etapas).toEqual(['Lendo o panorama · Brasil, 2025'])
    expect(resposta?.streaming).toBe(false)
  })
})
