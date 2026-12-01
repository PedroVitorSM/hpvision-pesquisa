import type { DadosDaTabela } from '@/utils/exportarExcel'

export interface ExportTable extends DadosDaTabela {
  id: string
  name: string
}
const names: Record<string, string> = {
  items: 'Registros',
  ranking: 'Prioridades',
  summary: 'Resumo',
  coverageSeries: 'Série de cobertura',
  riskDistribution: 'Distribuição de risco',
  history: 'Histórico',
  monthlyDoses: 'Doses mensais',
  byAgeGroup: 'Faixas etárias',
  bySex: 'Sexo',
  byRegion: 'Regiões',
  metrics: 'Métricas',
  issues: 'Problemas',
  usuarios: 'Usuários',
  logs: 'Registros de auditoria',
  componentes: 'Serviços',
  source: 'Fonte',
  period: 'Período',
  name: 'Nome',
  id: 'Código',
  municipalityId: 'Código IBGE',
  coverage: 'Cobertura (%)',
  prediction: 'Previsão (%)',
  value: 'Valor',
  year: 'Ano',
  uf: 'UF',
  risk: 'Risco',
  targetPopulation: 'População-alvo',
  trend: 'Tendência',
}
const object = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v)
const text = (v: unknown): string =>
  v == null
    ? ''
    : typeof v === 'number'
      ? v.toLocaleString('pt-BR', { useGrouping: false, maximumFractionDigits: 8 })
      : typeof v === 'boolean'
        ? v
          ? 'Sim'
          : 'Não'
        : String(v)

/** Cada coleção vira tabela; caminhos de origem preservam a relação entre coleções. */
export function exportTables(data: unknown): ExportTable[] {
  const groups = new Map<string, Record<string, unknown>[]>()
  function scalars(value: Record<string, unknown>, prefix = ''): Record<string, unknown> {
    const result: Record<string, unknown> = Object.create(null)
    for (const [key, v] of Object.entries(value)) {
      const field = prefix ? `${prefix}.${key}` : key
      if (Array.isArray(v)) continue
      if (object(v)) Object.assign(result, scalars(v, field))
      else result[field] = v
    }
    return result
  }
  function visit(value: unknown, group: string, origin: string) {
    if (Array.isArray(value)) {
      if (!value.length) return
      const rows = groups.get(group) ?? []
      groups.set(group, rows)
      value.forEach((v, i) => {
        rows.push({
          Origem: `${origin}[${i}]`,
          ...(object(v) ? scalars(v) : { Valor: Array.isArray(v) ? JSON.stringify(v) : v }),
        })
        if (object(v))
          for (const [key, child] of Object.entries(v))
            if (Array.isArray(child) || object(child))
              visit(child, `${group}.${key}`, `${origin}[${i}].${key}`)
      })
    } else if (object(value)) {
      for (const [key, child] of Object.entries(value))
        if (Array.isArray(child) || object(child))
          visit(child, group ? `${group}.${key}` : key, `${origin}.${key}`)
    }
  }
  const resumo = object(data)
    ? scalars(data)
    : !Array.isArray(data) && data != null
      ? { Valor: data }
      : {}
  if (Object.keys(resumo).length) groups.set('resumo', [resumo])
  visit(data, 'registros', '$')
  return [...groups].map(([id, rows]) => {
    const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))]
    return {
      id,
      name: id
        .replace(/^registros\./, '')
        .split('.')
        .map((k) => names[k] ?? k)
        .join(' · '),
      cabecalho: columns.map((k) => names[k] ?? k),
      linhas: rows.map((row) => columns.map((key) => text(row[key]))),
    }
  })
}
