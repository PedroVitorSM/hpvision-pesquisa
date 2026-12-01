import { useState } from 'react'
import { ChevronDown, SlidersHorizontal } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { RESULTADOS, type Resultado, type useTrilha } from '@/features/audit/hooks/useTrilha'
import { cn } from '@/utils/cn'

const ROTULO_DO_RESULTADO: Record<'todos' | Resultado, string> = {
  todos: 'Todos os resultados',
  sucesso: 'Sucesso',
  negado: 'Negado',
  erro: 'Erro',
}

const CAMPO =
  'border-input bg-surface text-foreground placeholder:text-foreground-muted focus-visible:ring-ring h-11 w-full rounded-lg border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none sm:h-10'

/**
 * Filtros recolhíveis: no celular ficam atrás de um botão que diz quantos estão
 * valendo; a partir de `lg` ficam sempre abertos, em linha.
 */
export function FiltrosDaTrilha({ t }: { t: ReturnType<typeof useTrilha> }) {
  const [aberto, setAberto] = useState(false)

  return (
    <section
      aria-label="Filtros da auditoria"
      className="border-border/70 bg-surface shadow-card rounded-2xl border"
    >
      <button
        type="button"
        onClick={() => setAberto(!aberto)}
        aria-expanded={aberto}
        aria-controls="filtros-da-trilha"
        className="text-foreground flex min-h-11 w-full items-center gap-2 px-4 py-2 text-sm font-semibold lg:hidden"
      >
        <SlidersHorizontal className="text-foreground-muted size-4" aria-hidden="true" />
        Filtros
        {t.filtrosAtivos > 0 ? (
          <span className="bg-primary text-primary-foreground rounded-full px-2 text-xs tabular-nums">
            {t.filtrosAtivos}
          </span>
        ) : null}
        <ChevronDown
          className={cn(
            'text-foreground-muted ml-auto size-4 transition-transform',
            aberto && 'rotate-180',
          )}
          aria-hidden="true"
        />
      </button>

      <div
        id="filtros-da-trilha"
        className={cn(
          'border-border gap-3 border-t p-4 lg:grid lg:grid-cols-[1fr_1fr_14rem_auto] lg:items-end lg:border-t-0',
          aberto ? 'grid' : 'hidden',
        )}
      >
        <label className="block">
          <span className="text-foreground-secondary mb-1.5 block text-xs font-semibold">
            Usuário
          </span>
          <input
            type="search"
            value={t.usuario}
            onChange={(e) => t.setUsuario(e.target.value)}
            placeholder="Nome ou e-mail"
            className={CAMPO}
          />
        </label>
        <label className="block">
          <span className="text-foreground-secondary mb-1.5 block text-xs font-semibold">Ação</span>
          <input
            type="search"
            value={t.acao}
            onChange={(e) => t.setAcao(e.target.value)}
            placeholder="login, exportar, atualizar…"
            className={CAMPO}
          />
        </label>
        <div>
          <span
            id="rotulo-resultado"
            className="text-foreground-secondary mb-1.5 block text-xs font-semibold"
          >
            Resultado
          </span>
          <Select
            value={t.resultado}
            onValueChange={(v) => t.setResultado(v as 'todos' | Resultado)}
          >
            <SelectTrigger aria-labelledby="rotulo-resultado" className="h-11 w-full sm:h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(['todos', ...RESULTADOS] as const).map((r) => (
                <SelectItem key={r} value={r}>
                  {ROTULO_DO_RESULTADO[r]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          variant="ghost"
          size="toque"
          onClick={t.limpar}
          disabled={t.filtrosAtivos === 0}
          className="justify-self-start"
        >
          Limpar filtros
        </Button>
      </div>
    </section>
  )
}
