import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'

import { Rotulo } from '../componentes/Revelar'
import { useAberta } from '../abertura'
import { NUMEROS, fmt, resumo } from '../dados'

/* Alterna três leituras baseadas no mesmo recorte de dados. */
const VISTAS = [
  { rotulo: 'Alcance', valor: fmt(resumo.pessoasTotal), texto: `pessoas de 9 a 14 anos vacinadas em ${resumo.ano}` },
  { rotulo: 'Âncora', valor: `${resumo.abaixoDaAncora} UFs`, texto: `abaixo de ${fmt(resumo.ancora, 1)} por mil, uma coorte inteira por ano` },
  { rotulo: 'Pontas', valor: `${resumo.maior.uf} ${fmt(resumo.maior.porMil, 1)}`, texto: `por mil, contra ${resumo.menor.uf} com ${fmt(resumo.menor.porMil, 1)}` },
]

export function Hero() {
  const reduzir = useReducedMotion()
  const [vista, setVista] = useState(0)
  // O título só sobe depois que a tela de abertura sai; antes, entraria escondido.
  const aberta = useAberta()
  const atual = VISTAS[vista]!

  const linha = (texto: string, atraso: number, contorno = false) => (
    <span className="block overflow-hidden pb-[0.06em]">
      <motion.span
        className={`block ${contorno ? 'contorno' : ''}`}
        initial={reduzir ? false : { y: '105%' }}
        animate={aberta || reduzir ? { y: '0%' } : { y: '105%' }}
        transition={{ duration: 1.1, delay: atraso, ease: [0.16, 1, 0.3, 1] }}
      >
        {texto}
      </motion.span>
    </span>
  )

  return (
    <section className="relative grid min-h-[100svh] gap-2 p-2 pt-[calc(var(--barra)+0.5rem)] md:grid-cols-[minmax(0,34%)_minmax(0,1fr)]" aria-label="Apresentação">
      <div className="relative z-10 flex flex-col gap-10 px-3 pt-8 pb-4 md:gap-[12vh] md:px-6 md:pt-[9vh]">
        <Rotulo>
          HPVISION / Atlas da vacinação HPV
          <br />9 a 14 anos · {fmt(NUMEROS.municipios)} municípios
        </Rotulo>

        <div>
          <h1 className="text-[clamp(3.5rem,7.8vw,7rem)] font-semibold leading-[0.98] tracking-[-0.065em] md:-mr-[18%]">
            <span className="sr-only">HPVISION — onde a vacinação contra o HPV precisa chegar.</span>
            <span aria-hidden>
              {linha('Onde', 0.1)}
              {linha('vacinar.', 0.25)}
            </span>
          </h1>
          <motion.div initial={reduzir ? false : { opacity: 0, y: 16 }} animate={aberta || reduzir ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }} transition={{ delay: 0.5, duration: 0.8 }}>
            <p className="mt-8 max-w-[22rem] text-[0.98rem] leading-relaxed text-tinta/75 dark:text-creme/75">
              Dados de vacinação contra o HPV para orientar prioridades, comparar territórios e acompanhar o que mudou.
            </p>
            <div className="mt-7 flex flex-wrap gap-2.5">
              <a href="/dashboard" className="group flex items-center gap-2 rounded-lg bg-enfase px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90">
                Acessar Dashboard <span className="transition group-hover:translate-x-1" aria-hidden>→</span>
              </a>
              <a href="/login" className="group flex items-center gap-2 rounded-lg bg-tinta px-5 py-3 text-sm font-semibold text-creme transition hover:bg-marinho dark:bg-creme dark:text-tinta dark:hover:bg-suave">
                Entrar na plataforma
              </a>
              <a href="/criar-conta" className="rounded-lg border border-tinta/20 px-5 py-3 text-sm transition hover:bg-tinta/5 dark:border-creme/20 dark:hover:bg-white/5">
                Solicitar acesso
              </a>
            </div>
          </motion.div>
        </div>
      </div>

      <div className="painel relative min-h-[62svh] bg-surface-alt md:min-h-0">
        <span
          className="pointer-events-none absolute top-1/2 -left-[0.06em] -translate-y-[52%] text-[40vw] font-semibold tracking-[-0.08em] text-tinta/5 dark:text-white/5"
          aria-hidden
        >
          {String(resumo.ano).slice(2)}
        </span>
        <img
          src="/fotos/hero-recorte.webp"
          srcSet="/fotos/hero-recorte.webp 2048w, /fotos/hero-recorte-4k.webp 4096w"
          sizes="(min-width: 48rem) 178vh, 110vh"
          alt="Menina de camiseta branca, de pé num campo aberto"
          className="absolute inset-0 h-full w-full object-cover object-[50%_22%]"
          fetchPriority="high"
        />
        <span className="absolute top-4 left-4 rounded-lg border border-white/30 bg-tinta/75 px-3 py-1.5 text-xs font-medium text-white">PNI · RNDS / {resumo.ano}</span>
        <span className="absolute top-4 right-4 hidden rounded-lg border border-white/30 bg-tinta/75 px-3 py-1.5 text-xs font-medium text-white sm:block">
          Intensidade do ano / por mil
        </span>

        <div className="absolute right-3 bottom-3 left-3 flex flex-col gap-2 sm:left-auto sm:w-[26rem]">
          <AnimatePresence mode="wait">
            <motion.p
              key={atual.rotulo}
              className="rounded-xl border border-tinta/10 bg-creme/95 px-4 py-3 text-tinta dark:border-white/10 dark:bg-noite-2/95 dark:text-creme"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              aria-live="polite"
            >
              <span className="block text-3xl font-semibold tracking-tight tabular-nums">{atual.valor}</span>
              <span className="mono text-tinta/65 dark:text-creme/65">{atual.texto} · não é cobertura acumulada</span>
            </motion.p>
          </AnimatePresence>
          <div className="flex gap-1 rounded-xl border border-tinta/15 bg-creme/95 p-1 text-tinta dark:border-white/15 dark:bg-noite-2/95 dark:text-creme" role="group" aria-label={`Leituras de ${resumo.ano}`}>
            <span className="mono hidden self-center px-3 text-tinta/55 sm:inline dark:text-creme/55">Ver /</span>
            {VISTAS.map((v, i) => (
              <button
                key={v.rotulo}
                type="button"
                aria-pressed={i === vista}
                onClick={() => setVista(i)}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium transition ${i === vista ? 'bg-tinta text-creme dark:bg-creme dark:text-tinta' : 'hover:bg-tinta/10 dark:hover:bg-white/10'}`}
              >
                <span className="opacity-50">0{i + 1}</span> {v.rotulo}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
