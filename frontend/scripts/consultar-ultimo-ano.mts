/**
 * Descobre o ano mais recente publicado em cada fonte oficial e grava o resultado.
 *
 * Por que não só uma API: nem todas as fontes têm API que funcione. Por isso cada
 * fonte tem o método que de fato responde, e a falha de um não derruba as outras:
 *   - OpenDataSUS (doses do PNI): o portal não tem a API CKAN nesse caminho, então
 *     o ano é descoberto pelas páginas de conjunto, do ano atual para trás, lendo
 *     os recursos "Vacinação - <mês> <ano>" de cada uma.
 *   - IBGE SIDRA: API oficial de valores; pede o último período da tabela.
 *   - TabNet DATASUS: formulário HTML; lê o maior ano oferecido no seletor.
 *
 * Só leitura de endereços públicos. Não envia dado do projeto. O resultado vai para
 * `docs/ULTIMO-ANO-FONTES.json` e para `frontend/src/constants/ultimoAnoDasFontes.ts`,
 * de onde a página de fontes lê o que foi verificado.
 *
 * Uso: node frontend/scripts/consultar-ultimo-ano.mts [raiz do projeto]
 */
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const raiz = process.argv[2] ?? resolve(import.meta.dirname, '../..')
const TEMPO_LIMITE_MS = 25_000
const AGORA = new Date()
const ANO_ATUAL = AGORA.getFullYear()

interface Achado {
  id: string
  fonte: string
  metodo: string
  anoMaisRecente: number | null
  detalhe: string
  enderecoConsultado: string
  verificadoEm: string
  erro: string | null
}

async function buscar(endereco: string, decodificacao: string = 'utf-8'): Promise<string> {
  const resposta = await fetch(endereco, {
    redirect: 'follow',
    signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    headers: { 'User-Agent': 'HPVISION-consulta-de-fontes/1.0', Accept: 'text/html,application/json' },
  })
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status} em ${endereco}`)
  return new TextDecoder(decodificacao).decode(await resposta.arrayBuffer())
}

/** Ano de um conjunto do OpenDataSUS: lê os recursos "Vacinação - <mês> <ano>" da página. */
async function ultimoAnoOpenDataSus(): Promise<Omit<Achado, 'id' | 'fonte' | 'verificadoEm'>> {
  const base = 'https://dadosabertos.saude.gov.br/dataset/doses-aplicadas-pelo-programa-de-nacional-de-imunizacoes-pni-'
  const tentativas: string[] = []
  for (let ano = ANO_ATUAL + 1; ano >= ANO_ATUAL - 6; ano--) {
    const endereco = `${base}${ano}`
    try {
      const html = await buscar(endereco)
      const meses = [...html.matchAll(new RegExp(`Vacinação - ([A-Za-zçãéíóú]+) ${ano}`, 'g'))].map((m) => m[1])
      if (meses.length > 0) {
        const unicos = [...new Set(meses)]
        return {
          metodo: 'página do conjunto (recursos mensais)',
          anoMaisRecente: ano,
          detalhe: `${unicos.length} meses publicados em ${ano}: ${unicos.join(', ')}`,
          enderecoConsultado: endereco,
          erro: null,
        }
      }
      tentativas.push(`${ano}: página sem recursos`)
    } catch (causa) {
      tentativas.push(`${ano}: ${causa instanceof Error ? causa.message : String(causa)}`)
    }
  }
  return {
    metodo: 'página do conjunto (recursos mensais)',
    anoMaisRecente: null,
    detalhe: 'nenhum conjunto com recursos mensais nos últimos anos',
    enderecoConsultado: base,
    erro: tentativas.join(' | '),
  }
}

/** Último período de uma tabela do IBGE SIDRA (API oficial de valores). */
async function ultimoAnoSidra(tabela: string, nome: string): Promise<Omit<Achado, 'id' | 'fonte' | 'verificadoEm'>> {
  const endereco = `https://apisidra.ibge.gov.br/values/t/${tabela}/n1/all/v/93/p/last%201`
  try {
    const lista = JSON.parse(await buscar(endereco)) as Array<Record<string, string>>
    const periodo = lista.find((linha) => linha.D3N && /\d{4}/.test(linha.D3N))?.D3N ?? null
    const ano = periodo ? Number(periodo.match(/\d{4}/)![0]) : null
    return {
      metodo: 'API SIDRA (valores, último período)',
      anoMaisRecente: ano,
      detalhe: `${nome}: período ${periodo ?? 'não informado'}`,
      enderecoConsultado: endereco,
      erro: ano ? null : 'resposta sem período reconhecível',
    }
  } catch (causa) {
    return {
      metodo: 'API SIDRA (valores, último período)',
      anoMaisRecente: null,
      detalhe: nome,
      enderecoConsultado: endereco,
      erro: causa instanceof Error ? causa.message : String(causa),
    }
  }
}

