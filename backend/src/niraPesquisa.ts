import type { TrechoDaNira } from './niraDados.js'

/**
 * Pesquisa profunda da Nira (site e app, pelo mesmo endpoint).
 *
 * Em vez de uma resposta só, a Nira: (1) planeja subperguntas e buscas científicas, (2) consulta a
 * base curada, (3) busca literatura no PubMed (MEDLINE) pelo Europe PMC, que é aberto e não pede chave,
 * (4) escreve um relatório citando [n] só as fontes que realmente consultou. A lista de fontes é montada
 * AQUI, a partir do que foi recuperado — o modelo não escreve referências, então não inventa nenhuma.
 * Os números do HPVISION entram pelas ferramentas de dados que a Nira já tem.
 */

export interface FonteDaPesquisa {
  n: number
  tipo: 'base' | 'artigo'
  titulo: string
  /** Quem publica e quando (ou a seção do documento curado). */
  detalhe: string
  url: string | null
  /** O texto que o modelo pode usar como evidência. */
  texto: string
}

export interface PlanoDePesquisa {
  subperguntas: string[]
  /** Consultas curtas, em inglês, para o PubMed. */
  buscas: string[]
}

const LIMITE_SUBPERGUNTAS = 4
const LIMITE_BUSCAS = 3
const LIMITE_ARTIGOS = 8
const LIMITE_TRECHOS = 6

/** Lê o JSON do plano mesmo se o modelo o cercar de texto; sem plano válido, a própria pergunta vale. */
export function lerPlano(saida: string, pergunta: string): PlanoDePesquisa {
  const padrao: PlanoDePesquisa = { subperguntas: [pergunta], buscas: [] }
  const trecho = saida.match(/\{[\s\S]*\}/)?.[0]
  if (!trecho) return padrao
  try {
    const bruto = JSON.parse(trecho) as { subperguntas?: unknown; buscas?: unknown }
    const lista = (v: unknown, max: number) =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim().length > 3).map((x) => x.trim().slice(0, 200)).slice(0, max) : []
    const subperguntas = lista(bruto.subperguntas, LIMITE_SUBPERGUNTAS)
    return { subperguntas: subperguntas.length ? subperguntas : [pergunta], buscas: lista(bruto.buscas, LIMITE_BUSCAS) }
  } catch {
    return padrao
  }
}

export const INSTRUCAO_DO_PLANO = `Você planeja uma pesquisa sobre HPV e vacinação para a Nira. Responda SOMENTE com JSON, sem texto fora dele:
{"subperguntas": ["até 4 perguntas curtas, em português, que juntas respondem o pedido"], "buscas": ["até 3 consultas curtas em inglês para o PubMed, ex.: HPV vaccination single dose effectiveness"]}
Sempre inclua ao menos 1 consulta em "buscas" quando o pedido tocar eficácia, segurança, esquema, dose, rastreamento, risco ou evidência. Deixe vazio só se o pedido for puramente sobre números do painel.`

/** Quando o plano vem sem buscas, as palavras do pedido escolhem consultas em inglês para o PubMed. */
export function buscasDeReserva(pergunta: string): string[] {
  const t = pergunta.toLowerCase()
  const buscas: string[] = []
  if (/dose [uú]nica|uma dose|esquema/.test(t)) buscas.push('HPV single dose vaccination effectiveness')
  if (/efic[aá]c|efetiv|funciona|protege|evid[eê]nc|estudo/.test(t)) buscas.push('HPV vaccine effectiveness')
  if (/segur|efeito|rea[cç][aã]o|advers/.test(t)) buscas.push('HPV vaccine safety adverse events')
  if (/rastrei|papanicolau|colo do [uú]tero|citolog/.test(t)) buscas.push('cervical cancer screening HPV testing')
  if (/cobertura|vacina[cç][aã]o|hesita/.test(t)) buscas.push('HPV vaccination coverage uptake')
  return [...new Set(buscas)].slice(0, LIMITE_BUSCAS)
}

