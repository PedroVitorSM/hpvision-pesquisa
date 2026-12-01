import { useEffect, useState } from 'react'

function read(names: string[]): Record<string, string> {
  if (typeof document === 'undefined') return {}
  const styles = getComputedStyle(document.documentElement)
  const result: Record<string, string> = {}
  for (const name of names) {
    result[name] = styles.getPropertyValue(name).trim()
  }
  return result
}

function iguais(a: Record<string, string>, b: Record<string, string>): boolean {
  const chaves = Object.keys(b)
  return chaves.length === Object.keys(a).length && chaves.every((nome) => a[nome] === b[nome])
}

/**
 * Resolve tokens CSS para valores concretos.
 *
 * O Leaflet escreve `fill` direto no elemento e não reavalia `var()` quando o
 * tema troca, então o mapa precisa das cores já resolvidas — e recalculadas a
 * cada mudança de tema, seja pelo seletor da interface ou pelo sistema.
 *
 * ## Quem avisa é o `<html>`, e não a loja de tema
 *
 * A versão anterior escutava `preference` do `themeStore`, e ficava um tema
 * ATRASADA. A ordem é esta, e ela não é acidente:
 *
 *   1. `setPreference` chama `applyTheme`, que chama `startViewTransition(aplicar)`;
 *   2. o navegador SÓ executa `aplicar` depois de tirar o retrato do antes —
 *      ou seja, a classe `dark` ainda não está no `<html>`;
 *   3. `setPreference` então faz `set({ preference })`, o React repinta, este
 *      hook lê `getComputedStyle` — do tema VELHO, que ainda é o que vale;
 *   4. só aí a transição roda `aplicar` e a classe troca. Ninguém relê.
 *
 * O resultado media-se na tela: com a página clara, o mapa saía pintado de
 * `#34445c`, o neutro do tema escuro; com a página escura, de `#c9d2de`. Um
 * borrão da cor errada no meio de uma tela que já tinha trocado — e
 * intermitente, porque bastava outro render qualquer para a leitura cair no
 * instante certo e o mapa parecer curado.
 *
 * A classe no `<html>` não tem esse problema: ela é o próprio fato. Observá-la
 * dá a leitura DEPOIS da troca, em qualquer um dos três caminhos (o seletor, a
 * tela de Configurações, a restauração do servidor) e também na transição
 * circular, onde o `::view-transition-new(root)` é uma camada VIVA — o mapa
 * recolorido no meio do gesto entra recortado pelo círculo, como o resto.
 *
 * Some com isso o ouvinte de `prefers-color-scheme`: quando o sistema muda e a
 * preferência é `system`, quem reage é o `initTheme`, e ele troca a classe.
 * Escutar a mídia aqui seria escutar o mesmo evento duas vezes.
 */
export function useResolvedTokens(names: string[]): Record<string, string> {
  const key = names.join(',')
  const [tokens, setTokens] = useState<Record<string, string>>(() => read(names))

  useEffect(() => {
    const nomes = key.split(',')
    /* Só troca o objeto quando algum VALOR mudou: a identidade nova é o que
       acorda quem depende destes tokens, e acordá-los para reescrever a mesma
       cor é repintar a malha inteira por nada. */
    const update = () => {
      const lidos = read(nomes)
      setTokens((atual) => (iguais(atual, lidos) ? atual : lidos))
    }
    update()

    if (typeof MutationObserver === 'undefined') return
    const observador = new MutationObserver(update)
    observador.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'style'],
    })
    return () => observador.disconnect()
  }, [key])

  return tokens
}
