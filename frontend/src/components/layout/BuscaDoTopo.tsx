import { useEffect, useRef, useState, type ComponentType } from 'react'
import { useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import {
  Activity,
  ArrowUpRight,
  Bell,
  Building2,
  Database,
  FileSpreadsheet,
  Search,
  TrendingUp,
  Syringe,
} from 'lucide-react'
import { IrisLogo, SparkIcon } from '@/components/ai/SparkIcon'

import { ALL_NAV_ITEMS } from '@/constants/navigation'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { municipalityService } from '@/services'
import { queryKeys } from '@/services/queryKeys'
import { useAuthStore } from '@/stores/authStore'
import { useAssistantStore } from '@/stores/assistantStore'
import { buscar } from '@/utils/busca'
import { formatPercent } from '@/utils/format'

interface ItemDoCatalogo {
  id: string
  titulo: string
  descricao: string
  to: string
  categoria: 'indicadores' | 'fontes' | 'acoes'
  palavrasChave: string[]
  icon: ComponentType<{ className?: string }>
}

const CATALOGO_SISTEMA: ItemDoCatalogo[] = [
  // Indicadores
  {
    id: 'ind-cobertura',
    titulo: 'Cobertura Vacinal HPV',
    descricao: 'Histórico, metas e estratificação por dose, sexo e idade',
    to: '/cobertura-vacinal',
    categoria: 'indicadores',
    palavrasChave: ['cobertura', 'vacina', 'hpv', 'porcentagem', 'meta', 'dose'],
    icon: Syringe,
  },
  {
    id: 'ind-doses',
    titulo: 'Doses e Esquemas Vacinais',
    descricao: 'Doses aplicadas (D1, D2, DU) e taxa de abandono vacinal',
    to: '/doses',
    categoria: 'indicadores',
    palavrasChave: ['doses', 'abandono', 'esquema', 'primeira dose', 'segunda dose', 'dose unica'],
    icon: Activity,
  },
  {
    id: 'ind-coortes',
    titulo: 'Coortes de Nascença',
    descricao: 'Acompanhamento longitudinal de cobertura por ano de nascimento',
    to: '/coortes',
    categoria: 'indicadores',
    palavrasChave: ['coortes', 'idade', 'nascimento', 'longitudinal', 'evolucao'],
    icon: Activity,
  },
  {
    id: 'ind-predicoes',
    titulo: 'Predições de Cobertura',
    descricao: 'Modelos estatísticos e estimativas futuras com IC 95%',
    to: '/predicoes',
    categoria: 'indicadores',
    palavrasChave: ['predicao', 'previsao', 'futuro', 'modelo', 'tendencia', 'estimativa'],
    icon: TrendingUp,
  },
  {
    id: 'ind-risco',
    titulo: 'Classificação de Risco',
    descricao: 'Estratificação de vulnerabilidade municipal',
    to: '/risco',
    categoria: 'indicadores',
    palavrasChave: ['risco', 'vulnerabilidade', 'critico', 'classificacao', 'prioridade'],
    icon: Activity,
  },
  {
    id: 'ind-anomalias',
    titulo: 'Detecção de Anomalias',
    descricao: 'Desvios estatísticos atípicos em registros e envios',
    to: '/anomalias',
    categoria: 'indicadores',
    palavrasChave: ['anomalias', 'desvios', 'outliers', 'inconsistencias'],
    icon: Activity,
  },
  // Fontes de Dados
  {
    id: 'fonte-sipni',
    titulo: 'SI-PNI (DataSUS)',
    descricao: 'Sistema de Informações do Programa Nacional de Imunizações',
    to: '/dados/fontes',
    categoria: 'fontes',
    palavrasChave: ['sipni', 'datasus', 'pni', 'imunizacoes', 'sistema'],
    icon: Database,
  },
  {
    id: 'fonte-rnds',
    titulo: 'RNDS (Rede Nacional de Dados)',
    descricao: 'Registros nominais e interoperabilidade nacional em saúde',
    to: '/dados/fontes',
    categoria: 'fontes',
    palavrasChave: ['rnds', 'rede nacional', 'nominal', 'interoperabilidade'],
    icon: Database,
  },
  {
    id: 'fonte-sinasc',
    titulo: 'SINASC (Nascidos Vivos)',
    descricao: 'Denominadores populacionais de nascidos vivos para coortes',
    to: '/dados/fontes',
    categoria: 'fontes',
    palavrasChave: ['sinasc', 'nascidos', 'vivos', 'denominador', 'populacao'],
    icon: Database,
  },
  {
    id: 'fonte-ibge',
    titulo: 'IBGE (Demografia e Territórios)',
    descricao: 'Bases demográficas oficiais e códigos territoriais dos municípios',
    to: '/dados/fontes',
    categoria: 'fontes',
    palavrasChave: ['ibge', 'censo', 'demografia', 'populacao', 'estimativa', 'codigo', 'ibge'],
    icon: Database,
  },
  // Ações Rápidas
  {
    id: 'acao-iris',
    titulo: 'Consultar a Nira',
    descricao: 'Tirar dúvidas e analisar os dados do recorte',
    to: '/iris',
    categoria: 'acoes',
    palavrasChave: ['iris', 'ia', 'inteligencia', 'assistente', 'perguntar', 'chat'],
    icon: SparkIcon,
  },
  {
    id: 'acao-alertas',
    titulo: 'Alertas Ativos',
    descricao: 'Verificar alertas críticos e notificações de vigilância',
    to: '/alertas',
    categoria: 'acoes',
    palavrasChave: ['alertas', 'notificacoes', 'avisos', 'urgente', 'critico'],
    icon: Bell,
  },
  {
    id: 'acao-quem-chamar',
    titulo: 'Lista de Prioridade (Quem Chamar)',
    descricao: 'Identificar municípios que demandam busca ativa de vacinação',
    to: '/municipios/quem-chamar',
    categoria: 'acoes',
    palavrasChave: ['quem chamar', 'prioridade', 'busca ativa', 'contato', 'faltam'],
    icon: Activity,
  },
  {
    id: 'acao-relatorios',
    titulo: 'Relatórios e Exportação',
    descricao: 'Gerar relatórios analíticos em PDF e planilhas Excel',
    to: '/relatorios',
    categoria: 'acoes',
    palavrasChave: ['relatorios', 'exportar', 'excel', 'pdf', 'planilha', 'download'],
    icon: FileSpreadsheet,
  },
]

/**
 * Busca inteligente global: localiza qualquer elemento do sistema — municípios
 * por nome ou código IBGE, telas, indicadores epidemiológicos, fontes de dados e ações rápidas.
 */
export function BuscaDoTopo() {
  const navigate = useNavigate()
  const can = useAuthStore((state) => state.can)
  const [termo, setTermo] = useState('')
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const termoDevagar = useDebouncedValue(termo, 300)
  const consulta = termo.trim()

  const { data: municipios } = useQuery({
    queryKey: queryKeys.municipalitySearch(termoDevagar),
    queryFn: () => municipalityService.search(termoDevagar),
    enabled: aberto && termoDevagar.trim().length >= 2,
  })

  // Telas permitidas
  const paginas = consulta
    ? buscar(
        ALL_NAV_ITEMS.filter((item) => can(item.permission)),
        consulta,
        (item) => `${item.label} ${(item.keywords ?? []).join(' ')}`,
      ).slice(0, 4)
    : []

  // Municípios
  const cidades = consulta.length >= 2 ? (municipios ?? []).slice(0, 5) : []

  // Indicadores, fontes e ações do catálogo
  const catalogoFiltrado = consulta
    ? buscar(
        CATALOGO_SISTEMA,
        consulta,
        (item) => `${item.titulo} ${item.descricao} ${item.palavrasChave.join(' ')}`,
      ).slice(0, 5)
    : []

  const indicadores = catalogoFiltrado.filter((item) => item.categoria === 'indicadores')
  const fontes = catalogoFiltrado.filter((item) => item.categoria === 'fontes')
  const acoes = catalogoFiltrado.filter((item) => item.categoria === 'acoes')

  useEffect(() => {
    if (!aberto) return
    const aoApontar = (evento: PointerEvent) => {
      if (!raiz.current?.contains(evento.target as Node)) setAberto(false)
    }
    document.addEventListener('pointerdown', aoApontar)
    return () => document.removeEventListener('pointerdown', aoApontar)
  }, [aberto])

  const ir = (para: string) => {
    setAberto(false)
    setTermo('')
    void navigate(para)
  }

  const primeiro = cidades[0]
    ? `/municipios/${cidades[0].id}`
    : paginas[0]
      ? paginas[0].to
      : catalogoFiltrado[0]
        ? catalogoFiltrado[0].to
        : null

  const temResultados =
    cidades.length > 0 ||
    paginas.length > 0 ||
    indicadores.length > 0 ||
    fontes.length > 0 ||
    acoes.length > 0

  const mostrar = aberto && consulta.length > 0

  return (
    <div ref={raiz} className="relative w-full max-w-sm">
      <Search
        className="text-foreground-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        aria-hidden="true"
      />
      <input
        type="search"
        value={termo}
        onChange={(evento) => {
          setTermo(evento.target.value)
          setAberto(true)
        }}
        onFocus={() => setAberto(true)}
        onKeyDown={(evento) => {
          if (evento.key === 'Escape') setAberto(false)
          if (evento.key === 'Enter' && primeiro) ir(primeiro)
        }}
        placeholder="Buscar no HPVISION…"
        spellCheck={false}
        aria-label="Buscar município, indicador, tela ou fonte"
        className="border-border bg-surface text-foreground placeholder:text-foreground-muted focus-visible:ring-ring/30 h-10 w-full rounded-xl border pr-3 pl-9 text-sm outline-none focus-visible:ring-2"
      />

      {mostrar ? (
        <div className="hpv-popup shadow-raised border-border absolute top-full right-0 left-0 z-50 mt-2 max-h-[min(26rem,65dvh)] space-y-3 overflow-x-hidden overflow-y-auto rounded-2xl border p-2">
          {!temResultados ? (
            <div className="space-y-3 p-3 text-left">
              <p className="text-foreground text-sm font-semibold">Nenhum resultado</p>
              <p className="text-foreground-secondary text-xs leading-5 break-words">
                Não encontramos &ldquo;{consulta}&rdquo;. Tente outro nome ou código IBGE.
              </p>
              {can('assistente.usar') && (
                <button
                  type="button"
                  onClick={() => {
                    useAssistantStore.getState().setDraft(consulta)
                    ir('/iris')
                  }}
                  className="hover:bg-accent focus-visible:ring-ring text-foreground border-border flex min-h-11 w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2"
                >
                  <IrisLogo size="sm" className="size-5" />
                  <span className="min-w-0 flex-1">Perguntar à Nira</span>
                  <ArrowUpRight
                    className="text-foreground-muted size-4 shrink-0"
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
          ) : null}

          {/* Municípios */}
          {cidades.length > 0 ? (
            <div>
              <span className="text-micro text-foreground-muted block px-3 py-1 font-semibold tracking-wider uppercase">
                Municípios e Territórios
              </span>
              <div className="space-y-0.5">
                {cidades.map((municipio) => (
                  <button
                    key={municipio.id}
                    type="button"
                    onClick={() => ir(`/municipios/${municipio.id}`)}
                    className="hover:bg-accent flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors"
                  >
                    <div className="bg-primary/10 text-primary flex size-7 shrink-0 items-center justify-center rounded-lg">
                      <Building2 className="size-3.5" aria-hidden="true" />
                    </div>
                    <span className="min-w-0 flex-1 truncate">
                      <span className="text-foreground font-medium">{municipio.name}</span>
                      <span className="text-foreground-muted ml-1.5 text-xs">({municipio.uf})</span>
                    </span>
                    <span className="text-foreground-muted text-xs font-semibold tabular-nums">
                      {formatPercent(municipio.coverage, '—')}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* Telas do Sistema */}
          {paginas.length > 0 ? (
            <div>
              <span className="text-micro text-foreground-muted block px-3 py-1 font-semibold tracking-wider uppercase">
                Telas e Módulos
              </span>
              <div className="space-y-0.5">
                {paginas.map((item) => (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => ir(item.to)}
                    className="hover:bg-accent flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors"
                  >
                    <div className="bg-surface-alt text-foreground flex size-7 shrink-0 items-center justify-center rounded-lg">
                      <item.icon className="size-3.5" aria-hidden="true" />
                    </div>
                    <span className="text-foreground min-w-0 flex-1 truncate font-medium">
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* Indicadores */}
          {indicadores.length > 0 ? (
            <div>
              <span className="text-micro text-foreground-muted block px-3 py-1 font-semibold tracking-wider uppercase">
                Indicadores Epidemiológicos
              </span>
              <div className="space-y-0.5">
                {indicadores.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => ir(item.to)}
                    className="hover:bg-accent flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors"
                  >
                    <div className="bg-tint-serious/20 text-tint-serious-fg flex size-7 shrink-0 items-center justify-center rounded-lg">
                      <item.icon className="size-3.5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1 truncate">
                      <span className="text-foreground block font-medium">{item.titulo}</span>
                      <span className="text-micro text-foreground-muted block truncate">
                        {item.descricao}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* Fontes de Dados */}
          {fontes.length > 0 ? (
            <div>
              <span className="text-micro text-foreground-muted block px-3 py-1 font-semibold tracking-wider uppercase">
                Fontes e Qualidade
              </span>
              <div className="space-y-0.5">
                {fontes.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => ir(item.to)}
                    className="hover:bg-accent flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors"
                  >
                    <div className="bg-accent text-foreground flex size-7 shrink-0 items-center justify-center rounded-lg">
                      <item.icon className="size-3.5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1 truncate">
                      <span className="text-foreground block font-medium">{item.titulo}</span>
                      <span className="text-micro text-foreground-muted block truncate">
                        {item.descricao}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* Ações Rápidas */}
          {acoes.length > 0 ? (
            <div>
              <span className="text-micro text-foreground-muted block px-3 py-1 font-semibold tracking-wider uppercase">
                Ações Rápidas
              </span>
              <div className="space-y-0.5">
                {acoes.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => ir(item.to)}
                    className="hover:bg-accent flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors"
                  >
                    <div className="bg-primary/10 text-primary flex size-7 shrink-0 items-center justify-center rounded-lg">
                      <item.icon className="size-3.5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1 truncate">
                      <span className="text-foreground block font-medium">{item.titulo}</span>
                      <span className="text-micro text-foreground-muted block truncate">
                        {item.descricao}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
