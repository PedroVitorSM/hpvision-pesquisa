import { motion } from 'motion/react'
import { useEffect, useState, type MouseEvent } from 'react'

import { Par, Revelar, Rotulo } from './componentes/Revelar'
import privacidade from './legal/privacidade.json'
import termos from './legal/termos.json'
import { Header } from './secoes/Header'
import { Rodape } from './secoes/Rodape'

/*
 * Termos de uso e Política de privacidade com o visual da landing.
 *
 * O texto é o do app, copiado como estava (`src/legal/*.json`, extraído das
 * páginas renderizadas), inclusive as marcas "[a preencher: …]": dado jurídico
 * que falta não se inventa. O HTML é nosso e estático, por isso vai direto.
 */
const DOCUMENTOS = {
  termos: { ...termos, par: ['Termos', 'de uso.'], outro: { href: '/privacidade', rotulo: 'Política de privacidade' } },
  privacidade: { ...privacidade, par: ['Privacidade', 'e dados.'], outro: { href: '/termos', rotulo: 'Termos de uso' } },
} as const

export type Pagina = keyof typeof DOCUMENTOS

/** Volta para a página anterior do próprio site; quem chegou direto vai para o início. */
function voltar(e: MouseEvent<HTMLAnchorElement>) {
  const veioDoSite = document.referrer.startsWith(location.origin) && history.length > 1
  if (!veioDoSite) return
  e.preventDefault()
  history.back()
}

export function Legal({ pagina }: { pagina: Pagina }) {
  const doc = DOCUMENTOS[pagina]
  const [ativa, setAtiva] = useState<string>(doc.secoes[0]?.id ?? '')

  // A seção ativa é a última cujo topo já passou de 35% da tela; no fim da página, a última.
  useEffect(() => {
    let quadro = 0
    const medir = () => {
      quadro = 0
      const fim = innerHeight + scrollY >= document.documentElement.scrollHeight - 4
      let atual = doc.secoes[0]?.id ?? ''
      for (const s of doc.secoes) {
        const el = document.getElementById(s.id)
        if (el && el.getBoundingClientRect().top <= innerHeight * 0.35) atual = s.id
      }
      setAtiva(fim ? (doc.secoes.at(-1)?.id ?? atual) : atual)
    }
    const aoRolar = () => {
      if (!quadro) quadro = requestAnimationFrame(medir)
    }
    medir()
    addEventListener('scroll', aoRolar, { passive: true })
    return () => {
      removeEventListener('scroll', aoRolar)
      cancelAnimationFrame(quadro)
    }
  }, [doc])

  return (
    <>
      <a href="#documento" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[80] focus:rounded-full focus:bg-tinta focus:px-4 focus:py-2 focus:text-creme">
        Pular para o texto
      </a>
      <Header />
      <div className="ml-[var(--trilho)]">
        <main>
          <section className="p-2 pt-[calc(var(--barra)+0.5rem)]">
            <div className="painel grao relative border border-tinta/10 bg-white/60 px-5 py-14 sm:px-10 md:py-[10vh] dark:border-white/10 dark:bg-noite-2">
              <a
                href="/"
                onClick={voltar}
                className="mono group mb-10 inline-flex items-center gap-3 rounded-full border border-tinta/15 py-1.5 pr-4 pl-1.5 transition hover:border-tinta dark:border-white/15 dark:hover:border-creme"
              >
                <span className="grid size-8 place-items-center rounded-full bg-tinta text-creme transition group-hover:-translate-x-0.5 dark:bg-creme dark:text-tinta" aria-hidden>
                  ←
                </span>
                Voltar
              </a>
              <Revelar>
                <Rotulo className="text-tinta/60 dark:text-creme/60">Documentos / {doc.titulo}</Rotulo>
                <Par como="h1" linhas={[...doc.par]} className="mt-8 text-[clamp(3.2rem,9vw,9rem)]" />
                <div className="mt-10 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
                  <p className="max-w-xl text-lg leading-relaxed text-tinta/75 dark:text-creme/75">{doc.cabecalho[1]}</p>
                  <p className="mono rounded-full border border-tinta/20 px-4 py-2 text-tinta/70 dark:border-white/20 dark:text-creme/70">{doc.cabecalho[0]}</p>
                </div>
              </Revelar>
            </div>
          </section>

          <section className="grid gap-2 p-2 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
            <nav
              aria-label="Seções do documento"
              className="painel h-max border border-tinta/10 bg-white/60 p-5 lg:sticky lg:top-[calc(var(--barra)+0.5rem)] dark:border-white/10 dark:bg-noite-2"
            >
              <p className="mono mb-4 text-tinta/55 dark:text-creme/55">Neste documento</p>
              {/* A linha de seleção: um traço que desliza pela borda até a seção ativa. */}
              <ol className="border-l border-tinta/10 dark:border-white/10">
                {doc.secoes.map((s, i) => {
                  const atual = ativa === s.id
                  return (
                    <li key={s.id} className="relative">
                      {atual && (
                        <motion.span
                          layoutId="linha-da-secao"
                          className="absolute inset-y-1 -left-px w-0.5 rounded-full bg-enfase"
                          transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                          aria-hidden
                        />
                      )}
                      <a
                        href={`#${s.id}`}
                        aria-current={atual ? 'true' : undefined}
                        className={`flex items-baseline gap-3 py-2 pr-2 pl-4 text-sm transition-colors ${
                          atual ? 'font-semibold text-tinta dark:text-creme' : 'text-tinta/60 hover:text-tinta dark:text-creme/60 dark:hover:text-creme'
                        }`}
                      >
                        <span className={`mono shrink-0 ${atual ? 'text-enfase' : 'opacity-60'}`}>{String(i + 1).padStart(2, '0')}</span>
                        <span className="leading-snug">{s.titulo.replace(/^\d+\.\s*/, '')}</span>
                      </a>
                    </li>
                  )
                })}
              </ol>
              <a
                href={doc.outro.href}
                className="mono mt-5 flex items-center justify-between rounded-full border border-tinta/20 px-4 py-2.5 transition hover:border-tinta dark:border-white/20 dark:hover:border-creme"
              >
                {doc.outro.rotulo} <span aria-hidden>↗</span>
              </a>
            </nav>

            <article
              id="documento"
              className="documento painel scroll-mt-[var(--barra)] border border-tinta/10 bg-white px-5 py-10 sm:px-12 sm:py-14 dark:border-white/10 dark:bg-noite-2"
              dangerouslySetInnerHTML={{ __html: doc.html }}
            />
          </section>
        </main>
        <Rodape compacto />
      </div>
    </>
  )
}
