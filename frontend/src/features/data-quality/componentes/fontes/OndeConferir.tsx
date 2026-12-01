import { Anchor } from '@/components/ui/link'
import { ExternalLink } from 'lucide-react'

import { BASES, INDICADORES, ancoraDoIndicador } from '@/constants/fontesDeDados'

/**
 * "Onde conferir cada número": uma linha por indicador das telas, com a base
 * oficial, o link exato e o que procurar nele. É o destino do botão "Fonte"
 * quando o indicador não tem link externo.
 */
export function OndeConferir() {
  return (
    <section
      id="onde-conferir"
      aria-labelledby="titulo-onde-conferir"
      className="scroll-mt-20 space-y-3"
    >
      <div className="space-y-1">
        <h2 id="titulo-onde-conferir" className="text-h3 text-foreground font-semibold">
          Onde conferir cada número
        </h2>
        <p className="text-small text-foreground-secondary">
          Cada indicador das telas, a base oficial de onde sai e o que procurar nela para chegar ao
          mesmo número. Links conferidos em 29/10/2026. "Cálculo do HPVISION" quer dizer que não há
          fonte externa para o número em si.
        </p>
      </div>
      <ol className="grid items-start gap-3 lg:grid-cols-2">
        {INDICADORES.map((item) => (
          <li
            key={item.id}
            id={ancoraDoIndicador(item.id)}
            className="border-border/70 bg-surface shadow-card target:ring-primary scroll-mt-20 rounded-2xl border p-4 target:ring-2"
          >
            <p className="text-micro text-foreground-muted">{item.tela}</p>
            <p className="text-body-sm text-foreground font-semibold">{item.componente}</p>
            <ul className="mt-2 space-y-1.5">
              {item.bases.map((id) => {
                const base = BASES[id]!
                return (
                  <li key={id} className="text-small">
                    {base.link ? (
                      <Anchor
                        href={base.link}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="text-primary inline-flex min-h-11 items-start gap-1.5 font-medium underline-offset-4 hover:underline sm:min-h-0"
                      >
                        <ExternalLink className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                        <span className="break-words">{base.nome}</span>
                      </Anchor>
                    ) : (
                      <span className="text-foreground-secondary">
                        {base.nome} (sem link externo)
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
            <p className="text-small text-foreground-secondary mt-2">
              <span className="text-foreground font-medium">Para reproduzir: </span>
              {item.reproduzir}
            </p>
          </li>
        ))}
      </ol>
    </section>
  )
}
