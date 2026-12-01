import { BannerDeCookies } from './componentes/BannerDeCookies'
import { Compromissos } from './secoes/Compromissos'
import { Galeria } from './secoes/Galeria'
import { Header } from './secoes/Header'
import { Hero } from './secoes/Hero'
import { LeiaTerritorio } from './secoes/LeiaTerritorio'
import { Leituras } from './secoes/Leituras'
import { Rodape } from './secoes/Rodape'

export function App() {
  return (
    <>
      <a href="#leituras-de-campo" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[80] focus:rounded-full focus:bg-tinta focus:px-4 focus:py-2 focus:text-creme">
        Pular para o conteúdo
      </a>
      <Header />
      <div id="conteudo">
        <main>
          <Hero />
          <Galeria />
          <LeiaTerritorio />
          <Compromissos />
          <Leituras />
        </main>
        <Rodape />
      </div>
      <BannerDeCookies />
      {/* Sem modal de acesso próprio: "Entrar", "Solicitar acesso" e "Esqueci a
          senha" levam ao login do app (/login, /criar-conta, /esqueci-a-senha),
          que flutua sobre a imagem deste site — um login só, para as mudanças
          valerem em todo lugar. O modal antigo está em HPVISION-arquivo. */}
    </>
  )
}
