/**
 * A ficha de dados que acompanha cada pergunta ao Assistente.
 *
 * ## Por que ela existe
 *
 * O prompt do agente trazia os números escritos à mão — "645 municípios",
 * "2014 a 2022", "segunda dose não existe nesta versão". Todos eram verdade
 * quando foram escritos, e nenhum era mais: a base foi a 5.571 municípios, a
 * série chegou a 2026 e a 2ª dose passou a ser contada. O assistente então
 * NEGAVA dado que existe, com a confiança de quem está seguindo instrução.
 *
 * Prompt que carrega número apodrece — a única questão é quando. Então a
 * divisão aqui é: o prompt guarda as REGRAS, que mudam devagar e por decisão;
 * esta ficha traz os NÚMEROS, lidos da base a cada pergunta.
 *
 * ## O que ela não é
 *
 * Não é acesso à base. O assistente continua sem consultar nada por conta
 * própria: recebe um retrato pequeno e fixo, e o que estiver fora dele ele tem
 * de dizer que não sabe. É deliberado — um modelo livre que "busca" acaba
 * inventando a busca.
 */

import { API_DADOS_URL } from './config.js'

/** Retrato pequeno de propósito: cabe no prompt sem empurrar a conversa para fora. */
interface Ficha {
  texto: string
  emCache: boolean
}

/**
 * Cinco minutos.
 *
 * A base é reconstruída por ETL, não por escrita ao vivo — dentro de uma
 * conversa ela não muda. O cache existe para uma rajada de perguntas não virar
 * uma rajada de consultas, e é curto o bastante para que uma carga nova apareça
 * no assistente sem ninguém reiniciar nada.
 */
const VALIDADE_MS = 5 * 60 * 1000

/**
 * Orçamento de espera, POR CONSULTA.
 *
 * Por consulta, e não para o conjunto: a primeira versão usava um
 * `AbortController` único para as quatro, e bastou `/api/dashboard` passar do
 * prazo para as outras três — que já tinham respondido — serem canceladas
 * junto. A ficha saía vazia, e o assistente respondia "não tenho os números"
 * com a base inteira de pé.
 *
 * Ficha parcial vale muito mais que ficha nenhuma: cada linha que chega é uma
 * linha que o modelo não precisa inventar.
 *
 * Três segundos é folga em produção, onde a rota mais lenta responde em 0,42s
 * a frio e 0,10s quente (medido na VPS). No desenvolvimento em Windows a mesma
 * rota leva 3s porque o SQLite vive num volume montado — é lentidão do
 * ambiente, não do produto, e não é ela que deve ditar o prazo.
 */
const LIMITE_MS = 3000

let cache: { texto: string; expiraEm: number } | null = null

async function buscar(caminho: string): Promise<any | null> {
  if (!API_DADOS_URL) return null
  try {
    const resposta = await fetch(new URL(caminho, API_DADOS_URL), {
      signal: AbortSignal.timeout(LIMITE_MS),
    })
    if (!resposta.ok) return null
    return await resposta.json()
  } catch {
    // Fonte fora do ar, ou lenta demais, é ausência — não erro do assistente.
    // A ficha sai menor, e o que faltar o modelo tem de dizer que não sabe.
    return null
  }
}

function pct(valor: unknown): string {
  return typeof valor === 'number' ? `${valor.toFixed(1).replace('.', ',')}%` : 'não medido'
}

function inteiro(valor: unknown): string {
  return typeof valor === 'number' ? valor.toLocaleString('pt-BR') : 'não medido'
}

export async function fichaDeDados(): Promise<Ficha> {
  if (cache && cache.expiraEm > Date.now()) {
    return { texto: cache.texto, emCache: true }
  }

  /*
   * Uma de cada vez, e não `Promise.all`.
   *
   * Paralelizar parecia grátis e era o contrário: a API lê SQLite de forma
   * SÍNCRONA, num processo só. As quatro chegam juntas, a mais pesada segura o
   * laço de eventos, e as outras três esperam sem estar sendo atendidas —
   * medido, as quatro estouravam o mesmo prazo de 3s e a ficha saía vazia.
   *
   * Em fila, cada uma tem o prazo inteiro para si e o servidor faz uma coisa
   * por vez, que é o que ele faz de qualquer jeito.
   */
  const painel = await buscar('/api/dashboard')
  const doses = await buscar('/api/doses?periodo=2026-2026')
  const risco = await buscar('/api/risco')
  const fontes = await buscar('/api/dados/fontes')

  if (!painel && !doses && !risco) return { texto: '', emCache: false }

  const linhas: string[] = [
    'FICHA DE DADOS (lida da base agora; use estes números, e nenhum outro):',
  ]

  if (painel) {
    linhas.push(
      `- Cobertura de 1ª dose no último ano medido: ${pct(painel.coverage)} ` +
        `(variação de ${pct(painel.coverageDelta)} contra o período anterior).`,
      `- Municípios analisados: ${inteiro(painel.analysedMunicipalities)}; ` +
        `abaixo da referência de ${inteiro(painel.target)}%: ${inteiro(painel.belowReference)}.`,
    )
    const serie = Array.isArray(painel.coverageSeries) ? painel.coverageSeries : []
    const observados = serie.filter((p: any) => !p.predicted)
    if (observados.length > 0) {
      const primeiro = observados[0]
      const ultimo = observados[observados.length - 1]
      linhas.push(
        `- Série observada: ${primeiro.year} = ${pct(primeiro.value)} … ` +
          `${ultimo.year} = ${pct(ultimo.value)} (${observados.length} anos medidos).`,
      )
    }
  }

  if (doses) {
    linhas.push(
      '- Esquema vacinal, contado no microdado da RNDS (2023 em diante): ' +
        `2ª dose em ${pct(doses.secondDose)} de quem iniciou; ` +
        `esquema completo em ${pct(doses.completeSchedule)}; ` +
        `${inteiro(doses.pessoasQueCompletaram)} pessoas completaram de ` +
        `${inteiro(doses.pessoasQueIniciaram)} que iniciaram.`,
      '- Abandono entre doses NÃO é calculado, e isso é decisão, não falta de dado: ' +
        'desde 2024 o calendário é de dose única, então chamar "só tomou a 1ª" de ' +
        'abandono acusaria de faltoso quem está em dia.',
    )
  }

  if (risco && Array.isArray(risco.distribution)) {
    const partes = risco.distribution.map(
      (d: any) => `${d.level} ${inteiro(d.municipalities)}`,
    )
    linhas.push(
      `- Distribuição de risco: ${partes.join(', ')}` +
        (risco.unclassified ? `, sem classificação ${inteiro(risco.unclassified)}` : '') +
        `, de ${inteiro(risco.total)} municípios.`,
    )
  }

  if (fontes?.updatedAt) {
    linhas.push(`- Base atualizada em ${String(fontes.updatedAt).slice(0, 10)}.`)
  }

  const texto = linhas.join('\n')
  cache = { texto, expiraEm: Date.now() + VALIDADE_MS }
  return { texto, emCache: false }
}
