import { Anchor } from '@/components/ui/link'
import { useRegisterPageContext } from '@/app/PageContextProvider'
import { PageHeader } from '@/components/layout/PageHeader'
import { Capitulo } from '@/features/methodology/componentes/Capitulo'
import { GlossarioPesquisavel } from '@/features/methodology/componentes/GlossarioPesquisavel'
import { CAPITULOS, TERMOS_DO_GLOSSARIO } from '@/features/methodology/conteudo'

/**
 * Metodologia: um capítulo por cartão, com sumário (fixo ao lado no computador, em faixa no celular),
 * e o glossário pesquisável no fim. O texto mora em `conteudo.ts`.
 */
export function MethodologyPage() {
  useRegisterPageContext({
    kind: 'pagina',
    label: 'Metodologia e glossário',
    snapshot: { capitulos: CAPITULOS.length, termos: TERMOS_DO_GLOSSARIO.length },
  })

  return (
    <div className="hpv-page">
      <PageHeader
        title="Metodologia"
        description="Como cada número é calculado, de onde ele vem e onde deixa de valer."
      />
      <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
        {/* O mesmo sumário nos dois tamanhos: no celular é uma faixa de atalhos; no computador, uma coluna fixa. */}
        <nav aria-label="Capítulos da metodologia" className="lg:sticky lg:top-24 lg:self-start">
          <p className="text-micro text-foreground-muted font-semibold tracking-wider uppercase">
            Neste documento
          </p>
          <ol className="mt-3 flex flex-wrap gap-2 lg:block lg:space-y-0.5">
            {[
              ...CAPITULOS.map((c) => ({ id: c.id, titulo: c.titulo })),
              { id: 'glossario', titulo: 'Glossário' },
            ].map((c, i) => (
              <li key={c.id}>
                <Anchor
                  href={`#${c.id}`}
                  className="text-foreground-secondary hover:bg-surface-alt hover:text-foreground border-border flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm leading-snug lg:min-h-0 lg:rounded-lg lg:border-0 lg:px-3 lg:py-2"
                >
                  <span className="text-foreground-muted tabular-nums">{i + 1}.</span>
                  {c.titulo}
                </Anchor>
              </li>
            ))}
          </ol>
        </nav>
        <div className="space-y-5">
          {CAPITULOS.map((c, i) => (
            <Capitulo key={c.id} capitulo={c} numero={i + 1} />
          ))}
          <GlossarioPesquisavel />
        </div>
      </div>
    </div>
  )
}
