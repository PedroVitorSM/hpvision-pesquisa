import { API_URL } from '@/services/environment'

/**
 * Baixa um arquivo da API, com a mesma autenticação das outras chamadas.
 *
 * ## Por que não é um `<a href>`
 *
 * A sessão vai em cookie `HttpOnly`, no mesmo origem — e um link comum não
 * passa pelo `fetch`: o navegador abriria a URL e, em 401 ou em erro do
 * recorte, receberia o JSON de erro como se fosse o arquivo. Por `fetch` dá
 * para conferir `resposta.ok` e o motivo ANTES de entregar nada.
 *
 * Então o arquivo vem por `fetch` e só depois vira um `blob:` local que o
 * clique programático consome.
 *
 * ## O nome do arquivo vem do servidor
 *
 * `Content-Disposition` já traz `filename`, e é ele que manda. Montar o nome no
 * cliente duplicaria a regra e abriria a chance de a planilha chegar com um
 * nome que não descreve o recorte que ela contém.
 */
export async function baixarArquivo(caminho: string, query: Record<string, string | number> = {}) {
  const parametros = new URLSearchParams()
  for (const [chave, valor] of Object.entries(query)) parametros.set(chave, String(valor))
  const busca = parametros.toString()
  const url = busca ? `${API_URL}${caminho}?${busca}` : `${API_URL}${caminho}`

  const resposta = await fetch(url, {
    headers: { Accept: 'text/csv' },
  })

  if (!resposta.ok) {
    /* O corpo do erro da API é JSON com `message`. Mostrar "falha ao baixar"
       esconderia o motivo — e o motivo costuma ser acionável ("não há linha
       nenhuma neste ano"). */
    let motivo = `A API respondeu ${resposta.status}.`
    try {
      const corpo = await resposta.json()
      if (typeof corpo?.message === 'string') motivo = corpo.message
    } catch {
      /* Resposta sem JSON: fica a mensagem de status mesmo. */
    }
    throw new Error(motivo)
  }

  const disposicao = resposta.headers.get('content-disposition') ?? ''
  const nome = /filename="?([^"]+)"?/.exec(disposicao)?.[1] ?? 'hpvision.csv'

  const blob = await resposta.blob()
  const endereco = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = endereco
  link.download = nome
  document.body.appendChild(link)
  link.click()
  link.remove()
  /* Sem revogar, o blob fica na memória da aba até ela fechar. Num relatório de
     alguns megabytes, baixar dez vezes segura dezenas de megabytes à toa. */
  URL.revokeObjectURL(endereco)

  return nome
}

/**
 * Pede o arquivo CSV à API (mesma autenticação) e devolve o texto, sem baixar:
 * quem chama mostra a prévia e deixa a pessoa escolher Excel ou PDF.
 */
export async function lerArquivoCsv(caminho: string, query: Record<string, string | number> = {}) {
  const parametros = new URLSearchParams()
  for (const [chave, valor] of Object.entries(query)) parametros.set(chave, String(valor))
  const busca = parametros.toString()
  const resposta = await fetch(busca ? `${API_URL}${caminho}?${busca}` : `${API_URL}${caminho}`, {
    headers: { Accept: 'text/csv' },
  })
  if (!resposta.ok) {
    let motivo = `A API respondeu ${resposta.status}.`
    try {
      const corpo = await resposta.json()
      if (typeof corpo?.message === 'string') motivo = corpo.message
    } catch {
      /* Resposta sem JSON: fica a mensagem de status. */
    }
    throw new Error(motivo)
  }
  return resposta.text()
}
