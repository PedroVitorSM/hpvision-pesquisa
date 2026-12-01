import { SeletorSimples } from '@/components/forms/SeletorSimples'
import { useRolarAoMudar } from '@/hooks/useRolarAoMudar'
import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'

import { RiskBadge } from '@/components/data/RiskBadge'
import { ResponsiveTable } from '@/components/layout/ResponsiveTable'
import { Button } from '@/components/ui/button'
import {
  corDoValor,
  formatarInteiro,
  formatarValor,
  type IndicadorOpcao,
} from '@/features/map/indicadores'

import type { MapFeatureValue } from '@/types/domain'

const POR_PAGINA = 20
const semAcento = (t: string) =>
  t
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')

type Ordem = 'nome' | 'maior' | 'menor'

/** Ordena; quem não tem valor vai sempre para o fim, qualquer que seja o sentido. */
export function ordenarLinhas(linhas: MapFeatureValue[], ordem: Ordem) {
  return [...linhas].sort((a, b) => {
    if (ordem === 'nome') return a.name.localeCompare(b.name, 'pt-BR')
    if (a.value === null || b.value === null)
      return a.value === b.value ? a.name.localeCompare(b.name, 'pt-BR') : a.value === null ? 1 : -1
    return ordem === 'maior' ? b.value - a.value : a.value - b.value
  })
}

/**
 * Os mesmos dados do mapa em lista: cartões até 1280 px, tabela acima (o
 * ResponsiveTable monta um OU outro). Busca sem acento, ordem e páginas de 20.
 */
export function ListaDoTerritorio({
  linhas,
  indicador,
  cortes,
  onSelecionar,
  maiorEMelhor = true,
}: {
  linhas: MapFeatureValue[]
  indicador: IndicadorOpcao
  cortes: number[]
  onSelecionar: (linha: MapFeatureValue) => void
  /** Cobertura: o menor valor pede mais atenção. Lacuna: o maior. */
  maiorEMelhor?: boolean
}) {
  const [busca, setBusca] = useState('')
  const PIOR: Ordem = maiorEMelhor ? 'menor' : 'maior'
  const MELHOR: Ordem = maiorEMelhor ? 'maior' : 'menor'
  const [ordem, setOrdem] = useState<Ordem>(PIOR)
  const [pagina, setPagina] = useState(1)
  const fmt = formatarValor(indicador.value)

  const filtradas = useMemo(() => {
    const termo = semAcento(busca.trim())
    return ordenarLinhas(
      termo ? linhas.filter((l) => semAcento(l.name).includes(termo)) : linhas,
      ordem,
    )
  }, [linhas, busca, ordem])
  const paginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA))
  const atual = Math.min(pagina, paginas)
  useRolarAoMudar(atual)
  const visiveis = filtradas.slice((atual - 1) * POR_PAGINA, atual * POR_PAGINA)

  return (
    <section aria-labelledby="lista-titulo" className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <h2 id="lista-titulo" className="text-foreground font-semibold">
          {indicador.label} por município
        </h2>
        <div className="grid w-full grid-cols-1 gap-2 sm:w-[36rem] sm:grid-cols-[minmax(0,1fr)_13rem]">
          <label className="relative block">
            <Search
              className="text-foreground-muted absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value)
                setPagina(1)
              }}
              placeholder="Filtrar municípios"
              aria-label="Filtrar municípios"
              className="border-input bg-surface text-foreground focus-visible:ring-ring h-11 w-full rounded-lg border pr-3 pl-9 text-sm focus-visible:ring-2 focus-visible:outline-none sm:h-10"
            />
          </label>
          <SeletorSimples
            value={ordem}
            onChange={(v) => {
              setOrdem(v as Ordem)
              setPagina(1)
            }}
            ariaLabel="Ordenar municípios"
            className="w-full"
            opcoes={[
              { value: PIOR, label: 'Mais atenção primeiro' },
              { value: MELHOR, label: 'Melhores primeiro' },
              { value: 'nome', label: 'Nome' },
            ]}
          />
        </div>
      </div>

      {visiveis.length ? (
        <ResponsiveTable
          rows={visiveis}
          rowKey={(l) => l.municipalityId}
          caption={`${indicador.label} por município`}
          onRowClick={onSelecionar}
          columns={[
            { id: 'nome', header: 'Município', role: 'titulo', cell: (l) => l.name },
            { id: 'uf', header: 'UF', role: 'secundario', compacta: true, cell: (l) => l.uf },
            {
              id: 'valor',
              header: indicador.label,
              numeric: true,
              cell: (l) => (
                <span className="inline-flex items-center gap-2">
                  <span
                    className="size-3 shrink-0 rounded"
                    style={{ backgroundColor: corDoValor(l.value, cortes) }}
                    aria-hidden="true"
                  />
                  {fmt(l.value)}
                </span>
              ),
            },
            { id: 'risco', header: 'Risco', cell: (l) => <RiskBadge level={l.risk} size="sm" /> },
          ]}
        />
      ) : (
        <p className="text-foreground-secondary border-border rounded-2xl border border-dashed p-6 text-center text-sm">
          Nenhum município
        </p>
      )}

      <div className="text-foreground-muted flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
        <span>
          {filtradas.length
            ? `${(atual - 1) * POR_PAGINA + 1}–${Math.min(atual * POR_PAGINA, filtradas.length)} de ${formatarInteiro(filtradas.length)} municípios`
            : 'Nenhum município'}
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="toque"
            disabled={atual <= 1}
            onClick={() => setPagina(atual - 1)}
          >
            Anterior
          </Button>
          <span>
            {atual} / {paginas}
          </span>
          <Button
            variant="outline"
            size="toque"
            disabled={atual >= paginas}
            onClick={() => setPagina(atual + 1)}
          >
            Próxima
          </Button>
        </div>
      </div>
    </section>
  )
}
