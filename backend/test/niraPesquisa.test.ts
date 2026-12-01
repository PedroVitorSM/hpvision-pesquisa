import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  buscarArtigos,
  buscasDeReserva,
  instrucaoDaPesquisa,
  lerPlano,
  listaDeFontes,
  montarFontes,
  prepararPesquisa,
} from '../src/niraPesquisa.js'
import type { TrechoDaNira } from '../src/niraDados.js'

const trecho = (documento: string, secao: string | null = null): TrechoDaNira => ({ documento, fonte: 'Ministério da Saúde', secao, conteudo: `texto de ${documento}` })

test('lerPlano aceita JSON cercado de texto e limita o tamanho', () => {
  const plano = lerPlano('Claro!\n{"subperguntas":["a boa pergunta 1","pergunta 2","pergunta 3","pergunta 4","pergunta 5"],"buscas":["HPV vaccine"]}\nok', 'x')
  assert.equal(plano.subperguntas.length, 4)
  assert.deepEqual(plano.buscas, ['HPV vaccine'])
})

test('lerPlano sem JSON válido usa a própria pergunta', () => {
  assert.deepEqual(lerPlano('não sei', 'cobertura em SP'), { subperguntas: ['cobertura em SP'], buscas: [] })
  assert.deepEqual(lerPlano('{quebrado', 'cobertura em SP'), { subperguntas: ['cobertura em SP'], buscas: [] })
})

function respostaEuropePmc(resultados: Array<Record<string, unknown>>): typeof fetch {
  return (async () => new Response(JSON.stringify({ resultList: { result: resultados } }), { status: 200 })) as unknown as typeof fetch
}

test('buscarArtigos limpa HTML, ignora artigo sem resumo e remove duplicados', async () => {
  const artigos = await buscarArtigos(['HPV vaccine', 'HPV single dose'], {
    buscar: respostaEuropePmc([
      { pmid: '1', title: 'Dose <i>única</i> contra HPV.', authorString: 'Silva A, Souza B', journalTitle: 'Lancet', pubYear: '2023', doi: '10.1/abc', abstractText: 'Resumo <b>bom</b>' },
      { pmid: '2', title: 'Sem resumo', abstractText: '' },
    ]),
  })
  assert.equal(artigos.length, 1)
  assert.equal(artigos[0]!.titulo, 'Dose única contra HPV')
  assert.equal(artigos[0]!.resumo, 'Resumo bom')
})

test('buscarArtigos falha em silêncio quando a rede cai', async () => {
  const quebrado = (async () => {
    throw new Error('sem rede')
  }) as unknown as typeof fetch
  assert.deepEqual(await buscarArtigos(['HPV'], { buscar: quebrado }), [])
})

test('as fontes são numeradas (base primeiro) e a lista final só traz o que foi recuperado', () => {
  const fontes = montarFontes(
    [trecho('Vacinação no SUS', 'Quem pode'), trecho('Vacinação no SUS', 'Quem pode'), trecho('Rastreamento')],
    [{ pmid: '9', titulo: 'Estudo X', autores: 'Lima C, Dias D', periodico: 'BMJ', ano: '2024', doi: null, resumo: 'resumo' }],
  )
  assert.deepEqual(fontes.map((f) => [f.n, f.tipo]), [[1, 'base'], [2, 'base'], [3, 'artigo']])
  const lista = listaDeFontes(fontes)
  assert.match(lista, /\[3\] \[Estudo X\]\(https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/9\/\)/)
  assert.match(lista, /Lima C et al\. · BMJ · 2024/)
  assert.ok(!lista.includes('[4]'))
  const instrucao = instrucaoDaPesquisa(fontes)
  assert.match(instrucao, /\[3\] ARTIGO \(resumo\)/)
  assert.match(instrucao, /NÃO escreva uma lista de referências/)
})

test('sem fontes, a lista diz isso e a instrução manda usar só os dados', () => {
  assert.match(listaDeFontes([]), /Nenhuma fonte textual/)
  assert.match(instrucaoDaPesquisa([]), /Nenhuma fonte textual foi recuperada/)
})

test('prepararPesquisa percorre as etapas e junta base e artigos', async () => {
  const etapas: string[] = []
  const { plano, fontes } = await prepararPesquisa('dose única funciona?', {
    etapa: (e) => etapas.push(e),
    planejar: async () => '{"subperguntas":["o que é dose única","quem recebe"],"buscas":["HPV single dose"]}',
    baseCurada: async (s) => [trecho(`Doc ${s}`)],
    artigos: async () => [{ pmid: '5', titulo: 'A', autores: 'B C', periodico: 'J', ano: '2022', doi: null, resumo: 'r' }],
  })
  assert.equal(plano.subperguntas.length, 2)
  assert.equal(fontes.length, 3)
  assert.deepEqual(etapas, ['Planejando a pesquisa', 'Consultando a base curada (2 perguntas)', 'Buscando literatura científica no PubMed', '1 artigo lido (resumos)'])
})

test('prepararPesquisa sobrevive a plano e busca que falham', async () => {
  const { plano, fontes } = await prepararPesquisa('pergunta', {
    etapa: () => {},
    planejar: async () => {
      throw new Error('motor fora')
    },
    baseCurada: async () => [],
  })
  assert.deepEqual(plano, { subperguntas: ['pergunta'], buscas: [] })
  assert.deepEqual(fontes, [])
})

test('buscasDeReserva escolhe consultas em inglês pelas palavras do pedido', () => {
  assert.deepEqual(buscasDeReserva('A dose única funciona?'), ['HPV single dose vaccination effectiveness', 'HPV vaccine effectiveness'])
  assert.deepEqual(buscasDeReserva('qual o horário da unidade'), [])
})

test('plano sem buscas recebe as de reserva', async () => {
  const consultas: string[][] = []
  await prepararPesquisa('A vacina é segura?', {
    etapa: () => {},
    planejar: async () => '{"subperguntas":["a vacina é segura?"],"buscas":[]}',
    baseCurada: async () => [],
    artigos: async (b) => (consultas.push(b), []),
  })
  assert.deepEqual(consultas[0], ['HPV vaccine safety adverse events'])
})
