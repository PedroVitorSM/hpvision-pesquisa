import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ReportsPage } from '@/features/reports/pages/ReportsPage'
import { exportacaoService, type ConjuntoPronto } from '@/services'
import { useRelatorios } from '@/stores/relatoriosStore'
import { renderRoutes } from '@/test/render'

const CATALOGO = {
  anoInicial: 2014,
  anoFinal: 2026,
  atualizadoEm: '2026-11-04T12:00:00-03:00',
  conjuntos: [
    {
      id: 'panorama',
      grupo: 'Resumos',
      titulo: 'Panorama do HPV por estado',
      descricao: 'Resumo de uma página.',
      filtros: ['sexo' as const],
      colunas: 6,
      formatos: ['xlsx' as const, 'pdf' as const],
    },
    {
      id: 'unidades',
      grupo: 'Rede de vacinação',
      titulo: 'Unidades que aplicaram a vacina',
      descricao: 'Cada estabelecimento.',
      filtros: ['periodo' as const, 'uf' as const],
      colunas: 10,
      formatos: ['xlsx' as const],
    },
  ],
}

const pronto = (id: string, formatos: ConjuntoPronto['formatos']): ConjuntoPronto => ({
  id,
  titulo: id,
  cabecalho: ['UF', 'Cobertura (%)'],
  linhas: [['AC', 52.1]],
  totalLinhas: 1,
  truncado: false,
  formatos,
  recorte: { inicio: 2014, fim: 2026, uf: 'todos', sexo: 'todos' },
  fonte: 'HPVISION',
  ressalvas: [],
  geradoEm: '2026-11-04T12:00:00Z',
})

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(exportacaoService, 'catalogo').mockResolvedValue(CATALOGO)
})

describe('Relatórios', () => {
  it('lista os conjuntos por grupo, só em Excel (sem PDF)', async () => {
    renderRoutes([{ path: '/relatorios', element: <ReportsPage /> }], '/relatorios')

    expect(await screen.findByText('Panorama do HPV por estado')).toBeInTheDocument()
    expect(screen.getByText('Unidades que aplicaram a vacina')).toBeInTheDocument()
    expect(screen.getAllByText('Excel')).toHaveLength(2)
    expect(screen.queryByText('PDF')).not.toBeInTheDocument()
  })

  it('abre a prévia real do conjunto e oferece baixar em Excel e imprimir', async () => {
    const user = userEvent.setup()
    vi.spyOn(exportacaoService, 'conjunto').mockImplementation(async (id) => pronto(id, ['xlsx']))
    renderRoutes([{ path: '/relatorios', element: <ReportsPage /> }], '/relatorios')

    await user.click(await screen.findByRole('button', { name: /Panorama do HPV por estado/ }))
    expect(await screen.findByRole('button', { name: /baixar excel/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /imprimir/i })).toBeInTheDocument()
    expect(screen.getAllByText('52,1').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /pdf/i })).not.toBeInTheDocument()
  })

  it('mostra o relatório gerado numa ficha e abre com os dados dela', async () => {
    useRelatorios.getState().adicionar({
      titulo: 'Coorte de 2011',
      origem: 'Coortes',
      ownerId: null,
      dados: { cabecalho: ['Campo', 'Valor'], linhas: [['1ª dose', '31,8%']] },
    })
    const id = useRelatorios.getState().itens[0]!.id
    renderRoutes([{ path: '/relatorios', element: <ReportsPage /> }], `/relatorios?relatorio=${id}`)

    expect(await screen.findByText('31,8%')).toBeInTheDocument()
    expect(screen.getAllByText('Coorte de 2011').length).toBeGreaterThan(0)
  })
})
