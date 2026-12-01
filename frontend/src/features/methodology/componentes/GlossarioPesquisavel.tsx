import { useState } from 'react'
import { Search } from 'lucide-react'

import { GLOSSARY } from '@/constants/scientificGlossary'
import { TERMOS_DO_GLOSSARIO } from '@/features/methodology/conteudo'

const semAcento = (t: string) =>
  t
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')

/** O glossário da interface, com busca por termo ou definição (as mesmas dos tooltips). */
export function GlossarioPesquisavel() {
  const [busca, setBusca] = useState('')
  const termo = semAcento(busca.trim())
  const visiveis = TERMOS_DO_GLOSSARIO.filter(
    ({ key, label }) =>
      !termo || semAcento(label).includes(termo) || semAcento(GLOSSARY[key]).includes(termo),
  )

  return (
    <section
      id="glossario"
      aria-labelledby="glossario-titulo"
      className="border-border/70 bg-surface shadow-card scroll-mt-24 rounded-2xl border p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="glossario-titulo" className="font-display text-foreground text-2xl font-bold">
            Glossário
          </h2>
          <p className="text-body-sm text-foreground-secondary mt-1 max-w-xl">
            As mesmas definições que aparecem nos tooltips da interface. Mudar um termo aqui muda em
            todas as telas.
          </p>
        </div>
        <label className="relative w-full sm:w-64">
          <Search
            className="text-foreground-muted absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Procurar um termo"
            aria-label="Procurar no glossário"
            className="border-input bg-surface text-foreground placeholder:text-foreground-muted focus-visible:ring-ring h-11 w-full rounded-lg border pr-3 pl-9 text-sm focus-visible:ring-2 focus-visible:outline-none sm:h-10"
          />
        </label>
      </div>
      {visiveis.length === 0 ? (
        <p className="text-small text-foreground-secondary mt-6">
          Nenhum termo corresponde a “{busca.trim()}”.
        </p>
      ) : (
        <dl className="mt-5 grid gap-3 md:grid-cols-2">
          {visiveis.map(({ key, label }) => (
            <div key={key} className="bg-surface-alt rounded-lg p-4">
              <dt className="text-foreground text-sm font-semibold">{label}</dt>
              <dd className="text-small text-foreground-secondary mt-1 leading-relaxed">
                {GLOSSARY[key]}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}
