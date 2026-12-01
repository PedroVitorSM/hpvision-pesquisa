import { abrirZip, ZipGrande, ZipInvalido } from './zip.js'

/**
 * Extração de texto de documentos, para o Assistente entender anexos.
 *
 * ## O que cada formato exige
 *
 * `docx`, `xlsx` e `pptx` são ZIPs com XML dentro — o texto está lá, cercado de
 * marcação de estilo que não interessa a um modelo de linguagem. O trabalho é
 * achar as partes certas e limpar o resto.
 *
 * Texto puro (`md`, `txt`, `csv`, `json`) passa direto.
 *
 * ## O que NÃO cobre
 *
 * PDF. Ele não é ZIP nem texto: é um formato de layout com fluxos comprimidos e
 * codificação de fonte própria, e extrair texto dele com fidelidade é um
 * projeto, não uma função. Sai com mensagem clara em vez de devolver lixo.
 */

export class DocumentoInvalido extends Error {
  /**
   * Status HTTP que a rota deve responder.
   *
   * 400 para "não deu para ler" (formato, XML faltando, arquivo corrompido) e
   * 413 para "grande demais" (zip bomb, ver `ZipGrande` em `zip.ts`): são
   * respostas diferentes para a pessoa — uma pede outro arquivo, a outra diz
   * que o arquivo passou do teto. Quem chama `extrairTexto` lê `status` e
   * repassa; o tratador de erro global de `index.ts` já faz isso.
   */
  readonly status: number

  constructor(mensagem: string, status = 400) {
    super(mensagem)
    this.status = status
  }
}

/** Teto do arquivo. Acima disto o texto extraído já não caberia no contexto. */
export const LIMITE_BYTES = 100 * 1024 * 1024

const ENTIDADES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
  '&#39;': "'",
}

/** Tira a marcação e devolve o texto legível. */
function semXml(xml: string): string {
  return xml
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_todo, n: string) => {
      const ponto = Number(n)
      /* `String.fromCodePoint` lança `RangeError` para além de U+10FFFF — e um
         documento com `&#99999999999;` mataria a leitura inteira com um erro
         que não é `DocumentoInvalido`. Entidade fora da faixa vira nada. */
      return ponto >= 0 && ponto <= 0x10ffff ? String.fromCodePoint(ponto) : ''
    })
    .replace(/&[a-z]+;|&#39;/gi, (e) => ENTIDADES[e.toLowerCase()] ?? e)
}