/** Maior ano oferecido no formulário do TabNet (seletor de ano de doses). */
async function ultimoAnoTabnet(): Promise<Omit<Achado, 'id' | 'fonte' | 'verificadoEm'>> {
  const endereco = 'http://tabnet.datasus.gov.br/cgi/dhdat.exe?bd_pni/dpnibr.def'
  try {
    const html = await buscar(endereco, 'iso-8859-1')
    const anos = [...html.matchAll(/value="(\d{4})\|\1\|\d"/g)].map((m) => Number(m[1]))
    const ano = anos.length > 0 ? Math.max(...anos) : null
    return {
      metodo: 'formulário TabNet (seletor de ano)',
      anoMaisRecente: ano,
      detalhe: `maior ano oferecido no seletor: ${ano ?? 'nenhum'}`,
      enderecoConsultado: endereco,
      erro: ano ? null : 'seletor de ano não encontrado na página',
    }
  } catch (causa) {
    return {
      metodo: 'formulário TabNet (seletor de ano)',
      anoMaisRecente: null,
      detalhe: 'TabNet DATASUS',
      enderecoConsultado: endereco,
      erro: causa instanceof Error ? causa.message : String(causa),
    }
  }
}

const verificadoEm = new Date().toISOString()
const achados: Achado[] = []
const coletar = async (id: string, fonte: string, quem: () => Promise<Omit<Achado, 'id' | 'fonte' | 'verificadoEm'>>) => {
  const r = await quem()
  achados.push({ id, fonte, verificadoEm, ...r })
}

await coletar('rnds', 'Doses aplicadas pelo PNI (microdado), OpenDataSUS', ultimoAnoOpenDataSus)
await coletar('ibgeCenso', 'IBGE SIDRA · Tabela 9514 (população por sexo e idade)', () =>
  ultimoAnoSidra('9514', 'população, Censo'),
)
await coletar('ibgeTotal', 'IBGE SIDRA · Tabela 4714 (população residente)', () =>
  ultimoAnoSidra('4714', 'população residente'),
)
await coletar('tabnetDoses', 'TabNet DATASUS · Imunizações - Doses Aplicadas', ultimoAnoTabnet)

const resumo = {
  verificadoEm,
  fontes: achados.length,
  comAno: achados.filter((a) => a.anoMaisRecente !== null).length,
  comFalha: achados.filter((a) => a.erro !== null).length,
}

writeFileSync(`${raiz}/docs/ULTIMO-ANO-FONTES.json`, JSON.stringify({ resumo, fontes: achados }, null, 2) + '\n')

const ts = `/**
 * Gerado por \`frontend/scripts/consultar-ultimo-ano.mts\` em ${verificadoEm}.
 * Não edite à mão: rode o script de novo para atualizar.
 */
export interface AnoDaFonte {
  id: string
  fonte: string
  metodo: string
  anoMaisRecente: number | null
  detalhe: string
  enderecoConsultado: string
  verificadoEm: string
  erro: string | null
}

export const ULTIMO_ANO_DAS_FONTES: AnoDaFonte[] = ${JSON.stringify(achados, null, 2)}
`
writeFileSync(`${raiz}/frontend/src/constants/ultimoAnoDasFontes.ts`, ts)

console.log(JSON.stringify(resumo))
for (const a of achados) console.log(`${a.id}: ano=${a.anoMaisRecente ?? '-'} ${a.erro ? `erro=${a.erro}` : a.detalhe}`)
