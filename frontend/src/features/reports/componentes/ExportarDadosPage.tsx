import { useQuery } from '@tanstack/react-query'
import { Download, FileSpreadsheet, Printer, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'

import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { UNIDADES_FEDERATIVAS } from '@/constants/uf'
import { exportacaoService, type ConjuntoDeExportacao, type ConjuntoPronto } from '@/services'
import { queryKeys } from '@/services/queryKeys'
import { useAuthStore } from '@/stores/authStore'
import { useRelatorios, type RelatorioGerado } from '@/stores/relatoriosStore'
import { baixarXlsx, type DadosDaTabela } from '@/utils/exportarExcel'
import { cn } from '@/utils/cn'

const PREVIA = 15
const numero = new Intl.NumberFormat('pt-BR')
const texto = (v: string | number | null): string =>
  v === null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : v

const SEXOS: Array<[string, string]> = [
  ['todos', 'Todos os sexos'],
  ['feminino', 'Feminino'],
  ['masculino', 'Masculino'],
]

const recorteTexto = (c: ConjuntoDeExportacao | undefined, d: ConjuntoPronto) =>
  [
    c?.filtros.includes('periodo') ? `${d.recorte.inicio}–${d.recorte.fim}` : null,
    c?.filtros.includes('uf') ? (d.recorte.uf === 'todos' ? 'Brasil' : d.recorte.uf) : null,
    c?.filtros.includes('sexo') ? d.recorte.sexo : null,
  ]
    .filter(Boolean)
    .join(' · ')

/** O que o painel mostra: a prévia REAL do que vai no arquivo. */
interface Alvo {
  titulo: string
  dados: DadosDaTabela
  total: number
  recorte: string
  ressalvas: string[]
}

/**
 * Relatórios: o único lugar onde se baixa e se imprime. Dois caminhos chegam aqui:
 * os relatórios que a pessoa gerou nas telas e fichas ("Gerar relatório") e o catálogo de
 * conjuntos de dados do HPV. Só Excel, sempre com a prévia das linhas que vão para o arquivo.
 */
export function ExportarDadosPage() {
  const user = useAuthStore((s) => s.user)
  const [params, setParams] = useSearchParams()
  const gerados = useRelatorios((s) => s.itens).filter((r) => r.ownerId === (user?.id ?? null))
  const remover = useRelatorios((s) => s.remover)
  const [busca, setBusca] = useState('')
  const [periodoIni, setPeriodoIni] = useState<number | null>(null)
  const [periodoFim, setPeriodoFim] = useState<number | null>(null)
  const [uf, setUf] = useState('todos')
  const [sexo, setSexo] = useState('todos')
  const [marcados, setMarcados] = useState<string[]>([])
  const [baixando, setBaixando] = useState<string | null>(null)
  const painel = useRef<HTMLElement>(null)

  const catalogo = useQuery({
    queryKey: queryKeys.exportacaoCatalogo(),
    queryFn: exportacaoService.catalogo,
    staleTime: 10 * 60_000,
  })
  const conjuntos = catalogo.data?.conjuntos ?? []
  const anoIni = catalogo.data?.anoInicial ?? 2014
  const anoFim = catalogo.data?.anoFinal ?? 2026
  const inicio = periodoIni ?? anoIni
  const fim = periodoFim ?? anoFim
  const periodo = `${Math.min(inicio, fim)}-${Math.max(inicio, fim)}`
  const anos = useMemo(
    () => Array.from({ length: anoFim - anoIni + 1 }, (_, i) => anoIni + i),
    [anoIni, anoFim],
  )

  const idConjunto = params.get('conjunto')
  const idRelatorio = params.get('relatorio')
  const relatorio: RelatorioGerado | undefined = gerados.find((r) => r.id === idRelatorio)
  const conjunto = conjuntos.find((c) => c.id === (relatorio?.conjunto?.id ?? idConjunto)) ?? null
  const recorteDoPedido = relatorio?.conjunto ?? { id: idConjunto ?? '', periodo, uf, sexo }
  const buscaConjunto = !!conjunto && !(relatorio && relatorio.dados)

  const pronto = useQuery({
    queryKey: queryKeys.exportacaoConjunto(
      recorteDoPedido.id,
      recorteDoPedido.periodo,
      recorteDoPedido.uf,
      recorteDoPedido.sexo,
    ),
    queryFn: () => exportacaoService.conjunto(recorteDoPedido.id, recorteDoPedido),
    enabled: buscaConjunto,
    staleTime: 5 * 60_000,
  })

  const alvo: Alvo | null = relatorio?.dados
    ? {
        titulo: relatorio.titulo,
        dados: relatorio.dados,
        total: relatorio.dados.linhas.length,
        recorte: relatorio.origem,
        ressalvas: [],
      }
    : pronto.data && conjunto
      ? {
          titulo: relatorio?.titulo ?? pronto.data.titulo,
          dados: {
            cabecalho: pronto.data.cabecalho,
            linhas: pronto.data.linhas.map((l) => l.map(texto)),
          },
          total: pronto.data.totalLinhas,
          recorte: recorteTexto(conjunto, pronto.data),
          ressalvas: pronto.data.ressalvas,
        }
      : null

  /* Ao chegar pelo aviso "Abrir", ou ao escolher no celular, leva até o painel. */
  useEffect(() => {
    if ((idRelatorio || idConjunto) && window.matchMedia('(max-width: 1279px)').matches) {
      painel.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [idRelatorio, idConjunto])

  const grupos = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR')
    const mapa = new Map<string, ConjuntoDeExportacao[]>()
    for (const c of conjuntos.filter((x) =>
      `${x.titulo} ${x.descricao} ${x.grupo}`.toLocaleLowerCase('pt-BR').includes(termo),
    )) {
      mapa.set(c.grupo, [...(mapa.get(c.grupo) ?? []), c])
    }
    return [...mapa.entries()]
  }, [conjuntos, busca])

  const alternar = (id: string) =>
    setMarcados((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]))
  const meta = (recorte: string) => ({ autor: user?.name, recorte })

  async function baixarMarcados() {
    for (const id of marcados) {
      const c = conjuntos.find((x) => x.id === id)
      if (!c) continue
      setBaixando(c.titulo)
      try {
        const d = await exportacaoService.conjunto(id, { periodo, uf, sexo })
        baixarXlsx(
          { cabecalho: d.cabecalho, linhas: d.linhas.map((l) => l.map(texto)) },
          d.titulo,
          meta(recorteTexto(c, d)),
        )
        await new Promise((r) => setTimeout(r, 400))
      } catch {
        toast.error(`Não foi possível baixar "${c.titulo}".`)
      }
    }
    setBaixando(null)
    setMarcados([])
  }

  const abrirConjunto = (id: string) => setParams({ conjunto: id }, { replace: true })
  const abrirRelatorio = (id: string) => setParams({ relatorio: id }, { replace: true })
  const hora = (iso: string) =>
    new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

  return (
    <div className="space-y-6">
      {/* O passeio da Nira ilumina o título, não a página inteira (mais alta que a tela). */}
      <div data-passeio="relatorios">
        <PageHeader
          title="Relatórios"
          description='Aqui se baixa e se imprime. "Gerar relatório" nas telas e nas fichas traz o item para esta lista; o catálogo abaixo tem os dados do HPV completos.'
        />
      </div>

      {gerados.length > 0 ? (
        <section aria-label="Seus relatórios" className="space-y-2.5">
          <h2 className="text-body-sm text-foreground font-semibold">Seus relatórios</h2>
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {gerados.slice(0, 9).map((r) => (
              <li key={r.id} className="relative">
                <button
                  type="button"
                  aria-pressed={r.id === idRelatorio}
                  onClick={() => abrirRelatorio(r.id)}
                  className={cn(
                    'border-border bg-surface hover:bg-surface-alt flex w-full flex-col gap-0.5 rounded-xl border p-3 pr-10 text-left transition-colors duration-200',
                    r.id === idRelatorio && 'border-primary ring-primary/30 ring-2',
                  )}
                >
                  <span className="text-body-sm text-foreground truncate font-semibold">
                    {r.titulo}
                  </span>
                  <span className="text-micro text-foreground-secondary truncate">
                    {r.origem} · {hora(r.criadoEm)}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Remover ${r.titulo}`}
                  onClick={() => remover(r.id)}
                  className="text-foreground-muted hover:text-destructive absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section
        aria-label="Recorte"
        className="border-border bg-surface space-y-2 rounded-2xl border p-4"
      >
        <h2 className="text-body-sm text-foreground font-semibold">Recorte do catálogo</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Seletor
            rotulo="De"
            valor={String(inicio)}
            onChange={(v) => setPeriodoIni(Number(v))}
            opcoes={anos.map((a): [string, string] => [String(a), String(a)])}
          />
          <Seletor
            rotulo="Até"
            valor={String(fim)}
            onChange={(v) => setPeriodoFim(Number(v))}
            opcoes={anos.map((a): [string, string] => [String(a), String(a)])}
          />
          <Seletor
            rotulo="Estado"
            valor={uf}
            onChange={setUf}
            opcoes={[
              ['todos', 'Brasil'],
              ...UNIDADES_FEDERATIVAS.map((u): [string, string] => [u.sigla, u.nome]),
            ]}
          />
          <Seletor rotulo="Sexo" valor={sexo} onChange={setSexo} opcoes={SEXOS} />
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-body-sm text-foreground font-semibold">Catálogo de dados</h2>
        <div className="relative w-full max-w-xs">
          <Search
            className="text-foreground-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar conjunto de dados"
            aria-label="Buscar conjunto de dados"
            className="pl-9"
          />
        </div>
      </div>

      {catalogo.isError ? (
        <ErrorState
          title="Não foi possível carregar o catálogo de dados"
          error={catalogo.error}
          onRetry={() => void catalogo.refetch()}
        />
      ) : catalogo.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : grupos.length === 0 ? (
        <EmptyState
          title="Nenhum conjunto encontrado"
          description="Tente outra palavra na busca."
        />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
          <div className="min-w-0 space-y-6">
            {grupos.map(([grupo, itens]) => (
              <section key={grupo} aria-label={grupo}>
                <h3 className="text-micro text-foreground-secondary mb-2 font-semibold tracking-wide uppercase">
                  {grupo}
                </h3>
                <ul className="border-border bg-surface divide-border divide-y overflow-hidden rounded-2xl border">
                  {itens.map((c) => {
                    const ativo = !relatorio && c.id === idConjunto
                    const marcado = marcados.includes(c.id)
                    return (
                      <li key={c.id} className={cn('flex items-stretch', ativo && 'bg-accent')}>
                        <label className="hover:bg-surface-alt flex w-12 shrink-0 cursor-pointer items-center justify-center">
                          <input
                            type="checkbox"
                            checked={marcado}
                            onChange={() => alternar(c.id)}
                            aria-label={`Marcar ${c.titulo} para baixar`}
                            className="accent-primary size-4"
                          />
                        </label>
                        <button
                          type="button"
                          aria-pressed={ativo}
                          onClick={() => abrirConjunto(c.id)}
                          className="hover:bg-surface-alt flex min-w-0 flex-1 items-center gap-3 py-3 pr-4 text-left transition-colors"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="text-body-sm text-foreground block font-semibold">
                              {c.titulo}
                            </span>
                            <span className="text-micro text-foreground-secondary block">
                              {c.descricao}
                            </span>
                          </span>
                          <span className="text-micro text-foreground-muted hidden shrink-0 items-center gap-1 sm:inline-flex">
                            <FileSpreadsheet className="size-3.5" aria-hidden="true" />
                            <span>Excel</span>
                            <span aria-hidden="true">·</span>
                            <span>{c.colunas} colunas</span>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </div>

          <aside
            ref={painel}
            aria-label="Prévia do relatório"
            className="border-border bg-surface min-w-0 scroll-mt-20 rounded-2xl border p-4 xl:sticky xl:top-20"
          >
            {!relatorio && !conjunto ? (
              <div className="space-y-3 py-2">
                <h2 className="text-body text-foreground font-semibold">Como funciona</h2>
                <ol className="text-body-sm text-foreground-secondary space-y-2">
                  <li className="flex gap-2.5">
                    <span className="bg-surface-sunken text-foreground flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                      1
                    </span>
                    <span>
                      Nas telas e fichas, toque em{' '}
                      <strong className="text-foreground">Gerar relatório</strong>: ele chega aqui.
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="bg-surface-sunken text-foreground flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                      2
                    </span>
                    <span>
                      Ou escolha um conjunto do catálogo e veja a prévia das linhas reais.
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="bg-surface-sunken text-foreground flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                      3
                    </span>
                    <span>Baixe em Excel ou imprima. É só aqui que isso acontece.</span>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <h2 className="text-body text-foreground font-semibold">
                    {relatorio?.titulo ?? conjunto?.titulo}
                  </h2>
                  <p className="text-micro text-foreground-secondary mt-1">
                    {relatorio?.dados ? 'Ficha gerada na tela.' : conjunto?.descricao}
                  </p>
                </div>
                {buscaConjunto && pronto.isError ? (
                  <ErrorState
                    compact
                    title="Não foi possível montar este conjunto"
                    error={pronto.error}
                    onRetry={() => void pronto.refetch()}
                  />
                ) : !alvo ? (
                  <Skeleton className="h-40 rounded-xl" />
                ) : (
                  <>
                    <p className="text-micro text-foreground-secondary">
                      <strong className="text-foreground">{numero.format(alvo.total)}</strong>{' '}
                      linhas · {alvo.dados.cabecalho.length} colunas
                      {alvo.recorte ? ` · ${alvo.recorte}` : ''}
                    </p>
                    {alvo.dados.linhas.length === 0 ? (
                      <p className="text-body-sm text-foreground-secondary rounded-xl border border-dashed p-4 text-center">
                        Sem dados neste recorte.
                      </p>
                    ) : (
                      <div className="border-border max-h-96 overflow-auto rounded-xl border">
                        <table className="text-micro w-full whitespace-nowrap">
                          <thead className="bg-surface-sunken text-foreground-secondary sticky top-0">
                            <tr>
                              {alvo.dados.cabecalho.map((h) => (
                                <th key={h} className="px-2.5 py-1.5 text-left font-medium">
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {alvo.dados.linhas.slice(0, PREVIA).map((l, i) => (
                              <tr key={i} className="border-border border-t">
                                {l.map((c, j) => (
                                  <td key={j} className="text-foreground px-2.5 py-1.5">
                                    {c}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    {alvo.total > PREVIA ? (
                      <p className="text-micro text-foreground-muted">
                        Mostrando as primeiras {PREVIA} linhas; o arquivo leva todas.
                      </p>
                    ) : null}
                    {alvo.ressalvas.map((r) => (
                      <p key={r} className="text-micro text-foreground-muted">
                        {r}
                      </p>
                    ))}
                    <div className="flex flex-wrap gap-2">
                      <Button
                        onClick={() => baixarXlsx(alvo.dados, alvo.titulo, meta(alvo.recorte))}
                        disabled={alvo.dados.linhas.length === 0}
                      >
                        <Download className="size-4" aria-hidden="true" /> Baixar Excel
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => window.print()}
                        disabled={alvo.dados.linhas.length === 0}
                      >
                        <Printer className="size-4" aria-hidden="true" /> Imprimir
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}
          </aside>
        </div>
      )}

      {alvo ? <AreaDeImpressao alvo={alvo} /> : null}

      {marcados.length > 0 ? (
        <div
          role="region"
          aria-label="Download em lote"
          className="border-border bg-surface shadow-raised sticky bottom-20 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3 md:bottom-4"
        >
          <span className="text-body-sm text-foreground">
            <strong>{marcados.length}</strong>{' '}
            {marcados.length === 1 ? 'conjunto marcado' : 'conjuntos marcados'}
            {baixando ? ` · baixando ${baixando}…` : ''}
          </span>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setMarcados([])} disabled={!!baixando}>
              Limpar
            </Button>
            <Button onClick={() => void baixarMarcados()} disabled={!!baixando}>
              <Download className="size-4" aria-hidden="true" /> Baixar em Excel
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function Seletor({
  rotulo,
  valor,
  onChange,
  opcoes,
}: {
  rotulo: string
  valor: string
  onChange: (v: string) => void
  opcoes: Array<[string, string]>
}) {
  return (
    <label className="space-y-1">
      <span className="text-micro text-foreground-secondary font-medium">{rotulo}</span>
      <Select value={valor} onValueChange={onChange}>
        <SelectTrigger aria-label={rotulo} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {opcoes.map(([v, r]) => (
            <SelectItem key={v} value={v}>
              {r}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  )
}

const LIMITE_IMPRESSAO = 3000

/**
 * O que o `window.print()` do navegador imprime: a tabela do relatório aberto, na íntegra e sem o
 * resto do site. Fica fora do `#root` (portal no body); na tela é invisível, e na impressão o
 * `#root` é que some.
 */
function AreaDeImpressao({ alvo }: { alvo: Alvo }) {
  const linhas = alvo.dados.linhas.slice(0, LIMITE_IMPRESSAO)
  return createPortal(
    <div id="impressao-relatorio">
      <style>{`
        #impressao-relatorio { display: none; }
        @media print {
          #root { display: none !important; }
          #impressao-relatorio { display: block !important; color: #111; background: #fff; font: 11px/1.35 system-ui, sans-serif; }
          #impressao-relatorio h1 { font-size: 17px; margin: 0 0 2px; }
          #impressao-relatorio p { margin: 0 0 8px; color: #444; }
          #impressao-relatorio table { width: 100%; border-collapse: collapse; }
          #impressao-relatorio th, #impressao-relatorio td { border: 1px solid #ccc; padding: 3px 6px; text-align: left; vertical-align: top; }
          #impressao-relatorio th { background: #eef1f5; }
          #impressao-relatorio thead { display: table-header-group; }
          #impressao-relatorio tr { break-inside: avoid; }
          @page { size: A4 landscape; margin: 12mm; }
        }
      `}</style>
      <h1>{alvo.titulo}</h1>
      <p>
        HPVISION · {alvo.recorte}
        {alvo.recorte ? ' · ' : ''}gerado em {new Date().toLocaleString('pt-BR')}
      </p>
      <table>
        <thead>
          <tr>
            {alvo.dados.cabecalho.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l, i) => (
            <tr key={i}>
              {l.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {alvo.total > LIMITE_IMPRESSAO ? (
        <p>
          Impressas as primeiras {numero.format(LIMITE_IMPRESSAO)} de {numero.format(alvo.total)}{' '}
          linhas; o Excel leva todas.
        </p>
      ) : null}
    </div>,
    document.body,
  )
}