/** Junta linhas, colapsa espaço e derruba as vazias em excesso. */
function arrumar(texto: string): string {
  return texto
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/* ------------------------------------------------------------------ Word */

function doDocx(buffer: Buffer): string {
  const zip = abrirZip(buffer)
  const documento = zip.texto('word/document.xml')
  if (!documento) throw new DocumentoInvalido('O .docx não tem `word/document.xml`.')

  /* Cada `<w:p>` é um parágrafo e cada `<w:br/>` uma quebra: viram `\n` ANTES
     de a marcação cair, senão o documento inteiro colapsa numa linha só. */
  return arrumar(
    semXml(
      documento
        .replace(/<w:br\b[^>]*\/?>/g, '\n')
        .replace(/<\/w:p>/g, '\n')
        .replace(/<\/w:tr>/g, '\n')
        .replace(/<\/w:tc>/g, '\t'),
    ),
  )
}

/* --------------------------------------------------------------- Excel */

function doXlsx(buffer: Buffer): string {
  const zip = abrirZip(buffer)

  /*
   * O Excel guarda os textos repetidos numa tabela à parte e as células
   * referenciam o ÍNDICE. Sem resolver isso, uma planilha de texto vira uma
   * grade de números sem sentido.
   */
  const compartilhadas: string[] = []
  const tabela = zip.texto('xl/sharedStrings.xml')
  if (tabela) {
    for (const item of tabela.match(/<si>[\s\S]*?<\/si>/g) ?? []) {
      compartilhadas.push(semXml(item.replace(/<\/t>/g, '')))
    }
  }

  const partes: string[] = []
  const planilhas = zip.textos(/^xl\/worksheets\/sheet\d+\.xml$/)
  planilhas.forEach((planilha, indice) => {
    if (planilhas.length > 1) partes.push(`## Planilha ${indice + 1}`)
    for (const linha of planilha.match(/<row\b[\s\S]*?<\/row>/g) ?? []) {
      const celulas: string[] = []
      for (const celula of linha.match(/<c\b[^>]*>[\s\S]*?<\/c>|<c\b[^>]*\/>/g) ?? []) {
        const tipo = /\st="([^"]+)"/.exec(celula)?.[1]
        const valor = /<v>([\s\S]*?)<\/v>/.exec(celula)?.[1]
        if (valor === undefined) {
          /* `t="inlineStr"`: o texto vem dentro da célula, sem passar pela tabela. */
          const embutido = /<is>[\s\S]*?<\/is>/.exec(celula)?.[0]
          celulas.push(embutido ? semXml(embutido) : '')
          continue
        }
        celulas.push(tipo === 's' ? (compartilhadas[Number(valor)] ?? '') : semXml(valor))
      }
      /* Linha inteiramente vazia não vira linha: planilha tem muitas. */
      if (celulas.some((c) => c.trim())) partes.push(celulas.join('\t'))
    }
  })

  if (partes.length === 0) throw new DocumentoInvalido('A planilha não tem conteúdo legível.')
  return arrumar(partes.join('\n'))
}

/* ---------------------------------------------------------- PowerPoint */

function doPptx(buffer: Buffer): string {
  const zip = abrirZip(buffer)
  const slides = zip.textos(/^ppt\/slides\/slide\d+\.xml$/)
  if (slides.length === 0) throw new DocumentoInvalido('A apresentação não tem slides.')

  return arrumar(
    slides
      .map((slide, indice) => {
        /* `<a:p>` é o parágrafo do desenho; `<a:t>` carrega o texto. */
        const texto = semXml(slide.replace(/<\/a:p>/g, '\n'))
        return `## Slide ${indice + 1}\n${texto}`
      })
      .join('\n\n'),
  )
}

/* ------------------------------------------------------------------ rota */

const POR_EXTENSAO: Record<string, (b: Buffer) => string> = {
  docx: doDocx,
  xlsx: doXlsx,
  pptx: doPptx,
}

/** Formatos que passam direto, sem conversão. */
const TEXTO_PURO = new Set(['md', 'markdown', 'txt', 'csv', 'tsv', 'json', 'log', 'xml', 'yaml', 'yml'])

export function extrairTexto(nome: string, buffer: Buffer): string {
  const extensao = (nome.split('.').pop() ?? '').toLowerCase()

  if (TEXTO_PURO.has(extensao)) return arrumar(buffer.toString('utf8'))

  if (extensao === 'pdf') {
    throw new DocumentoInvalido(
      'PDF ainda não é lido. Exporte como .docx ou copie o texto para um .md.',
    )
  }

  const leitor = POR_EXTENSAO[extensao]
  if (!leitor) {
    throw new DocumentoInvalido(
      `Formato .${extensao} não suportado. Envie .docx, .xlsx, .pptx, .md, .csv, .txt, .json ou áudio.`,
    )
  }

  try {
    return leitor(buffer)
  } catch (causa) {
    if (causa instanceof ZipInvalido || causa instanceof DocumentoInvalido) {
      /* Zip bomb é 413 (tamanho), o resto é 400 (conteúdo) — e um
         `DocumentoInvalido` que já veio com status mantém o seu. */
      const status = causa instanceof DocumentoInvalido ? causa.status : causa instanceof ZipGrande ? 413 : 400
      throw new DocumentoInvalido(causa.message, status)
    }
    throw new DocumentoInvalido('Não foi possível ler este arquivo.')
  }
}
