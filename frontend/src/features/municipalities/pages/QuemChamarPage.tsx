import { SeletorSimples } from '@/components/forms/SeletorSimples'
import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ChevronDown, Info, Search } from 'lucide-react'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { RodapeDaFonte } from '@/components/layout/BotaoDaFonte'
import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { GlobalFilters } from '@/components/layout/GlobalFilters'
import { LoadingSkeletons } from '@/components/layout/LoadingSkeletons'
import { AcoesDeDados } from '@/components/layout/AcoesDeDados'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { NavLink } from '@/components/ui/link'
import { useLacuna } from '@/features/dashboard/hooks/useDashboard'
import { metaDoMunicipio, metasService } from '@/features/municipalities/metas'
import { gapService } from '@/services'
import { AvisoDeCobertura } from '@/features/municipalities/componentes/AvisoDeCobertura'
import {
  ROTULO_DA_SITUACAO,
  SITUACOES_DE_CONTATO,
  contatoDoMunicipio,
  contatosService,
  type SituacaoDeContato,
} from '@/features/municipalities/contatos'
import {
  montarListaDeChamada,
  prioridadeDaLinha,
  type LinhaDeChamada,
  type Prioridade,
} from '@/features/municipalities/quemChamar'
import { healthUnitService } from '@/services'
import { queryKeys } from '@/services/queryKeys'
import { useAuthStore } from '@/stores/authStore'
import { useFilterStore } from '@/stores/filterStore'

const POR_VEZ = 20
const CONFIANCA: Record<string, string> = {
  ALTA: 'Alta',
  MEDIA: 'Média',
  BAIXA: 'Baixa',
  INDETERMINADA: 'Indeterminada',
}
const n = (v: number) => v.toLocaleString('pt-BR')
const pct = (v: number | null) => (v === null ? 'Sem dado' : `${v.toFixed(1).replace('.', ',')}%`)

const PRIORIDADE_ROTULO: Record<Prioridade, string> = {
  alta: 'Alta',
  media: 'Média',
  baixa: 'Baixa',
}
const PRIORIDADE_COR: Record<Prioridade, string> = {
  alta: 'bg-tint-critical text-tint-critical-fg',
  media: 'bg-tint-warning text-tint-warning-fg',
  baixa: 'bg-muted text-foreground-secondary',
}

interface MunicipioProps {
  linha: LinhaDeChamada
  prioridade: Prioridade
  /** Como a cobertura muda para o ano seguinte, quando ele existe. */
  evolucao: string | null
  contato: ReturnType<typeof contatoDoMunicipio>
  onGravarContato: (codIbge: string, situacao: SituacaoDeContato, observacao: string | null) => void
  meta: { valor: number; definida: boolean }
  podeEditar: boolean
  gravando: boolean
  onGravar: (codIbge: string, valor: number) => void
}

const COR_DA_SITUACAO: Record<SituacaoDeContato, string> = {
  a_contatar: 'bg-tint-warning text-tint-warning-fg',
  contatado: 'bg-tint-info text-tint-info-fg',
  em_acao: 'bg-tint-info text-tint-info-fg',
  concluido: 'bg-tint-good text-tint-good-fg',
}

/** O mesmo grid nas colunas do cabeçalho e de cada linha, para tudo ficar alinhado. */
const COLUNAS =
  'xl:grid-cols-[minmax(0,2.2fr)_7.5rem_minmax(0,1.3fr)_minmax(0,1.7fr)_6rem_8.5rem_2.5rem]'

