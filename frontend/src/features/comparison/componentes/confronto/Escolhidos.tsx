import { X } from 'lucide-react'

import { MunicipalitySelect } from '@/components/forms/MunicipalitySelect'
import { Button } from '@/components/ui/button'
import { seriesToken } from '@/constants/chartColors'
import { LIMITE_MUNICIPIOS, type useComparacao } from '@/features/comparison/hooks/useComparacao'

/** Os municípios escolhidos (cada um com a sua cor e o botão de tirar, de 44 px) e o seletor para mais um. */
export function Escolhidos({ c }: { c: ReturnType<typeof useComparacao> }) {
  return (
    <section
      aria-label="Municípios em comparação"
      className="border-border/70 bg-surface shadow-card space-y-3 rounded-2xl border p-4"
    >
      {c.ids.length ? (
        <ul className="flex flex-wrap gap-2">
          {c.ids.map((id) => {
            const nome = c.municipios.find((m) => m.id === id)?.name
            return (
              <li
                key={id}
                className="border-border bg-surface-sunken inline-flex items-center gap-2 rounded-lg border pl-3 text-sm"
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: seriesToken(c.corDe(id)) }}
                  aria-hidden="true"
                />
                <span className="text-foreground font-semibold">{nome ?? 'Carregando…'}</span>
                <Button
                  variant="ghost"
                  size="icone-toque"
                  aria-label={`Remover ${nome ?? 'município'} da comparação`}
                  onClick={() => c.remover(id)}
                >
                  <X className="size-4" aria-hidden="true" />
                </Button>
              </li>
            )
          })}
        </ul>
      ) : null}
      {c.ids.length < LIMITE_MUNICIPIOS ? (
        <div className="sm:max-w-xs">
          <MunicipalitySelect
            value={null}
            onChange={c.adicionar}
            placeholder="+ município"
            uf={null}
          />
        </div>
      ) : (
        <p className="text-foreground-muted text-sm">
          Limite de {LIMITE_MUNICIPIOS} municípios atingido.
        </p>
      )}
    </section>
  )
}
