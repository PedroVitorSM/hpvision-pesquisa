import { useEffect, useRef } from 'react'

/**
 * Ao mudar a página de uma lista, sobe até o início da tabela.
 *
 * Quem pagina pelo botão no rodapé da tabela fica com a tela parada no fim; sem
 * isto, a nova página aparece lá embaixo e a pessoa precisa rolar de volta.
 * Pula a primeira renderização (entrar na tela não é trocar de página). Sem
 * tabela na tela (o cartão do celular), volta ao topo do conteúdo.
 */
export function useRolarAoMudar(pagina: unknown) {
  const primeira = useRef(true)

  useEffect(() => {
    if (primeira.current) {
      primeira.current = false
      return
    }
    const tabela = document.querySelector(
      '#conteudo-principal [data-slot="table-container"]',
    )?.parentElement
    const alvo = tabela ?? document.getElementById('conteudo-principal')
    alvo?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [pagina])
}
