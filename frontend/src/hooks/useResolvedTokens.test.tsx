import { act, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { useResolvedTokens } from '@/hooks/useResolvedTokens'

/**
 * O defeito que estes testes travam: o mapa ficava um tema ATRASADO.
 *
 * A versão anterior do hook lia as cores quando a `preference` do `themeStore`
 * mudava — e isso acontece ANTES de a classe entrar no `<html>`, porque a troca
 * de tema passa por `startViewTransition`, que só executa a mudança depois de
 * tirar o retrato do antes. O mapa, que recebe as cores já resolvidas, era
 * pintado com o tema que estava saindo.
 *
 * Aqui a prova é feita sem loja nenhuma: quem muda o documento é o teste, e o
 * hook tem de acompanhar. Um hook preso ao estado do React não passaria.
 */
function Sonda() {
  const tokens = useResolvedTokens(['--cor'])
  return <span data-testid="cor">{tokens['--cor']}</span>
}

/* Limpa ANTES, e não depois: depois do teste a sonda ainda está montada, e
   mexer no `<html>` acordaria o observador dela fora do `act`. */
beforeEach(() => {
  document.documentElement.removeAttribute('style')
  document.documentElement.removeAttribute('class')
})

describe('useResolvedTokens', () => {
  it('lê o valor que o documento tem na montagem', () => {
    document.documentElement.style.setProperty('--cor', '#c9d2de')
    render(<Sonda />)
    expect(screen.getByTestId('cor').textContent).toBe('#c9d2de')
  })

  it('acompanha a mudança feita no documento, sem passar pela loja de tema', async () => {
    document.documentElement.style.setProperty('--cor', '#c9d2de')
    render(<Sonda />)

    await act(async () => {
      document.documentElement.style.setProperty('--cor', '#34445c')
      /* O MutationObserver entrega em microtarefa; o `act` assíncrono espera. */
    })

    expect(screen.getByTestId('cor').textContent).toBe('#34445c')
  })

  it('não troca a identidade do objeto quando nada mudou', async () => {
    const vistos: Record<string, string>[] = []
    function Contadora() {
      const tokens = useResolvedTokens(['--cor'])
      vistos.push(tokens)
      return null
    }
    document.documentElement.style.setProperty('--cor', '#c9d2de')
    render(<Contadora />)
    const depoisDaMontagem = vistos.length

    await act(async () => {
      /* Mexe no atributo observado sem mexer no valor: é o que acontece quando
         `applyTheme` reescreve `color-scheme` com o mesmo tema. */
      document.documentElement.classList.add('dark')
    })

    expect(vistos.length).toBe(depoisDaMontagem)
  })
})
