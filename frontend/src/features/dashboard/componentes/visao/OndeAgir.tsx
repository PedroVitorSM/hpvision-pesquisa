import { useMemo, useState } from 'react'

import { Link } from '@/components/ui/link'
import { Skeleton } from '@/components/ui/skeleton'
import { ufPorSigla } from '@/constants/uf'
import { cn } from '@/utils/cn'
import { formatInteger } from '@/utils/format'

import type { VaccinationGap } from '@/types/domain'

type Visao = 'municipios' | 'estados'

/**
 * "Onde agir primeiro": onde mais gente falta vacinar, por município ou por estado, com a barra
 * proporcional ao maior e a faixa provável. É a resposta direta de quem abre o painel para decidir.
 */
export function OndeAgir({
  itens,
  carregando,
  ano,
}: {
  itens: VaccinationGap[] | undefined
  carregando: boolean
  ano?: number
}) {
  const [visao, setVisao] = useState<Visao>('municipios')

  const linhas = useMemo(() => {
    const validos = (itens ?? []).filter((i) => i.faltam !== null)
    if (visao === 'municipios') {
      return validos
        .toSorted((a, b) => (b.faltam ?? 0) - (a.faltam ?? 0))
        .slice(0, 8)
        .map((i) => ({
          id: i.municipalityId,
          nome: i.name,
          detalhe: i.uf,
          faltam: i.faltam ?? 0,
          min: i.faltamMin,
          max: i.faltamMax,
          para: `/municipios/${i.municipalityId}`,
        }))
    }
    const porUf = new Map<
      string,
      { faltam: number; min: number; max: number; pop: number; vac: number }
    >()
    for (const i of validos) {
      const x = porUf.get(i.uf) ?? { faltam: 0, min: 0, max: 0, pop: 0, vac: 0 }
      x.faltam += i.faltam ?? 0
      x.min += i.faltamMin
      x.max += i.faltamMax
      x.pop += i.popAlvo
      x.vac += i.vacinados
      porUf.set(i.uf, x)
    }
    return [...porUf.entries()]
      .toSorted((a, b) => b[1].faltam - a[1].faltam)
      .slice(0, 8)
      .map(([uf, x]) => ({
        id: uf,
        nome: ufPorSigla(uf)?.nome ?? uf,
        detalhe:
          x.pop > 0
            ? `${Math.round((1000 * x.vac) / x.pop) / 10}% vacinados`.replace('.', ',')
            : uf,
        faltam: x.faltam,
        min: x.min,
        max: x.max,
        para: `/mapa`,
      }))
  }, [itens, visao])

  const maior = Math.max(1, ...linhas.map((l) => l.faltam))

  return (
    <section
      aria-labelledby="onde-agir-titulo"
      className="border-border/70 bg-surface shadow-card rounded-2xl border p-4 sm:p-5"
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="onde-agir-titulo" className="text-foreground text-lg font-semibold">
            Onde agir primeiro
          </h2>
          <p className="text-foreground-secondary mt-0.5 text-sm">
            Quem mais falta vacinar (9 a 14 anos){ano ? `, em ${ano}` : ''}.
          </p>
        </div>
        <div
          role="group"
          aria-label="Agrupar por"
          className="bg-surface-sunken flex gap-1 rounded-lg p-1"
        >
          {(['municipios', 'estados'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={visao === v}
              onClick={() => setVisao(v)}
              className={cn(
                'min-h-9 rounded-md px-3 text-sm font-semibold transition-colors',
                visao === v
                  ? 'bg-foreground text-background'
                  : 'text-foreground-secondary hover:text-foreground',
              )}
            >
              {v === 'municipios' ? 'Municípios' : 'Estados'}
            </button>
          ))}
        </div>
      </header>

      {carregando ? (
        <div className="mt-4 space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : linhas.length === 0 ? (
        <p className="text-foreground-secondary mt-4 text-sm">
          Sem estimativa de pessoas faltando neste recorte.
        </p>
      ) : (
        <ol className="mt-4 space-y-2.5">
          {linhas.map((l, i) => (
            <li key={l.id}>
              <Link
                to={l.para}
                className="hover:bg-surface-alt grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg px-1 py-1.5"
              >
                <span className="text-foreground-muted text-sm tabular-nums">{i + 1}</span>
                <span className="min-w-0">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-foreground truncate font-medium">{l.nome}</span>
                    <span className="text-foreground-muted shrink-0 text-xs">{l.detalhe}</span>
                  </span>
                  <span className="bg-surface-sunken mt-1 block h-1.5 overflow-hidden rounded-full">
                    <span
                      className="bg-primary block h-full rounded-full"
                      style={{ width: `${(100 * l.faltam) / maior}%` }}
                    />
                  </span>
                </span>
                <span className="text-right">
                  <span className="text-foreground block font-semibold tabular-nums">
                    {formatInteger(l.faltam)}
                  </span>
                  <span className="text-foreground-muted block text-[11px] tabular-nums">
                    {formatInteger(l.min)}–{formatInteger(l.max)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}

      <div className="border-border mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
        <span className="text-foreground-muted">
          Números estimados, com a faixa provável embaixo de cada um.
        </span>
        <Link to="/municipios/quem-chamar" className="text-primary font-medium" indicator>
          Lista de quem chamar
        </Link>
      </div>
    </section>
  )
}
