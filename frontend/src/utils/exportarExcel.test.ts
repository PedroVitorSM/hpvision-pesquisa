import { describe, expect, it } from 'vitest'

import { csvParaDados } from '@/utils/csv'
import { gerarXlsx, lerNumero, lerTabela } from '@/utils/exportarExcel'

describe('exportarExcel', () => {
  it('lê o cabeçalho e as linhas e descarta a coluna só de ícones', () => {
    document.body.innerHTML =
      '<table><thead><tr><th>Município</th><th>Cobertura</th><th></th></tr></thead>' +
      '<tbody><tr><td>Porto Feliz</td><td>74,2%</td><td></td></tr></tbody></table>'

    expect(lerTabela(document.querySelector('table'))).toEqual({
      cabecalho: ['Município', 'Cobertura'],
      linhas: [['Porto Feliz', '74,2%']],
    })
  })

  it('converte números e percentuais e preserva código com zero à esquerda', () => {
    expect(lerNumero('1.234,5')).toEqual({ valor: 1234.5, percentual: false })
    expect(lerNumero('22,6%')?.valor).toBeCloseTo(0.226)
    expect(lerNumero('0123')).toBeNull()
    expect(lerNumero('Porto Feliz')).toBeNull()
  })

  it('gera um pacote zip com a planilha', async () => {
    const blob = gerarXlsx({ cabecalho: ['A'], linhas: [['1']] }, 'Teste')
    const bytes = new Uint8Array(await blob.arrayBuffer())

    expect(String.fromCharCode(bytes[0] ?? 0, bytes[1] ?? 0)).toBe('PK')
    expect(new TextDecoder().decode(bytes)).toContain('xl/worksheets/sheet1.xml')
  })

  it('lê CSV com ponto e vírgula, aspas e BOM', () => {
    const csv =
      String.fromCharCode(0xfeff) +
      'Nome;Obs' +
      String.fromCharCode(10) +
      '"Silva; Ana";"disse ""oi"""'
    expect(csvParaDados(csv)).toEqual({
      cabecalho: ['Nome', 'Obs'],
      linhas: [['Silva; Ana', 'disse "oi"']],
    })
  })

  it('assina o Excel com o nome, o cargo e o recorte', async () => {
    const meta = { autor: 'Maria Souza', cargo: 'Analista', recorte: 'Período 2025 · UF SP' }
    const dados = { cabecalho: ['Nome'], linhas: [['Porto Feliz']] }

    const xlsx = new TextDecoder().decode(
      new Uint8Array(await gerarXlsx(dados, 'Teste', meta).arrayBuffer()),
    )
    expect(xlsx).toContain('Maria Souza')
    expect(xlsx).toContain('Analista')
    expect(xlsx).toContain('Período 2025')
  })
})
