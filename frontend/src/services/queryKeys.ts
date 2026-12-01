import type { MunicipalityListParams } from '@/services'
import type { GlobalFilters } from '@/stores/filterStore'
import type { MapIndicator } from '@/types/domain'

/**
 * Chaves de cache.
 *
 * Todas as consultas que compartilham os filtros globais os incluem na chave —
 * é isso que faz Dashboard, mapa, cobertura e risco reagirem juntos quando o
 * usuário aplica um filtro (item 88), sem nenhum código de sincronização.
 */
export const queryKeys = {
  dashboard: (filters: GlobalFilters) => ['dashboard', filters] as const,
  lacuna: (filters: GlobalFilters) => ['lacuna', filters] as const,
  municipalities: (filters: GlobalFilters, params: MunicipalityListParams) =>
    ['municipalities', filters, params] as const,
  municipality: (id: string, filters: GlobalFilters) => ['municipality', id, filters] as const,
  municipalitySearch: (term: string) => ['municipality-search', term] as const,
  /* Chave PRÓPRIA, e não a da busca: as duas consultam a mesma rota e devolvem
     formas diferentes. Compartilhar a chave faria o seletor servir à paleta uma
     lista sem cobertura, e a paleta servir ao seletor uma lista cortada em 20. */
  municipalitySelection: (term: string, uf: string | null) =>
    ['municipality-selection', term, uf ?? 'todos'] as const,
  map: (filters: GlobalFilters, indicator: MapIndicator) => ['map', filters, indicator] as const,
  predictions: (filters: GlobalFilters, horizon: number) =>
    ['predictions', filters, horizon] as const,
  risk: (filters: GlobalFilters) => ['risk', filters] as const,
  alerts: () => ['alerts'] as const,
  notifications: () => ['notifications'] as const,
  campaigns: () => ['campaigns'] as const,
  coverage: (filters: GlobalFilters) => ['coverage', filters] as const,
  dataSources: () => ['data-sources'] as const,
  completude: () => ['completude'] as const,
  exportacaoCatalogo: () => ['exportacao', 'catalogo'] as const,
  exportacaoConjunto: (id: string, periodo: string, uf: string, sexo: string) =>
    ['exportacao', id, periodo, uf, sexo] as const,
  dataQuality: () => ['data-quality'] as const,
  dataProvenance: () => ['data-provenance'] as const,
  margemDeErro: () => ['margem-erro'] as const,
  model: () => ['model'] as const,
  experiments: () => ['experiments'] as const,
  reports: () => ['reports'] as const,
  users: () => ['users'] as const,
  audit: (filters: Record<string, string | undefined>) => ['audit', clean(filters)] as const,
  system: () => ['system'] as const,
  /* Com filtros na chave, e não por simetria: a base separa os sexos, e a 1ª
     dose vai de 85,4% (feminino) a 47,3% (masculino). Sem isto o cache servia
     a resposta de "todos" para qualquer recorte, e a tela mentia em silêncio. */
  cohorts: (filters: GlobalFilters) => ['cohorts', filters] as const,
  doses: (filters: GlobalFilters) => ['doses', filters] as const,
  healthUnits: (filters: GlobalFilters) => ['health-units', filters] as const,
  scenarios: () => ['scenarios'] as const,
  anomalies: () => ['anomalies'] as const,
  conversations: () => ['conversations'] as const,
  papeis: () => ['papeis'] as const,
  preferencias: () => ['preferencias'] as const,
  resumoDoPerfil: () => ['perfil', 'resumo'] as const,
  dispositivos: () => ['perfil', 'dispositivos'] as const,
  transcricaoDisponivel: () => ['assistente', 'transcricao'] as const,
  conversation: (id: string) => ['conversation', id] as const,
  assistantModels: () => ['assistant-models'] as const,
} as const

/**
 * Tira os filtros sem valor da chave: `audit({})` e `audit({usuario: undefined})`
 * são a MESMA consulta, e precisam da MESMA chave — senão o cache guarda duas
 * entradas e a tela refaz a busca ao alternar entre as formas de chamar.
 */
function clean(filters: Record<string, string | undefined>): Record<string, string> {
  const entries = Object.entries(filters).filter(
    (entry): entry is [string, string] => entry[1] !== undefined && entry[1] !== '',
  )
  return Object.fromEntries(entries)
}
