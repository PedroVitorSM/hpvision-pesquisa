import { fireEvent, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ehCamadaDoTopo,
  empilharCamada,
  fecharCamadaDoTopo,
  limparPilhaDeCamadas,
  useLayer,
} from '@/hooks/useLayerStack'

describe('useLayerStack', () => {
  beforeEach(() => {
    limparPilhaDeCamadas()
  })

  it('empilha e fecha estritamente a camada do topo (LIFO)', () => {
    const fechar1 = vi.fn()
    const fechar2 = vi.fn()

    empilharCamada('camada_1', fechar1)
    empilharCamada('camada_2', fechar2)

    expect(ehCamadaDoTopo('camada_2')).toBe(true)
    expect(ehCamadaDoTopo('camada_1')).toBe(false)

    // Fecha o topo: camada 2
    expect(fecharCamadaDoTopo()).toBe(true)
    expect(fechar2).toHaveBeenCalledOnce()
    expect(fechar1).not.toHaveBeenCalled()

    // Agora camada 1 é o novo topo
    expect(ehCamadaDoTopo('camada_1')).toBe(true)

    // Fecha o novo topo: camada 1
    expect(fecharCamadaDoTopo()).toBe(true)
    expect(fechar1).toHaveBeenCalledOnce()

    // Pilha vazia
    expect(fecharCamadaDoTopo()).toBe(false)
  })

  it('hook useLayer gerencia empilhamento com o ciclo de vida do componente', () => {
    const fecharA = vi.fn()
    const fecharB = vi.fn()

    renderHook(({ ativo }) => useLayer(ativo, fecharA, 'nivel_A'), {
      initialProps: { ativo: true },
    })

    expect(ehCamadaDoTopo('nivel_A')).toBe(true)

    const { unmount: unmountB } = renderHook(({ ativo }) => useLayer(ativo, fecharB, 'nivel_B'), {
      initialProps: { ativo: true },
    })

    expect(ehCamadaDoTopo('nivel_B')).toBe(true)

    // Dispara tecla Escape no window
    fireEvent.keyDown(window, { key: 'Escape' })

    expect(fecharB).toHaveBeenCalledOnce()
    expect(fecharA).not.toHaveBeenCalled()

    // Simula desmontagem do B
    unmountB()
    expect(ehCamadaDoTopo('nivel_A')).toBe(true)

    // Próximo Escape fecha o A
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(fecharA).toHaveBeenCalledOnce()
  })
})
