import { Logo } from '@/components/layout/Logo'

/**
 * Fecha a tela de acesso e volta ao site.
 *
 * Dentro da landing (iframe) só avisa a página de fora, que fecha a sobreposição
 * sem recarregar nada. Aberta direto, vai para a página inicial.
 */
export function voltarAoSite() {
  if (window.parent !== window) {
    window.parent.postMessage({ type: 'hpv-fechar-login' }, window.location.origin)
    return
  }
  window.location.assign('/')
}

export function CabecalhoDeAcesso() {
  return (
    <header className="flex items-center gap-4 px-6 pt-6 sm:px-10">
      <Logo simboloClassName="size-7" nomeClassName="text-h3" />
    </header>
  )
}
