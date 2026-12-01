import { useState } from 'react'
import { ChevronDown, Search, SlidersHorizontal } from 'lucide-react'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ROLE_LABELS } from '@/constants/permissions'
import { LinhaDaConta } from '@/features/users/componentes/usuarios/LinhaDaConta'
import { RECORTES, type useUsuarios } from '@/features/users/hooks/useUsuarios'
import { cn } from '@/utils/cn'

import type { Role, User } from '@/types/auth'

/**
 * O diretório: recortes por situação (com a contagem de cada um), filtro de
 * cargo, busca e a lista de contas com seleção para ação em lote.
 */
export function DiretorioDeContas({
  u,
  onEditar,
  onRemover,
}: {
  u: ReturnType<typeof useUsuarios>
  onEditar: (c: User) => void
  onRemover: (c: User) => void
}) {
  const todosMarcados = u.visiveis.length > 0 && u.marcados.size === u.visiveis.length
  const [filtrosAbertos, setFiltrosAbertos] = useState(false)
  const filtrosAtivos = (u.busca.trim() ? 1 : 0) + (u.papel !== 'todos' ? 1 : 0)
  return (
    <section
      aria-label="Diretório de contas"
      className="border-border/70 bg-surface shadow-card overflow-hidden rounded-2xl border"
    >
      <div className="border-border space-y-3 border-b p-4 sm:p-5">
        <div role="tablist" aria-label="Situação das contas" className="flex gap-1 overflow-x-auto">
          {RECORTES.map((r) => (
            <button
              key={r.id}
              type="button"
              role="tab"
              aria-selected={u.recorte === r.id}
              onClick={() => u.setRecorte(r.id)}
              className={cn(
                'flex min-h-11 items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors sm:min-h-0',
                u.recorte === r.id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-foreground-secondary hover:bg-surface-alt',
              )}
            >
              {r.rotulo}
              <span className="text-xs tabular-nums opacity-75">{u.quantos(r.id)}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setFiltrosAbertos(!filtrosAbertos)}
          aria-expanded={filtrosAbertos}
          aria-controls="filtros-do-diretorio"
          className="text-foreground flex min-h-11 w-full items-center gap-2 text-sm font-semibold sm:hidden"
        >
          <SlidersHorizontal className="text-foreground-muted size-4" aria-hidden="true" />
          Buscar e filtrar
          {filtrosAtivos > 0 ? (
            <span className="bg-primary text-primary-foreground rounded-full px-2 text-xs tabular-nums">
              {filtrosAtivos}
            </span>
          ) : null}
          <ChevronDown
            className={cn(
              'text-foreground-muted ml-auto size-4 transition-transform',
              filtrosAbertos && 'rotate-180',
            )}
            aria-hidden="true"
          />
        </button>
        <div
          id="filtros-do-diretorio"
          className={cn('flex-col gap-3 sm:flex sm:flex-row', filtrosAbertos ? 'flex' : 'hidden')}
        >
          <label className="relative flex-1">
            <Search
              className="text-foreground-muted absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={u.busca}
              onChange={(e) => u.setBusca(e.target.value)}
              placeholder="Buscar por nome, e-mail ou instituição"
              aria-label="Buscar usuário"
              className="border-input bg-surface text-foreground placeholder:text-foreground-muted focus-visible:ring-ring h-11 w-full rounded-lg border pr-3 pl-9 text-sm focus-visible:ring-2 focus-visible:outline-none sm:h-10"
            />
          </label>
          <Select value={u.papel} onValueChange={u.setPapel}>
            <SelectTrigger className="h-11 sm:h-10 sm:w-48" aria-label="Filtrar por cargo">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os cargos</SelectItem>
              {(Object.keys(ROLE_LABELS) as Role[]).map((p) => (
                <SelectItem key={p} value={p}>
                  {ROLE_LABELS[p]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {u.visiveis.length === 0 ? (
        <p className="text-foreground-secondary px-5 py-10 text-center text-sm">
          Nenhuma conta corresponde a estes filtros.
        </p>
      ) : (
        <>
          <label className="border-border text-small text-foreground-secondary flex min-h-11 items-center gap-3 border-b px-4 py-2.5 sm:px-5">
            <input
              type="checkbox"
              checked={todosMarcados}
              onChange={u.marcarTodos}
              className="custom-checkbox"
            />
            {u.visiveis.length === 1
              ? 'Selecionar a conta da lista'
              : `Selecionar as ${u.visiveis.length} contas da lista`}
          </label>
          <ul className="divide-border divide-y">
            {u.visiveis.map((c) => (
              <LinhaDaConta
                key={c.id}
                conta={c}
                marcada={u.marcados.has(c.id)}
                onMarcar={() => u.marcar(c.id)}
                onEditar={() => onEditar(c)}
                onAlternar={() => u.alternar(c)}
                onRemover={() => onRemover(c)}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