function Municipio({
  linha,
  prioridade,
  evolucao,
  contato,
  onGravarContato,
  meta,
  podeEditar,
  gravando,
  onGravar,
}: MunicipioProps) {
  const { lacuna, ativas, semRegistro, cobertura } = linha
  const [valorMeta, setValorMeta] = useState(String(meta.valor))
  const [aberto, setAberto] = useState(false)
  const atingida = cobertura !== null && cobertura >= meta.valor
  const largura = cobertura === null ? 0 : Math.max(0, Math.min(100, cobertura))
  return (
    <li className="border-border/70 bg-surface shadow-card rounded-2xl border">
      <div className={`grid grid-cols-2 items-center gap-x-4 gap-y-3 p-4 ${COLUNAS}`}>
        {/* Município */}
        <div className="col-span-2 min-w-0 xl:col-span-1">
          <NavLink
            to={`/municipios/${lacuna.municipalityId}`}
            className="text-foreground block truncate font-semibold hover:underline"
          >
            {lacuna.name}
          </NavLink>
          <p className="text-foreground-muted text-xs">
            {lacuna.uf} · confiança{' '}
            {(CONFIANCA[lacuna.confiabilidade] ?? lacuna.confiabilidade).toLowerCase()}
          </p>
        </div>

        {/* Prioridade */}
        <div>
          <span
            className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${PRIORIDADE_COR[prioridade]}`}
          >
            {PRIORIDADE_ROTULO[prioridade]}
          </span>
        </div>

        {/* Faltam */}
        <div className="text-right xl:text-left">
          <p className="text-foreground text-lg leading-tight font-bold tabular-nums">
            {lacuna.faltam === null ? 'Indeterminado' : n(lacuna.faltam)}
            {lacuna.faltam === null ? null : (
              <span className="text-foreground-secondary text-xs font-normal"> pessoas</span>
            )}
          </p>
          <p className="text-foreground-muted text-xs tabular-nums">
            entre {n(lacuna.faltamMin)} e {n(lacuna.faltamMax)}
          </p>
        </div>

        {/* Cobertura x meta */}
        <div className="col-span-2 min-w-0 xl:col-span-1">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="text-foreground font-semibold tabular-nums">{pct(cobertura)}</span>
            <span className="text-foreground-muted">
              meta {pct(meta.valor).replace(',0%', '%')}
              {cobertura === null
                ? ''
                : atingida
                  ? ' · atingida'
                  : ` · faltam ${(meta.valor - cobertura).toFixed(1).replace('.', ',')} p.p.`}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={`Cobertura de ${lacuna.name} frente à meta`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(largura)}
            className="bg-surface-sunken relative mt-1.5 h-2 rounded-full"
          >
            <span
              className={`absolute inset-y-0 left-0 rounded-full ${atingida ? 'bg-status-good' : 'bg-primary'}`}
              style={{ width: `${largura}%` }}
            />
            <span
              aria-hidden="true"
              className="bg-foreground-muted absolute -top-0.5 h-3 w-px"
              style={{ left: `${Math.min(100, meta.valor)}%` }}
            />
          </div>
        </div>

        {/* Unidades */}
        <div className="text-xs xl:text-sm">
          <p className="text-foreground-muted xl:hidden">Unidades</p>
          <p className="text-foreground tabular-nums">
            {linha.redeCobre ? (
              <>
                {ativas.length}
                {semRegistro.length ? (
                  <span className="text-foreground-muted"> (+{semRegistro.length})</span>
                ) : null}
              </>
            ) : (
              <span className="text-foreground-muted">Sem dado</span>
            )}
          </p>
        </div>

        {/* Contato */}
        <div className="text-right xl:text-left">
          <span
            className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${COR_DA_SITUACAO[contato.situacao]}`}
          >
            {ROTULO_DA_SITUACAO[contato.situacao]}
          </span>
        </div>

        {/* Abrir detalhes */}
        <div className="col-span-2 flex justify-end xl:col-span-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-expanded={aberto}
            aria-label={
              aberto ? `Fechar detalhes de ${lacuna.name}` : `Abrir detalhes de ${lacuna.name}`
            }
            onClick={() => setAberto((v) => !v)}
          >
            <ChevronDown
              className={`size-4 transition-transform ${aberto ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </Button>
        </div>
      </div>

      {aberto ? (
        <div className="border-border space-y-4 border-t p-4">
          {evolucao ? (
            <p className="text-foreground-secondary text-sm">Evolução: {evolucao}.</p>
          ) : null}
          <div className="grid gap-4 lg:grid-cols-2">
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                const dados = new FormData(e.currentTarget)
                const observacao = String(dados.get('observacao') ?? '').trim()
                onGravarContato(
                  lacuna.municipalityId,
                  String(dados.get('situacao')) as SituacaoDeContato,
                  observacao || null,
                )
              }}
            >
              <label className="text-foreground-secondary flex flex-col gap-1 text-xs">
                Situação do contato
                <SeletorSimples
                  name="situacao"
                  defaultValue={contato.situacao}
                  ariaLabel="Situação do contato"
                  className="w-40"
                  opcoes={SITUACOES_DE_CONTATO.map((situacao) => ({
                    value: situacao,
                    label: ROTULO_DA_SITUACAO[situacao],
                  }))}
                />
              </label>
              <label className="text-foreground-secondary flex min-w-0 flex-1 flex-col gap-1 text-xs">
                Observação
                <input
                  name="observacao"
                  maxLength={500}
                  defaultValue={contato.observacao ?? ''}
                  className="border-border bg-background text-foreground h-10 min-w-0 rounded-lg border px-3 text-sm"
                />
              </label>
              <Button type="submit" variant="outline" size="toque" disabled={gravando}>
                Salvar contato
              </Button>
            </form>
            {podeEditar ? (
              <form
                className="flex flex-wrap items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  onGravar(lacuna.municipalityId, Number(valorMeta.replace(',', '.')))
                }}
              >
                <label className="text-foreground-secondary flex flex-col gap-1 text-xs">
                  Meta de cobertura (%)
                  <input
                    type="number"
                    min="0.1"
                    max="100"
                    step="0.1"
                    value={valorMeta}
                    onChange={(e) => setValorMeta(e.target.value)}
                    className="border-border bg-background text-foreground h-10 w-28 rounded-lg border px-3 text-sm"
                  />
                </label>
                <Button type="submit" variant="outline" size="toque" disabled={gravando}>
                  Salvar meta
                </Button>
                {meta.definida ? null : (
                  <span className="text-foreground-muted pb-2 text-xs">
                    Hoje é a referência de 90%.
                  </span>
                )}
              </form>
            ) : null}
          </div>
          {ativas.length > 0 ? (
            <div>
              <p className="text-foreground-muted mb-1 text-xs font-semibold uppercase">
                Unidades que vacinaram no ano
              </p>
              <ul className="divide-border divide-y text-sm">
                {ativas.map((u) => (
                  <li
                    key={u.id}
                    className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 py-1.5"
                  >
                    <span className="min-w-0 break-words">
                      <span className="text-foreground block">{u.name}</span>
                      {u.address || u.phone ? (
                        <span className="text-foreground-muted block text-xs">
                          {[u.address, u.phone].filter(Boolean).join(' · ')}
                        </span>
                      ) : null}
                    </span>
                    <span className="text-foreground-secondary tabular-nums">
                      {n(u.peopleInPeriod)} pessoas · {n(u.dosesInPeriod)} doses
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}

/**
 * Lista de quem chamar (item 6 de ANALISE-DE-UTILIDADE): por município, quantas
 * pessoas de 9 a 14 anos faltam vacinar, e as unidades onde a vacinação já
 * acontece. Agregada, não nominal — a base não tem pessoas.
 */
export function QuemChamarPage() {
  const lacuna = useLacuna()
  const usuario = useAuthStore((s) => s.user)
  const periodo = useFilterStore((s) => s.applied.period)
  const filtrosAplicados = useFilterStore((s) => s.applied)
  /* Ano da lacuna: o do período aplicado; sem ano claro, o último publicado (2025). */
  const ano = Number(periodo.match(/\d{4}/)?.[0]) || 2025
  const queryClient = useQueryClient()
  /* As unidades do país inteiro no ano da lista (sem estado, a API assumia SP). */
  const filtrosDaRede = { ...filtrosAplicados, uf: null, municipalityId: null, period: `${ano}-${ano}` }
  const rede = useQuery({
    queryKey: queryKeys.healthUnits(filtrosDaRede),
    queryFn: () => healthUnitService.overview(filtrosDaRede),
  })
  const metas = useQuery({ queryKey: ['metas', ano], queryFn: () => metasService.doAno(ano) })
  const contatos = useQuery({
    queryKey: ['contatos', ano],
    queryFn: () => contatosService.doAno(ano),
  })
  const anoSeguinte = ano + 1
  const lacunaSeguinte = useQuery({
    queryKey: ['lacuna-seguinte', anoSeguinte],
    queryFn: () =>
      gapService.byMunicipality({ ...filtrosAplicados, period: `${anoSeguinte}-${anoSeguinte}` }),
  })
  const coberturaSeguinte = new Map(
    (lacunaSeguinte.data?.items ?? []).map((i) => [
      i.municipalityId,
      i.popAlvo > 0 ? (i.vacinados / i.popAlvo) * 100 : null,
    ]),
  )
  const evolucaoDoMunicipio = (codIbge: string, coberturaAtual: number | null): string | null => {
    const seguinte = coberturaSeguinte.get(codIbge) ?? null
    if (coberturaAtual === null || seguinte === null) return null
    const fmtPct = (v: number) => `${v.toFixed(1).replace('.', ',')}%`
    return `cobertura de ${fmtPct(coberturaAtual)} em ${ano} e ${fmtPct(seguinte)} em ${anoSeguinte}${anoSeguinte >= 2026 ? ' (ano parcial, ainda em andamento)' : ''}`
  }
  const gravarContato = useMutation({
    mutationFn: (v: { codIbge: string; situacao: SituacaoDeContato; observacao: string | null }) =>
      contatosService.gravar(v.codIbge, ano, v.situacao, v.observacao),
    onSuccess: () => {
      toast.success(`Situação do contato salva em ${ano}.`)
      return queryClient.invalidateQueries({ queryKey: ['contatos', ano] })
    },
    onError: () => toast.error('Não foi possível salvar o contato. Tente de novo.'),
  })
  const gravarMeta = useMutation({
    mutationFn: ({ codIbge, valor }: { codIbge: string; valor: number }) =>
      metasService.gravar(codIbge, ano, valor),
    onSuccess: () => {
      toast.success(`Meta de ${ano} salva.`)
      return queryClient.invalidateQueries({ queryKey: ['metas', ano] })
    },
    onError: () => toast.error('Não foi possível salvar a meta. Tente de novo.'),
  })
  const [busca, setBusca] = useState('')
  const [mostrar, setMostrar] = useState(POR_VEZ)
  const [filtroPrioridade, setFiltroPrioridade] = useState<'todas' | Prioridade>('todas')
  const [filtroContato, setFiltroContato] = useState<'todos' | SituacaoDeContato>('todos')
  const [ordem, setOrdem] = useState<'faltam' | 'cobertura' | 'nome'>('faltam')

  const linhas = useMemo(
    () => montarListaDeChamada(lacuna.data?.items ?? [], rede.data?.units ?? []),
    [lacuna.data, rede.data],
  )
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  const prioridadeDe = (l: LinhaDeChamada) =>
    prioridadeDaLinha(
      l.cobertura,
      l.lacuna.faltam,
      metaDoMunicipio(metas.data, l.lacuna.municipalityId).valor,
    )
  const filtradas = linhas
    .filter((l) => !termo || l.lacuna.name.toLocaleLowerCase('pt-BR').includes(termo))
    .filter((l) => filtroPrioridade === 'todas' || prioridadeDe(l) === filtroPrioridade)
    .filter(
      (l) =>
        filtroContato === 'todos' ||
        contatoDoMunicipio(contatos.data, l.lacuna.municipalityId).situacao === filtroContato,
    )
    .toSorted((a, b) =>
      ordem === 'nome'
        ? a.lacuna.name.localeCompare(b.lacuna.name, 'pt-BR')
        : ordem === 'cobertura'
          ? (a.cobertura ?? 999) - (b.cobertura ?? 999)
          : (b.lacuna.faltam ?? -1) - (a.lacuna.faltam ?? -1),
    )
  const aContatar = linhas.filter(
    (l) => contatoDoMunicipio(contatos.data, l.lacuna.municipalityId).situacao === 'a_contatar',
  ).length
  const resumo = lacuna.data?.summary
  const contagemPorPrioridade = { alta: 0, media: 0, baixa: 0 }
  for (const l of linhas) {
    const p = prioridadeDaLinha(
      l.cobertura,
      l.lacuna.faltam,
      metaDoMunicipio(metas.data, l.lacuna.municipalityId).valor,
    )
    contagemPorPrioridade[p] += 1
  }

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Lista de quem chamar (por município)',
    snapshot: {
      faltam: resumo?.faltam ?? null,
      municipiosComNumero: resumo?.municipiosComNumero ?? null,
    },
  })



  const carregando = lacuna.isPending || rede.isPending
  const erro = lacuna.isError ? lacuna : rede.isError ? rede : null

  return (
    <div className="hpv-page">
      <PageHeader
        title="Lista de quem chamar"
        description="Os municípios onde mais gente de 9 a 14 anos falta vacinar, em ordem de prioridade, com as unidades que já vacinam lá."
        actions={
          <AcoesDeDados conjunto="lacuna-municipio" desabilitado={filtradas.length === 0} />
        }
      />

      <details className="bg-tint-info text-tint-info-fg text-small rounded-lg px-4 py-3">
        <summary className="flex min-h-8 cursor-pointer items-center gap-2 font-semibold">
          <Info className="size-4 shrink-0" aria-hidden="true" />
          Como ler esta lista
        </summary>
        <p className="mt-2 pl-6">
          É uma lista agregada, não nominal: a base não tem nome, endereço nem telefone. Ela traz,
          por município, quantas pessoas de 9 a 14 anos ainda não têm a 1ª dose, com a faixa
          provável. A lacuna não é repartida por unidade; as unidades são as que aplicaram dose no
          ano, para organizar a busca ativa. A prioridade é <b>alta</b> quando faltam 10 mil pessoas
          ou mais e a cobertura está abaixo da meta, e <b>média</b> a partir de mil pessoas. Desde
          2024 a rotina é de dose única, então "atrasado no esquema" por pessoa não existe aqui.
        </p>
      </details>

      <GlobalFilters />

      {erro ? (
        <ErrorState error={erro.error} onRetry={() => void erro.refetch()} />
      ) : carregando ? (
        <LoadingSkeletons kpis={3} tableRows={6} tableColumns={4} />
      ) : (
        <>
          <AvisoDeCobertura
            anoReferencia={resumo?.anoReferencia}
            municipiosComNumero={resumo?.municipiosComNumero}
          />

          {resumo ? (
            <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Resumo da lista">
              {[
                [
                  'Faltam vacinar',
                  n(resumo.faltam),
                  `em ${n(resumo.municipiosComNumero)} municípios com número · ${resumo.anoReferencia}`,
                ],
                [
                  'Prioridade alta',
                  n(contagemPorPrioridade.alta),
                  'municípios com 10 mil ou mais pessoas faltando',
                ],
                [
                  'Prioridade média',
                  n(contagemPorPrioridade.media),
                  'municípios com mil ou mais pessoas faltando',
                ],
                ['Ainda a contatar', n(aContatar), `de ${n(linhas.length)} municípios da lista`],
              ].map(([rotulo, valor, nota]) => (
                <div
                  key={rotulo}
                  className="border-border/70 bg-surface shadow-card rounded-2xl border p-4"
                >
                  <dt className="text-foreground-muted text-xs font-medium">{rotulo}</dt>
                  <dd className="text-foreground mt-1 text-2xl font-semibold tabular-nums">
                    {valor}
                  </dd>
                  <p className="text-foreground-secondary mt-0.5 text-xs">{nota}</p>
                </div>
              ))}
            </dl>
          ) : null}

          <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_11rem_11rem_12rem]">
            <label className="relative block">
              <Search
                className="text-foreground-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={busca}
                onChange={(e) => {
                  setBusca(e.target.value)
                  setMostrar(POR_VEZ)
                }}
                placeholder="Buscar município pelo nome"
                aria-label="Buscar município na lista"
                className="border-input bg-surface text-foreground focus-visible:ring-ring h-10 w-full rounded-lg border pr-3 pl-9 text-base focus-visible:ring-2 focus-visible:outline-none sm:text-sm"
              />
            </label>
            <SeletorSimples
              value={filtroPrioridade}
              onChange={(v) => {
                setFiltroPrioridade(v as typeof filtroPrioridade)
                setMostrar(POR_VEZ)
              }}
              ariaLabel="Filtrar por prioridade"
              opcoes={[
                { value: 'todas', label: 'Toda prioridade' },
                { value: 'alta', label: 'Prioridade alta' },
                { value: 'media', label: 'Prioridade média' },
                { value: 'baixa', label: 'Prioridade baixa' },
              ]}
            />
            <SeletorSimples
              value={filtroContato}
              onChange={(v) => {
                setFiltroContato(v as typeof filtroContato)
                setMostrar(POR_VEZ)
              }}
              ariaLabel="Filtrar por situação do contato"
              opcoes={[
                { value: 'todos', label: 'Todo contato' },
                ...SITUACOES_DE_CONTATO.map((s) => ({ value: s, label: ROTULO_DA_SITUACAO[s] })),
              ]}
            />
            <SeletorSimples
              value={ordem}
              onChange={(v) => setOrdem(v as typeof ordem)}
              ariaLabel="Ordenar a lista"
              opcoes={[
                { value: 'faltam', label: 'Mais pessoas faltando' },
                { value: 'cobertura', label: 'Menor cobertura' },
                { value: 'nome', label: 'Nome' },
              ]}
            />
          </div>

          {filtradas.length === 0 ? (
            <EmptyState
              title="Nenhum município nesta lista"
              description="Nenhum município corresponde à busca e aos filtros escolhidos."
            />
          ) : (
            <section aria-label="Municípios para chamar">
              <div
                aria-hidden="true"
                className={`text-foreground-muted hidden grid-cols-2 gap-x-4 px-4 pb-2 text-xs font-semibold tracking-wide uppercase xl:grid ${COLUNAS}`}
              >
                <span>Município</span>
                <span>Prioridade</span>
                <span>Faltam vacinar</span>
                <span>Cobertura e meta</span>
                <span>Unidades</span>
                <span>Contato</span>
                <span />
              </div>
              <ol className="hpv-lista-longa space-y-2">
                {filtradas.slice(0, mostrar).map((linha) => (
                  <Municipio
                    key={linha.lacuna.municipalityId}
                    linha={linha}
                    evolucao={evolucaoDoMunicipio(linha.lacuna.municipalityId, linha.cobertura)}
                    contato={contatoDoMunicipio(contatos.data, linha.lacuna.municipalityId)}
                    onGravarContato={(codIbge, situacao, observacao) =>
                      gravarContato.mutate({ codIbge, situacao, observacao })
                    }
                    prioridade={prioridadeDe(linha)}
                    meta={metaDoMunicipio(metas.data, linha.lacuna.municipalityId)}
                    podeEditar={usuario?.role === 'administrador'}
                    gravando={gravarMeta.isPending}
                    onGravar={(codIbge, valor) => gravarMeta.mutate({ codIbge, valor })}
                  />
                ))}
              </ol>
              <div className="text-foreground-muted mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  Mostrando {n(Math.min(mostrar, filtradas.length))} de {n(filtradas.length)}
                </span>
                {mostrar < filtradas.length ? (
                  <Button
                    variant="outline"
                    size="toque"
                    className="w-full sm:w-auto"
                    onClick={() => setMostrar((m) => m + POR_VEZ)}
                  >
                    Mostrar mais ({n(filtradas.length - mostrar)} restantes)
                  </Button>
                ) : null}
              </div>
            </section>
          )}
        </>
      )}

      <RodapeDaFonte
        indicador="municipios-quem-chamar"
        source={lacuna.data?.source}
        sourceUrl={lacuna.data?.sourceUrl ?? undefined}
        period={lacuna.data?.period}
      />
    </div>
  )
}
