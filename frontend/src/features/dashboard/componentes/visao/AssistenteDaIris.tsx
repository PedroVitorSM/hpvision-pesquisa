import { useState } from 'react'
import { ArrowUp, Plus } from 'lucide-react'

import { SparkIcon } from '@/components/ai/SparkIcon'

/**
 * O "AI Assistant" do shot Kitto: um orbe, a pergunta de abertura e o campo de
 * pergunta. Enviar leva a pergunta à página da Nira (`onPerguntar`).
 */
export function AssistenteDaIris({ onPerguntar }: { onPerguntar: (texto: string) => void }) {
  const [pergunta, setPergunta] = useState('')

  return (
    <section
      aria-labelledby="iris-titulo"
      className="border-border/70 bg-surface shadow-card flex min-w-0 flex-col rounded-2xl border p-4 sm:p-5"
    >
      <h2 id="iris-titulo" className="text-foreground text-lg font-semibold">
        Nira
      </h2>

      <div className="flex flex-1 flex-col items-center justify-center gap-3 py-6">
        <span
          aria-hidden="true"
          className="hpv-orbe from-destaque-claro to-destaque text-primary-foreground shadow-raised flex size-20 items-center justify-center rounded-full bg-gradient-to-br"
        >
          <SparkIcon className="size-8" />
        </span>
        <p className="text-foreground text-sm font-medium">Como posso ajudar?</p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (pergunta.trim()) onPerguntar(pergunta.trim())
        }}
        className="bg-surface-sunken focus-within:ring-ring/30 flex min-h-11 items-center gap-2 rounded-full p-1 pl-3 focus-within:ring-2"
      >
        <Plus className="text-foreground-muted size-4 shrink-0" aria-hidden="true" />
        <input
          type="text"
          value={pergunta}
          onChange={(e) => setPergunta(e.target.value)}
          placeholder="Pergunte à Nira…"
          aria-label="Pergunte à Nira"
          className="text-foreground placeholder:text-foreground-muted min-h-9 min-w-0 flex-1 bg-transparent text-base outline-none sm:text-sm"
        />
        <button
          type="submit"
          disabled={!pergunta.trim()}
          aria-label="Consultar a Nira"
          className="bg-primary text-primary-foreground hover:bg-primary-hover flex size-9 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-40"
        >
          <ArrowUp className="size-4" aria-hidden="true" />
        </button>
      </form>
    </section>
  )
}
