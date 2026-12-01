import { apiRequest } from '@/services/apiClient'
import type { GlobalFilters } from '@/stores/filterStore'
import type { Permission } from '@/types/auth'

export interface ExportSource {
  id: string
  name: string
  group: string
  permission: Permission
  path: string
  scope: 'recorte' | 'instalação' | 'conta'
  note?: string
  query?: Record<string, string | number>
}

export const EXPORT_SOURCES: ExportSource[] = [
  {
    id: 'dashboard',
    name: 'Visão geral e indicadores',
    group: 'Território',
    permission: 'dashboard.ver',
    path: '/dashboard',
    scope: 'recorte',
  },
  {
    id: 'municipios',
    name: 'Todos os municípios',
    group: 'Território',
    permission: 'municipios.ver',
    path: '/municipios',
    scope: 'recorte',
    query: { tamanho: 6000, pagina: 1 },
  },
  {
    id: 'ficha',
    name: 'Ficha do município selecionado',
    group: 'Território',
    permission: 'municipios.ver',
    path: '/municipios/:id',
    scope: 'recorte',
    note: 'Selecione um município nos filtros.',
  },
  {
    id: 'comparacao',
    name: 'Comparação entre municípios',
    group: 'Território',
    permission: 'comparacao.ver',
    path: '/municipios',
    scope: 'recorte',
    query: { tamanho: 6000, pagina: 1 },
    note: 'Indicadores de todos os municípios do recorte para comparação em planilha.',
  },
  {
    id: 'mapa',
    name: 'Dados do mapa',
    group: 'Território',
    permission: 'mapa.ver',
    path: '/mapa',
    scope: 'recorte',
    query: { indicador: 'cobertura-atual' },
  },
  {
    id: 'lacuna',
    name: 'Lacuna vacinal e quem chamar',
    group: 'Território',
    permission: 'municipios.ver',
    path: '/lacuna',
    scope: 'recorte',
  },
  {
    id: 'cobertura',
    name: 'Cobertura vacinal',
    group: 'Vacinação',
    permission: 'cobertura.ver',
    path: '/cobertura',
    scope: 'recorte',
  },
  {
    id: 'coortes',
    name: 'Coortes e faixas etárias',
    group: 'Vacinação',
    permission: 'cobertura.ver',
    path: '/coortes',
    scope: 'recorte',
  },
  {
    id: 'doses',
    name: 'Doses e esquema vacinal',
    group: 'Vacinação',
    permission: 'cobertura.ver',
    path: '/doses',
    scope: 'recorte',
  },
  {
    id: 'unidades',
    name: 'Rede de unidades de saúde',
    group: 'Vacinação',
    permission: 'municipios.ver',
    path: '/unidades',
    scope: 'instalação',
    note: 'Rede completa fornecida pela instalação. Pode levar mais tempo.',
  },
  {
    id: 'risco',
    name: 'Risco, diagnóstico e prioridades',
    group: 'Análises',
    permission: 'risco.ver',
    path: '/risco',
    scope: 'recorte',
  },
  {
    id: 'predicoes',
    name: 'Predições e séries',
    group: 'Análises',
    permission: 'predicoes.ver',
    path: '/predicoes',
    scope: 'recorte',
    query: { horizonte: 3 },
  },
  {
    id: 'cenarios',
    name: 'Cenários',
    group: 'Análises',
    permission: 'predicoes.ver',
    path: '/cenarios',
    scope: 'instalação',
  },
  {
    id: 'anomalias',
    name: 'Anomalias',
    group: 'Análises',
    permission: 'risco.ver',
    path: '/anomalias',
    scope: 'instalação',
  },
  {
    id: 'campanhas',
    name: 'Campanhas',
    group: 'Operação',
    permission: 'campanhas.ver',
    path: '/campanhas',
    scope: 'instalação',
  },
  {
    id: 'alertas',
    name: 'Alertas da conta',
    group: 'Operação',
    permission: 'alertas.ver',
    path: '/alertas',
    scope: 'conta',
  },
  {
    id: 'fontes',
    name: 'Fontes de dados',
    group: 'Ciência e qualidade',
    permission: 'dados.ver',
    path: '/dados/fontes',
    scope: 'instalação',
  },
  {
    id: 'metodologia',
    name: 'Metodologia e glossário',
    group: 'Ciência e qualidade',
    permission: 'dados.ver',
    path: '/metodologia',
    scope: 'instalação',
  },
  {
    id: 'qualidade',
    name: 'Qualidade da base',
    group: 'Ciência e qualidade',
    permission: 'dados.ver',
    path: '/dados/qualidade',
    scope: 'instalação',
  },
  {
    id: 'procedencia',
    name: 'Proveniência da base',
    group: 'Ciência e qualidade',
    permission: 'dados.ver',
    path: '/dados/procedencia',
    scope: 'instalação',
  },
  {
    id: 'margem',
    name: 'Margem de erro',
    group: 'Ciência e qualidade',
    permission: 'dados.ver',
    path: '/dados/margem-erro',
    scope: 'instalação',
  },
  {
    id: 'modelo',
    name: 'Modelo e métricas',
    group: 'Ciência e qualidade',
    permission: 'modelos.ver',
    path: '/modelos/ativo',
    scope: 'instalação',
  },
  {
    id: 'experimentos',
    name: 'Experimentos',
    group: 'Ciência e qualidade',
    permission: 'modelos.experimentos.ver',
    path: '/modelos/experimentos',
    scope: 'instalação',
  },
  {
    id: 'conversas',
    name: 'Minhas conversas com a Nira',
    group: 'Minha conta',
    permission: 'assistente.usar',
    path: '/assistente/conversas',
    scope: 'conta',
    note: 'Inclui as mensagens das suas conversas. A consulta é sequencial e pode levar alguns minutos.',
  },
  {
    id: 'perfil',
    name: 'Meu perfil',
    group: 'Minha conta',
    permission: 'dashboard.ver',
    path: '/me',
    scope: 'conta',
  },
  {
    id: 'preferencias',
    name: 'Minhas configurações',
    group: 'Minha conta',
    permission: 'dashboard.ver',
    path: '/me/preferencias',
    scope: 'conta',
  },
  {
    id: 'usuarios',
    name: 'Usuários',
    group: 'Administração',
    permission: 'admin.usuarios',
    path: '/admin/usuarios',
    scope: 'instalação',
  },
  {
    id: 'auditoria',
    name: 'Auditoria de acessos',
    group: 'Administração',
    permission: 'admin.auditoria',
    path: '/admin/logs',
    scope: 'instalação',
    query: { limite: 1000 },
    note: 'Até os 1.000 registros mais recentes disponibilizados pela API.',
  },
  {
    id: 'sistema',
    name: 'Serviços e sistema',
    group: 'Administração',
    permission: 'admin.sistema',
    path: '/admin/sistema',
    scope: 'instalação',
  },
]

