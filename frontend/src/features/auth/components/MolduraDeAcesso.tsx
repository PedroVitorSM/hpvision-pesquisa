import { Hint } from '@/components/ui/tooltip'
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react'

import { X } from 'lucide-react'

import { Link } from '@/components/ui/link'
import { CabecalhoDeAcesso, voltarAoSite } from '@/features/auth/components/CabecalhoDeAcesso'
import { PainelDeImagem } from '@/features/auth/components/PainelDeImagem'

interface MolduraDeAcessoProps {
  children: ReactNode
  imagens: readonly string[]
  imagem: string
  frase: string
  /** Login concluído: a coluna do formulário some antes de abrir o painel. */
  saindo?: boolean
}

/**
 * A página de acesso: coluna do formulário à esquerda e a foto à direita (só no
 * computador). Página inteira, sem modal sobre o site. Esc volta ao site, como
 * o botão do topo — exceto com lista, menu ou diálogo abertos, que o Esc só fecha.
 *
 * Aberta dentro da landing (sobreposição), o fundo é transparente: a landing de
 * trás já aparece, e não se carrega uma segunda cópia dela.
 */
export function MolduraDeAcesso({
  children,
  imagens,
  imagem,
  frase,
  saindo = false,
}: MolduraDeAcessoProps) {
  const enquadrado = window.parent !== window
  const [fundoPronto, setFundoPronto] = useState(false)

  /*
   * Antes da primeira pintura, não depois: dentro da landing o quadro começa
   * transparente para ela aparecer atrás. Feito num `useEffect`, o primeiro
   * desenho ainda saía com o fundo claro do app — era a piscada branca que
   * aparecia entre clicar em "Entrar" e o cartão surgir.
   */
  useLayoutEffect(() => {
    if (!enquadrado) return
    const { documentElement, body } = document
    const anterior = { html: documentElement.style.background, corpo: body.style.background }
    documentElement.style.background = 'transparent'
    body.style.background = 'transparent'
    return () => {
      documentElement.style.background = anterior.html
      body.style.background = anterior.corpo
    }
  }, [enquadrado])

  /*
   * Avisa a página de fora que o quadro já desenhou.
   *
   * A sobreposição só revela o iframe depois deste recado: até aqui ela mostra
   * o véu e o indicador de carregamento. Espera as fontes (com um teto, para
   * uma fonte lenta não segurar a abertura) e dois quadros de animação, que é
   * quando o React já pintou o cartão. Sem isso o quadro era exibido no
   * instante em que era criado, antes de o app existir, e o que se via era um
   * retângulo branco piscando.
   */
  useEffect(() => {
    if (!enquadrado) return
    let cancelado = false
    let quadro = 0
    let limite = 0
    let avisou = false

    const avisar = () => {
      if (cancelado || avisou) return
      avisou = true
      window.parent.postMessage({ type: 'hpv-login-pronto' }, window.location.origin)
    }
    const aposPintura = () => {
      if (cancelado || avisou) return
      quadro = window.requestAnimationFrame(() => {
        quadro = window.requestAnimationFrame(avisar)
      })
    }

    const fontes = document.fonts?.ready
    if (fontes) {
      limite = window.setTimeout(aposPintura, 600)
      void fontes.then(aposPintura)
    } else {
      aposPintura()
    }

    return () => {
      cancelado = true
      window.clearTimeout(limite)
      window.cancelAnimationFrame(quadro)
    }
  }, [enquadrado])

  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape' || evento.defaultPrevented) return
      /* Em captura, antes do Radix: ESC com a lista de cargos aberta só fecha a lista. */
      const ativo = document.activeElement
      if (
        ativo instanceof HTMLElement &&
        ativo.closest('[role="listbox"],[role="menu"],[role="dialog"]')
      )
        return
      voltarAoSite()
    }
    window.addEventListener('keydown', aoTeclar, true)
    return () => window.removeEventListener('keydown', aoTeclar, true)
  }, [])

  return (
    <div
      className={`text-foreground relative grid min-h-dvh place-items-center overflow-hidden p-3 sm:p-6 ${enquadrado ? 'bg-transparent' : 'bg-surface'}`}
    >
      {enquadrado ? null : (
        <>
          {/* Fundo: a landing ao vivo, atrás do cartão. Aparece só depois de carregada. */}
          <iframe
            src="/"
            title="Página inicial do HPVISION (fundo)"
            aria-hidden="true"
            tabIndex={-1}
            onLoad={() => setFundoPronto(true)}
            className={`pointer-events-none absolute inset-0 h-full w-full border-0 transition-opacity duration-500 ${fundoPronto ? 'opacity-100' : 'opacity-0'}`}
          />
          <div aria-hidden="true" className="absolute inset-0 bg-black/20" />
        </>
      )}

      <div className="shadow-raised border-border bg-surface relative z-10 flex w-full max-w-[940px] flex-col overflow-hidden rounded-2xl border lg:grid lg:min-h-[560px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <Hint content="Fechar (Esc)">
          <button
            type="button"
            onClick={voltarAoSite}
            aria-label="Fechar e voltar ao site"
            className="text-foreground-secondary hover:text-foreground hover:bg-surface-alt focus-visible:ring-ring absolute top-4 right-4 z-20 inline-flex size-9 items-center justify-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </Hint>
        <div className="flex flex-col">
          <CabecalhoDeAcesso />
          <main
            className={`flex flex-1 items-center justify-center px-6 py-8 transition-opacity duration-300 sm:px-10 ${saindo ? 'opacity-0' : 'opacity-100'}`}
          >
            <div className="w-full max-w-[380px]">{children}</div>
          </main>
          <footer className="text-foreground-muted flex flex-wrap items-center gap-x-4 gap-y-1 px-6 pb-6 text-xs sm:px-10">
            <span>Acesso restrito a equipes autorizadas.</span>
            <Link to="/termos" className="hover:text-foreground underline-offset-4 hover:underline">
              Termos
            </Link>
            <Link
              to="/privacidade"
              className="hover:text-foreground underline-offset-4 hover:underline"
            >
              Privacidade
            </Link>
          </footer>
        </div>
        <PainelDeImagem imagens={imagens} atual={imagem} frase={frase} />
      </div>
    </div>
  )
}
