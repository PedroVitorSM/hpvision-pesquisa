import { criarZip } from '@/utils/exportarExcel'
import { loadExportSource, type ExportSource } from './exportSources'
import type { GlobalFilters } from '@/stores/filterStore'

/** Consulta sequencial, sem rajada de dezenas de pedidos ao servidor. */
export async function exportPackage(
  sources: ExportSource[],
  filters: GlobalFilters,
  signal: AbortSignal,
  progress: (label: string) => void,
) {
  const encoder = new TextEncoder()
  const files: { nome: string; dados: Uint8Array }[] = []
  const results: { id: string; nome: string; status: string; erro?: string }[] = []
  const at = new Date().toISOString()
  for (const [i, source] of sources.entries()) {
    signal.throwIfAborted()
    progress(`${i + 1}/${sources.length} · ${source.name}`)
    try {
      const data = await loadExportSource(source, filters, signal)
      signal.throwIfAborted()
      files.push({
        nome: `${source.id}.json`,
        dados: encoder.encode(
          JSON.stringify(
            {
              origem: source.name,
              escopo: source.scope,
              recorte: source.scope === 'recorte' ? filters : null,
              consultadoEm: at,
              dados: data,
            },
            null,
            2,
          ),
        ),
      })
      results.push({ id: source.id, nome: source.name, status: 'exportado' })
    } catch (e) {
      signal.throwIfAborted()
      results.push({
        id: source.id,
        nome: source.name,
        status: 'falhou',
        erro: e instanceof Error ? e.message : String(e),
      })
    }
  }
  const successful = results.filter((r) => r.status === 'exportado').length
  if (!successful)
    throw new Error('Nenhum módulo pôde ser exportado. Confira sua sessão e tente novamente.')
  files.push({
    nome: 'manifesto.json',
    dados: encoder.encode(
      JSON.stringify(
        {
          consultadoEm: at,
          recorte: filters,
          completo: successful === sources.length,
          resultados: results,
        },
        null,
        2,
      ),
    ),
  })
  return { bytes: criarZip(files), results, successful }
}
