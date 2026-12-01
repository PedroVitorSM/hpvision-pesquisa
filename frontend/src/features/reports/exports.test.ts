import { describe, expect, it, vi, afterEach } from 'vitest'
import { exportTables } from './exportTables'
import { EXPORT_SOURCES, loadExportSource } from './exportSources'
import { DEFAULT_FILTERS } from '@/stores/filterStore'
import { exportPackage } from './exportPackage'
import { permissionsForRole } from '@/constants/permissions'

afterEach(() => vi.unstubAllGlobals())
describe('exportações', () => {
  it('preserva zero e null de forma distinta e inclui coleções aninhadas', () => {
    const tables = exportTables({
      source: 'Fonte',
      items: [{ id: '0000001', coverage: 0, missing: null, history: [{ year: 2025, value: 0 }] }],
    })
    const rows = tables.find((t) => t.id === 'registros.items')!
    expect(rows.linhas[0]).toContain('0000001')
    expect(rows.linhas[0]).toContain('0')
    expect(rows.linhas[0]).toContain('')
    expect(tables.find((t) => t.id === 'registros.items.history')?.linhas).toHaveLength(1)
  })
  it('não disponibiliza fontes administrativas para analista', () => {
    const p = permissionsForRole('analista')
    const allowed = EXPORT_SOURCES.filter((s) => p.includes(s.permission))
    expect(allowed.some((s) => s.id === 'usuarios')).toBe(false)
    expect(allowed.some((s) => s.id === 'municipios')).toBe(true)
  })
  it('recusa lista parcial em vez de exportar só a primeira página', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ items: [{ id: 1 }], total: 2 }), { status: 200 }),
        ),
    )
    await expect(
      loadExportSource(
        EXPORT_SOURCES.find((s) => s.id === 'municipios')!,
        DEFAULT_FILTERS,
        new AbortController().signal,
      ),
    ).rejects.toThrow('lista parcial')
  })
  it('inclui recorte e todas as linhas da resposta na consulta de municípios', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ items: [{ id: 1 }, { id: 2 }], total: 2 }), { status: 200 }),
      )
    vi.stubGlobal('fetch', fetch)
    const result = await loadExportSource(
      EXPORT_SOURCES.find((s) => s.id === 'municipios')!,
      { ...DEFAULT_FILTERS, uf: 'AC' },
      new AbortController().signal,
    )
    expect(fetch.mock.calls[0]![0]).toContain('uf=AC')
    expect(fetch.mock.calls[0]![0]).toContain('tamanho=6000')
    expect((result as { items: unknown[] }).items).toHaveLength(2)
  })
  it('inclui o conteúdo das conversas, além dos títulos', async () => {
    const detail = { id: 'conversa-1', messages: [{ role: 'user', content: 'Cobertura no Acre?' }] }
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: 'conversa-1' }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(detail), { status: 200 }))
    vi.stubGlobal('fetch', fetch)
    const result = await loadExportSource(
      EXPORT_SOURCES.find((s) => s.id === 'conversas')!,
      DEFAULT_FILTERS,
      new AbortController().signal,
    )
    expect(result).toEqual([detail])
    expect(fetch.mock.calls[1]![0]).toContain('/assistente/conversas/conversa-1')
  })
  it('gera ZIP e manifesta falha parcial de um módulo', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response(JSON.stringify({ value: 1 }), { status: 200 }))
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ message: 'indisponível' }), { status: 503 }),
        ),
    )
    const result = await exportPackage(
      EXPORT_SOURCES.slice(0, 2),
      DEFAULT_FILTERS,
      new AbortController().signal,
      () => {},
    )
    expect([...result.bytes.slice(0, 4)]).toEqual([80, 75, 3, 4])
    expect(result.successful).toBe(1)
    expect(result.results[1]?.status).toBe('falhou')
    expect(new TextDecoder().decode(result.bytes)).toContain('"completo": false')
  })
})