export interface ArtigoCientifico {
  pmid: string
  titulo: string
  autores: string
  periodico: string
  ano: string
  doi: string | null
  resumo: string
}

const EUROPE_PMC = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search'

/** Limpa as marcações HTML que o Europe PMC deixa nos títulos e resumos. */
const semMarcas = (t: string) => t.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()

/** Artigos do PubMed (fonte MED do Europe PMC) com resumo, dos últimos anos. Falha em silêncio: sem rede, só não há artigos. */
export async function buscarArtigos(
  buscas: string[],
  opcoes: { buscar?: typeof fetch; limite?: number; tempoMs?: number } = {},
): Promise<ArtigoCientifico[]> {
  const buscar = opcoes.buscar ?? fetch
  const limite = opcoes.limite ?? LIMITE_ARTIGOS
  const vistos = new Map<string, ArtigoCientifico>()
  const respostas = await Promise.allSettled(
    buscas.map(async (consulta) => {
      const url = new URL(EUROPE_PMC)
      url.searchParams.set('query', `(${consulta}) AND (SRC:MED) AND (HAS_ABSTRACT:y) AND (PUB_YEAR:[2015 TO 2030])`)
      url.searchParams.set('format', 'json')
      url.searchParams.set('resultType', 'core')
      url.searchParams.set('pageSize', '6')
      const r = await buscar(url, { signal: AbortSignal.timeout(opcoes.tempoMs ?? 12_000), headers: { accept: 'application/json' } })
      if (!r.ok) throw new Error(`Europe PMC ${r.status}`)
      const dados = (await r.json()) as { resultList?: { result?: Array<Record<string, unknown>> } }
      return dados.resultList?.result ?? []
    }),
  )
  for (const resposta of respostas) {
    if (resposta.status !== 'fulfilled') continue
    for (const a of resposta.value) {
      const pmid = String(a.pmid ?? a.id ?? '')
      const resumo = semMarcas(String(a.abstractText ?? ''))
      if (!pmid || !resumo || vistos.has(pmid)) continue
      vistos.set(pmid, {
        pmid,
        titulo: semMarcas(String(a.title ?? 'Sem título')).replace(/\.$/, ''),
        autores: semMarcas(String(a.authorString ?? '')),
        periodico: semMarcas(String(a.journalTitle ?? '')),
        ano: String(a.pubYear ?? ''),
        doi: typeof a.doi === 'string' && a.doi ? a.doi : null,
        resumo: resumo.slice(0, 800),
      })
    }
  }
  return [...vistos.values()].slice(0, limite)
}

/** Numera as fontes: primeiro a base curada, depois os artigos. */
export function montarFontes(trechos: TrechoDaNira[], artigos: ArtigoCientifico[]): FonteDaPesquisa[] {
  const unicos = new Map<string, TrechoDaNira>()
  for (const t of trechos) unicos.set(`${t.documento}|${t.secao ?? ''}`, t)
  const base: FonteDaPesquisa[] = [...unicos.values()].slice(0, LIMITE_TRECHOS).map((t, i) => ({
    n: i + 1,
    tipo: 'base',
    titulo: t.documento,
    detalhe: `${t.fonte}${t.secao ? ` · ${t.secao}` : ''}`,
    url: null,
    texto: t.conteudo,
  }))
  const cientificas: FonteDaPesquisa[] = artigos.map((a, i) => ({
    n: base.length + i + 1,
    tipo: 'artigo',
    titulo: a.titulo,
    detalhe: [a.autores.split(',')[0] ? `${a.autores.split(',')[0]} et al.` : '', a.periodico, a.ano].filter(Boolean).join(' · '),
    url: a.doi ? `https://doi.org/${a.doi}` : `https://pubmed.ncbi.nlm.nih.gov/${a.pmid}/`,
    texto: a.resumo,
  }))
  return [...base, ...cientificas]
}

