import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'

import marcaClaro from '../assets/marca-claro.svg'
import marcaEscuro from '../assets/marca-escuro.svg'

const LINKS = [
  // `/#…` e não `#…`: o mesmo cabeçalho vale em Termos e Privacidade.
  { href: '/#leituras-de-campo', rotulo: 'Campo' },
  { href: '/#territorio', rotulo: 'Território' },
  { href: '/#compromissos', rotulo: 'Compromissos' },
  { href: '/#indice', rotulo: 'Índice' },
]

export function Header() {
  const [aberto, setAberto] = useState(false)
  // Sem botão de tema: telas públicas seguem o sistema (`abre-v2.js`); o botão é só dentro do app.
  const marca = (classe: string) => (
    <>
      <img src={marcaClaro} alt="" className={`${classe} dark:hidden`} />
      <img src={marcaEscuro} alt="" className={`${classe} hidden dark:block`} />
    </>
  )

  useEffect(() => {
    document.body.style.overflow = aberto ? 'hidden' : ''
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [aberto])

  return (
    <>
      <header className="fixed top-0 right-0 left-0 z-50 grid h-[var(--barra)] grid-cols-[1fr_auto] items-center gap-4 border-b border-tinta/10 bg-creme/95 px-4 md:grid-cols-[1fr_auto_1fr] md:px-8 dark:border-white/10 dark:bg-noite/95">
        <a href="/" className="flex items-center gap-2.5 truncate text-sm font-semibold tracking-tight">
          {marca('size-8')}
          <span>HPVISION</span>
          <span className="hidden text-xs font-normal text-tinta/55 lg:inline dark:text-creme/55">· Vacinação contra o HPV</span>
        </a>
        <nav className="hidden items-center gap-7 md:flex" aria-label="Seções">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="mono transition hover:text-enfase">
              {l.rotulo}
            </a>
          ))}
        </nav>
        <div className="flex items-center justify-end gap-3 md:gap-5">
          <a href="/dashboard" className="rounded-lg bg-enfase px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90">
            Dashboard →
          </a>
          <a href="/login" className="hidden rounded-lg border border-tinta/20 px-4 py-2 text-sm font-medium transition hover:bg-tinta/5 sm:inline-flex dark:border-white/20 dark:hover:bg-white/5">
            Entrar
          </a>
          <button
            type="button"
            onClick={() => setAberto(true)}
            className="grid size-10 place-items-center rounded-lg border border-tinta/20 md:hidden dark:border-white/20"
            aria-label="Abrir menu"
            aria-expanded={aberto}
          >
            <svg width="16" height="12" viewBox="0 0 16 12" fill="none" aria-hidden>
              <path d="M0 1h16M0 6h16M0 11h10" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </button>
        </div>
      </header>

      <AnimatePresence>
        {aberto && (
          <motion.div
            className="fixed inset-0 z-[70] flex flex-col bg-creme text-tinta dark:bg-noite dark:text-creme"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
          >
            <div className="flex h-[var(--barra)] items-center justify-between px-4">
              <span className="flex items-center gap-2">
                <img src={marcaEscuro} alt="" className="size-7" />
                <span className="text-sm font-semibold tracking-tight">HPVISION</span>
              </span>
              <button
                type="button"
                onClick={() => setAberto(false)}
                className="grid size-10 place-items-center rounded-lg border border-tinta/15 dark:border-white/15"
                aria-label="Fechar menu"
                autoFocus
              >
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
                  <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </button>
            </div>
            <nav className="flex flex-1 flex-col justify-center gap-2 px-6" aria-label="Seções">
              {LINKS.map((l, i) => (
                <motion.a
                  key={l.href}
                  href={l.href}
                  onClick={() => setAberto(false)}
                  className="flex items-baseline gap-4 rounded-xl px-4 py-3 text-[clamp(1.7rem,7vw,3.25rem)] font-semibold tracking-tight transition-colors hover:bg-tinta/5 dark:hover:bg-white/5"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 * i }}
                >
                  <span className="text-sm font-medium text-tinta/45 dark:text-creme/45">0{i + 1}</span>
                  <span>{l.rotulo}</span>
                </motion.a>
              ))}
              <div className="mt-10 flex flex-wrap gap-3">
                <a href="/dashboard" className="rounded-lg bg-enfase px-5 py-3 font-semibold text-white">Acessar Dashboard</a>
                <a href="/login" className="rounded-lg border border-tinta/20 px-5 py-3 dark:border-white/20">Entrar na plataforma</a>
                <a href="/criar-conta" className="rounded-lg border border-tinta/20 px-5 py-3 dark:border-white/20">Solicitar acesso</a>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
