import { buscarGuardado } from './apiDeDados.js'
import { API_DADOS_URL } from './config.js'

/**
 * O que a Nira lê da API de dados — usado pelo motor nativo e pelas
 * ferramentas que o modelo chama.
 */

/** O recorte que a tela tinha aplicado quando a pergunta saiu. */
export interface RecorteDaPergunta {
  periodo: string
  uf: string | null
  faixaEtaria: string
  sexo: string
  dose: string
}

const PERIODO = /^\d{4}-\d{4}$/
const UF = /^[A-Z]{2}$/
/* Faixa, sexo e dose são valores fechados da API (`9-14`, `feminino`,
   `esquema-completo`, `todas`…): aqui só se garante que nada além disso entra na
   URL. O hífen precisa passar — sem ele a faixa e a dose do painel viravam "todas". */
const VALOR_SIMPLES = /^[a-z0-9_-]{1,20}$/

const simples = (v: unknown, padrao: string) =>
  typeof v === 'string' && VALOR_SIMPLES.test(v) ? v : padrao

export const periodoValido = (v: unknown): v is string => typeof v === 'string' && PERIODO.test(v)
export const ufValida = (v: unknown): v is string => typeof v === 'string' && UF.test(v)

/**
 * Lê o recorte mandado pelo app, e só aceita o formato que a API entende.
 *
 * Sem recorte, vale o padrão do app (2025, Brasil). Sem `uf` explícito a API
 * assume SP — por isso a consulta sempre manda `uf`, e "todos" quando é o Brasil.
 */
export function lerRecorte(bruto: unknown): RecorteDaPergunta {
  const r = (bruto && typeof bruto === 'object' ? bruto : {}) as Record<string, unknown>
  return {
    periodo: periodoValido(r.periodo) ? r.periodo : '2025-2025',
    uf: ufValida(r.uf) ? r.uf : null,
    faixaEtaria: simples(r.faixaEtaria, 'todas'),
    sexo: simples(r.sexo, 'todos'),
    dose: simples(r.dose, 'todas'),
  }
}

export function rotuloDoRecorte({ periodo, uf }: Pick<RecorteDaPergunta, 'periodo' | 'uf'>): string {
  const [de, ate] = periodo.split('-')
  return `${uf ?? 'Brasil'}, ${de === ate ? de : `${de} a ${ate}`}`
}

/** Os parâmetros de filtro que toda rota de dados aceita. */
export function parametrosDoRecorte(recorte: RecorteDaPergunta): URLSearchParams {
  return new URLSearchParams({
    periodo: recorte.periodo,
    uf: recorte.uf ?? 'todos',
    faixaEtaria: recorte.faixaEtaria,
    sexo: recorte.sexo,
    dose: recorte.dose,
  })
}

/**
 * GET na API de dados; `null` quando ela não está configurada ou não respondeu.
 *
 * Passa pelo mesmo cache das telas (`buscarGuardado`, cinco minutos): uma
 * pergunta à Nira logo depois de abrir o painel não volta à API, e `risco` e
 * `lacuna` (mais de 1 MB cada) não são baixados a cada pergunta.
 *
 * `ip` vai como `x-forwarded-for`, como em `apiDeDados.ts`: sem ele, as
 * consultas da Nira de todos os usuários dividiriam o limite de pedidos do IP
 * deste backend.
 */
export async function buscarNaApi(
  caminho: string,
  parametros?: URLSearchParams,
  ip?: string,
): Promise<any | null> {
  if (!API_DADOS_URL) return null
  const url = new URL(caminho, API_DADOS_URL)
  if (parametros) url.search = parametros.toString()
  try {
    const resposta = await buscarGuardado(`${url.pathname}${url.search}`, async () => {
      const r = await fetch(url, {
        headers: ip ? { 'x-forwarded-for': ip } : undefined,
        signal: AbortSignal.timeout(8000),
      })
      return { status: r.status, tipo: r.headers.get('content-type'), corpo: await r.text() }
    })
    return resposta.status === 200 ? JSON.parse(resposta.corpo) : null
  } catch {
    return null
  }
}