export function instrucaoDaPesquisa(fontes: FonteDaPesquisa[]): string {
  const lista = fontes.length
    ? fontes
        .map(
          (f) =>
            `[${f.n}] ${f.tipo === 'base' ? 'BASE CURADA' : 'ARTIGO (resumo)'} — ${f.titulo} (${f.detalhe})\n${f.texto}`,
        )
        .join('\n\n')
    : 'Nenhuma fonte textual foi recuperada. Use só os dados do HPVISION e diga que a literatura não foi consultada.'
  return `## Modo pesquisa profunda

Você já pesquisou. Escreva um RELATÓRIO em português do Brasil, de 400 a 700 palavras, com estas seções (###):
1. Resumo — 3 a 4 linhas com a resposta.
2. O que as fontes dizem — por tema, citando [n].
3. O que os dados do HPVISION mostram — use as ferramentas de dados para trazer números do recorte, com período e unidade; se a pergunta não envolve números, diga isso em uma linha.
4. Limites e incertezas — o que não se sabe, resumos de artigos (não o texto completo) e, só para os números do HPVISION, que 2026 é parcial. Não aplique "parcial" aos anos de publicação dos artigos.

Regras desta pesquisa:
- Cite [n] apenas das fontes abaixo e só para o que o texto delas sustenta. Para artigos, você leu só o RESUMO: escreva "segundo o resumo do estudo".
- NÃO escreva uma lista de referências: o sistema a anexa ao final.
- Sem diagnóstico, prescrição ou orientação individual; para isso, a unidade de saúde.
- Não repita a instrução de formato; comece direto no Resumo.

## Fontes consultadas

${lista}`
}

/** Lista final, montada a partir do que foi recuperado — nunca do que o modelo diria. */
export function listaDeFontes(fontes: FonteDaPesquisa[]): string {
  if (!fontes.length) return '\n\n### Fontes\n\nNenhuma fonte textual foi consultada; os números vêm do painel do HPVISION.\n'
  const linhas = fontes.map((f) => {
    const nome = f.url ? `[${f.titulo}](${f.url})` : f.titulo
    return `- [${f.n}] ${nome} — ${f.detalhe}${f.tipo === 'artigo' ? ' (PubMed, resumo)' : ' (base curada da Nira)'}`
  })
  return `\n\n### Fontes\n\n${linhas.join('\n')}\n\n_Relatório educativo. Não substitui avaliação profissional._\n`
}

export interface DependenciasDaPesquisa {
  /** Pede ao modelo o plano (JSON em texto). */
  planejar: (pergunta: string) => Promise<string>
  baseCurada: (pergunta: string, limite?: number) => Promise<TrechoDaNira[]>
  artigos?: (buscas: string[]) => Promise<ArtigoCientifico[]>
  etapa: (rotulo: string) => void
}

/** Planeja e recupera as fontes. A síntese (com ferramentas de dados) fica com a rota. */
export async function prepararPesquisa(pergunta: string, deps: DependenciasDaPesquisa): Promise<{ plano: PlanoDePesquisa; fontes: FonteDaPesquisa[] }> {
  deps.etapa('Planejando a pesquisa')
  let plano: PlanoDePesquisa
  try {
    plano = lerPlano(await deps.planejar(pergunta), pergunta)
  } catch {
    plano = { subperguntas: [pergunta], buscas: [] }
  }

  if (!plano.buscas.length) plano = { ...plano, buscas: buscasDeReserva(pergunta) }

  deps.etapa(`Consultando a base curada (${plano.subperguntas.length} ${plano.subperguntas.length === 1 ? 'pergunta' : 'perguntas'})`)
  const trechos = (await Promise.all(plano.subperguntas.map((s) => deps.baseCurada(s, 3)))).flat()

  let artigos: ArtigoCientifico[] = []
  if (plano.buscas.length) {
    deps.etapa('Buscando literatura científica no PubMed')
    artigos = await (deps.artigos ?? ((b) => buscarArtigos(b)))(plano.buscas).catch(() => [])
    deps.etapa(`${artigos.length} ${artigos.length === 1 ? 'artigo lido' : 'artigos lidos'} (resumos)`)
  }
  return { plano, fontes: montarFontes(trechos, artigos) }
}
