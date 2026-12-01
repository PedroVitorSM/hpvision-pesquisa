import { Anchor } from '@/components/ui/link'
import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowUp } from 'lucide-react'
import type { ReactNode } from 'react'

import { Logo } from '@/components/layout/Logo'
import { Link } from '@/components/ui/link'
import { cn } from '@/utils/cn'

export interface SecaoDoDocumento {
  id: string
  titulo: string
}

interface LegalLayoutProps {
  titulo: string
  resumo: string
  /** Data de vigência, no formato `AAAA-MM-DD`. */
  vigenciaEm: string
  secoes: SecaoDoDocumento[]
  children: ReactNode
}

/**
 * Moldura das páginas legais — `Xg` do gabarito.
 *
 * Cabeçalho fixo com as duas páginas irmãs, índice lateral que acompanha a
 * leitura pelo `IntersectionObserver` e corpo estilizado por descendência
 * (`[&_h2]`, `[&_p]`…) — o conteúdo entra como seções simples e o resto é
 * daqui.
 */
export function LegalLayout({ titulo, resumo, vigenciaEm, secoes, children }: LegalLayoutProps) {
  const [ativa, setAtiva] = useState<string | null>(secoes[0]?.id ?? null)

  useEffect(() => {
    const alvos = secoes
      .map((secao) => document.getElementById(secao.id))
      .filter((alvo) => alvo !== null)
    if (alvos.length === 0) return

    const observador = new IntersectionObserver(
      (entradas) => {
        const visiveis = entradas.filter((entrada) => entrada.isIntersecting)
        if (visiveis.length === 0) return
        const topo = visiveis.reduce((maisProxima, entrada) =>
          entrada.boundingClientRect.top < maisProxima.boundingClientRect.top
            ? entrada
            : maisProxima,
        )
        setAtiva(topo.target.id)
      },
      { rootMargin: '0px 0px -40% 0px', threshold: 0 },
    )

    for (const alvo of alvos) observador.observe(alvo)
    return () => observador.disconnect()
  }, [secoes])

  const vigencia = new Date(vigenciaEm).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="bg-background text-foreground min-h-dvh">
      <header className="border-border bg-surface sticky top-0 z-30 border-b">
        <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-x-3 gap-y-2 px-5 py-4 sm:gap-x-4 sm:px-8 lg:px-12">
          <Link to="/" aria-label="Início do HPVISION">
            <Logo className="h-6" />
          </Link>
          <nav className="flex items-center gap-4 sm:gap-5">
            <Link
              to="/termos"
              className={cn(
                'text-small transition-colors',
                titulo.startsWith('Termos')
                  ? 'text-foreground font-semibold'
                  : 'text-foreground-secondary hover:text-foreground',
              )}
            >
              Termos
            </Link>
            <Link
              to="/privacidade"
              className={cn(
                'text-small transition-colors',
                titulo.startsWith('Política')
                  ? 'text-foreground font-semibold'
                  : 'text-foreground-secondary hover:text-foreground',
              )}
            >
              Privacidade
            </Link>
            <Link
              to="/"
              className="text-body-sm text-foreground-secondary hover:text-foreground hidden items-center gap-1.5 transition-colors sm:inline-flex"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Voltar
            </Link>
          </nav>
        </div>
      </header>

      <div className="border-border/70 border-b">
        <div className="mx-auto w-full max-w-[1600px] px-5 py-14 sm:px-8 sm:py-20 lg:px-12">
          <p className="label-caps text-micro text-foreground-muted">
            Documento em vigor desde {vigencia}
          </p>
          <h1 className="font-display mt-4 text-[clamp(2.25rem,6vw,4.5rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-balance">
            {titulo}
          </h1>
          <p className="text-body text-foreground-secondary mt-6 max-w-[52ch] leading-relaxed">
            {resumo}
          </p>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1600px] px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 gap-10 py-12 lg:grid-cols-[minmax(200px,260px)_minmax(0,1fr)] lg:gap-16 lg:py-16">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <details className="group lg:open" open>
              <summary className="label-caps text-micro text-foreground-muted cursor-pointer list-none py-2 lg:pointer-events-none lg:py-0">
                Nesta página
              </summary>
              <nav aria-label="Seções do documento" className="mt-3">
                <ul className="border-border/70 space-y-0.5 border-l">
                  {secoes.map((secao, indice) => (
                    <li key={secao.id}>
                      <Anchor
                        href={`#${secao.id}`}
                        aria-current={ativa === secao.id ? 'true' : undefined}
                        className={cn(
                          'group/item -ml-px flex items-baseline gap-2.5 border-l-2 py-1.5 pr-2 pl-4 transition-colors',
                          ativa === secao.id
                            ? 'border-primary text-foreground font-medium'
                            : 'text-foreground-secondary hover:text-foreground border-transparent',
                        )}
                      >
                        <span className="text-micro text-foreground-muted tabular-nums">
                          {String(indice + 1).padStart(2, '0')}
                        </span>
                        <span className="text-small leading-snug text-pretty">{secao.titulo}</span>
                      </Anchor>
                    </li>
                  ))}
                </ul>
              </nav>
            </details>
          </aside>

          <article
            className={cn(
              'min-w-0',
              '[&_section]:scroll-mt-24 [&_section+section]:mt-10 sm:[&_section+section]:mt-12 lg:[&_section+section]:mt-14',
              '[&_h2]:font-display [&_h2]:text-h2 [&_h2]:mb-4 [&_h2]:font-semibold [&_h2]:tracking-[-0.02em] [&_h2]:text-balance',
              '[&_p]:text-body [&_p]:text-foreground-secondary [&_p]:max-w-[68ch] [&_p]:leading-[1.75]',
              '[&_p+p]:mt-4',
              '[&_strong]:text-foreground [&_strong]:font-semibold',
              '[&_a]:text-primary [&_a]:decoration-primary/40 hover:[&_a]:decoration-primary [&_a]:underline [&_a]:underline-offset-4',
              '[&_ul]:mt-4 [&_ul]:max-w-[68ch] [&_ul]:space-y-3',
              '[&_li]:text-body [&_li]:text-foreground-secondary [&_li]:relative [&_li]:pl-6 [&_li]:leading-[1.7]',
              '[&_li]:before:bg-border-strong [&_li]:before:absolute [&_li]:before:top-[0.7em] [&_li]:before:left-1 [&_li]:before:size-1.5 [&_li]:before:rounded-full [&_li]:before:content-[""]',
            )}
          >
            {children}
          </article>
        </div>
      </div>

      <footer className="border-border/70 border-t">
        <div className="text-micro text-foreground-muted mx-auto flex w-full max-w-[1600px] flex-wrap items-center gap-x-6 gap-y-3 px-5 py-10 sm:px-8 lg:px-12">
          <Link to="/termos" className="hover:text-foreground transition-colors">
            Termos de uso
          </Link>
          <Link to="/privacidade" className="hover:text-foreground transition-colors">
            Política de privacidade
          </Link>
          <Link to="/" className="hover:text-foreground transition-colors">
            Início
          </Link>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="hover:text-foreground ml-auto inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowUp className="size-3.5" aria-hidden="true" />
            Voltar ao topo
          </button>
        </div>
      </footer>
    </div>
  )
}