export async function loadExportSource(
  source: ExportSource,
  filters: GlobalFilters,
  signal: AbortSignal,
): Promise<unknown> {
  if (source.id === 'ficha' && !filters.municipalityId)
    throw new Error('Selecione um município nos filtros para exportar a ficha.')
  if (source.id === 'metodologia') {
    const [{ CAPITULOS }, { GLOSSARY }] = await Promise.all([
      import('@/features/methodology/conteudo'),
      import('@/constants/scientificGlossary'),
    ])
    return { capitulos: CAPITULOS, glossario: GLOSSARY }
  }
  const query =
    source.scope === 'recorte'
      ? {
          periodo: filters.period,
          uf: filters.uf ?? 'todos',
          municipio: filters.municipalityId,
          faixaEtaria: filters.ageGroup,
          sexo: filters.sex,
          dose: filters.dose,
          ...source.query,
        }
      : source.query
  const data = await apiRequest<unknown>(source.path.replace(':id', filters.municipalityId ?? ''), {
    query,
    signal,
  })
  if (source.id === 'conversas') {
    if (!Array.isArray(data)) throw new Error('A API retornou uma lista de conversas inválida.')
    const conversations: unknown[] = []
    for (const conversation of data) {
      if (typeof conversation?.id !== 'string')
        throw new Error('Uma conversa não possui identificador válido para exportação.')
      conversations.push(
        await apiRequest<unknown>(`/assistente/conversas/${encodeURIComponent(conversation.id)}`, {
          signal,
        }),
      )
    }
    return conversations
  }
  if (source.id === 'municipios' || source.id === 'comparacao') {
    const page = data as { items?: unknown[]; total?: number }
    if (page.total != null && (page.items?.length ?? 0) < page.total)
      throw new Error(
        'A API retornou uma lista parcial. A exportação foi interrompida para não omitir municípios.',
      )
  }
  return data
}
