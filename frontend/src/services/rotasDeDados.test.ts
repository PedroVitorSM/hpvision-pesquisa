import { describe, expect, it } from 'vitest'

import { ehRotaDeDados, ROTAS_DE_DADOS } from '@/services/rotasDeDados'

/**
 * Esta lista é a divisa entre dois servidores, e ninguém a vê falhar.
 *
 * Se um caminho científico sair dela, o proxy do Vite para de encaminhar e o
 * MSW volta a responder por ele — a tela mostra fixture, com a mesma cara de
 * sempre, e nada acusa. Foi assim que os alertas passaram meses exibindo cinco
 * registros inventados com o Postgres vazio.
 *
 * Se um caminho operacional entrar nela, é pior: `/api/auth/login` iria para um
 * SQLite somente leitura.
 */
describe('divisa entre a API científica e o backend operacional', () => {
  const CIENTIFICOS = [
    '/dashboard',
    '/municipios',
    '/municipios/busca',
    '/municipios/3550308',
    '/mapa',
    '/lacuna',
    '/lacuna/mapa',
    '/lacuna/3550308',
    '/risco',
    '/exportacao',
    '/doencas',
    '/doencas/hpv/doses',
    '/estabelecimentos',
    '/metadados',
    '/base-resumo',
    '/cobertura',
    '/coortes',
    '/doses',
    '/modelos/ativo',
    '/modelos/experimentos',
    '/predicoes',
    '/dados/fontes',
    '/dados/qualidade',
    '/dados/margem-erro',
    '/campanhas',
    '/relatorios',
    '/unidades',
    '/cenarios',
    '/anomalias',
  ]

  const OPERACIONAIS = [
    '/auth/login',
    '/auth/papeis',
    '/auth/verificar-dispositivo',
    '/me',
    '/me/preferencias',
    '/me/dispositivos',
    '/alertas',
    '/alertas/lidos',
    '/notificacoes',
    '/admin/usuarios',
    '/admin/configuracoes',
    '/assistente/perguntar',
    '/assistente/anexo',
  ]

  it.each(CIENTIFICOS)('%s vai para a API epidemiológica', (caminho) => {
    expect(ehRotaDeDados(caminho)).toBe(true)
  })

  it.each(OPERACIONAIS)('%s NÃO vai para a API epidemiológica', (caminho) => {
    expect(ehRotaDeDados(caminho)).toBe(false)
  })

  it('reconhece o caminho com query string', () => {
    expect(ehRotaDeDados('/dashboard?periodo=2018-2022&uf=SP')).toBe(true)
    expect(ehRotaDeDados('/alertas?lidos=false')).toBe(false)
  })

  /* `/municipios` não pode casar `/municipiosXPTO`, senão uma rota futura com
     prefixo parecido é sequestrada em silêncio. */
  it('casa por segmento, não por prefixo de texto', () => {
    expect(ehRotaDeDados('/dashboards')).toBe(false)
    expect(ehRotaDeDados('/municipiosXPTO')).toBe(false)
    expect(ehRotaDeDados('/dadosabertos')).toBe(false)
  })

  it('não tem entrada duplicada nem barra final', () => {
    expect(new Set(ROTAS_DE_DADOS).size).toBe(ROTAS_DE_DADOS.length)
    for (const rota of ROTAS_DE_DADOS) {
      expect(rota.startsWith('/')).toBe(true)
      expect(rota.endsWith('/')).toBe(false)
    }
  })
})
