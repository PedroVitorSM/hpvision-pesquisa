/**
 * Exporta uma `<table>` renderizada para .xlsx, sem biblioteca.
 *
 * Lê o que a pessoa vê (cabeçalho e linhas exibidas), converte números e
 * percentuais em células numéricas e monta o pacote OOXML num zip sem
 * compressão. Colunas sem nenhum dado (ícones de ação) ficam de fora.
 *
 * A planilha sai com a identidade do HPVISION: bloco de título, assinatura
 * (quem gerou, o cargo e o recorte), cabeçalho em azul-marinho, linhas
 * zebradas, filtro, painel congelado e nota de rodapé.
 * shortcut: só as linhas que estão no DOM — uma tabela paginada exporta a
 * página aberta; exportar o conjunto todo pede o dado, não a tabela.
 */

export interface DadosDaTabela {
  cabecalho: string[]
  linhas: string[][]
}

/** Quem gerou o arquivo e sob qual recorte — vai no bloco de assinatura. */
export interface MetaDeExportacao {
  autor?: string
  cargo?: string
  recorte?: string
}

/** "unidades-de-saude" → "Unidades de saúde"; título já legível passa como está. */
export function tituloLegivel(titulo: string): string {
  if (/[A-ZÁÉÍÓÚÂÊÔÃÕÇ]| /.test(titulo)) return titulo
  const t = titulo.replace(/-/g, ' ').trim()
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export const NOME_DO_SISTEMA = 'HPVISION — Vigilância da cobertura vacinal contra o HPV'
export const NOTA_DE_RODAPE =
  'Documento gerado automaticamente pelo HPVISION. Confira os números na fonte oficial antes de decidir.'

/** "Gerado em 30/10/2026 21:40 por Maria Souza — Analista". */
export function linhaDeAssinatura(meta?: MetaDeExportacao, agora = new Date()): string {
  const quando = agora.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
  const quem = meta?.autor ? ` por ${meta.autor}${meta.cargo ? ` — ${meta.cargo}` : ''}` : ''
  return `Gerado em ${quando}${quem}`
}

const limpar = (texto: string | null | undefined) => (texto ?? '').replace(/\s+/g, ' ').trim()

/** O texto que a pessoa vê na célula: sem <style>, <script> nem ícones (um estilo embutido virava texto na planilha). */
function textoDaCelula(celula: HTMLTableCellElement): string {
  const copia = celula.cloneNode(true) as HTMLElement
  copia.querySelectorAll('style, script, svg, noscript').forEach((no) => no.remove())
  return limpar(copia.textContent)
}

export function lerTabela(tabela: HTMLTableElement | null): DadosDaTabela {
  if (!tabela) return { cabecalho: [], linhas: [] }
  const linhaDoCabecalho = tabela.tHead?.rows[0] ?? tabela.rows[0]
  const cabecalho = Array.from(linhaDoCabecalho?.cells ?? []).map((celula) =>
    textoDaCelula(celula),
  )
  const corpo = tabela.tBodies.length
    ? Array.from(tabela.tBodies).flatMap((parte) => Array.from(parte.rows))
    : Array.from(tabela.rows).slice(1)
  const linhas = corpo.map((linha) =>
    Array.from(linha.cells).map(textoDaCelula),
  )

  // Coluna sem nenhum dado (ícones de ação, mesmo com título só para leitor de tela) fica de fora.
  const manter = cabecalho.map((titulo, i) =>
    linhas.length === 0 ? titulo !== '' : linhas.some((linha) => (linha[i] ?? '') !== ''),
  )
  return {
    cabecalho: cabecalho.filter((_, i) => manter[i]),
    linhas: linhas.map((linha) => linha.filter((_, i) => manter[i])),
  }
}

/* ------------------------------------------------------------------ xlsx */

const TABELA_CRC = (() => {
  const tabela = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    tabela[n] = c >>> 0
  }
  return tabela
})()

function crc32(dados: Uint8Array): number {
  let c = 0xffffffff
  for (const byte of dados) c = (TABELA_CRC[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

const u16 = (v: number) => [v & 255, (v >> 8) & 255]
const u32 = (v: number) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255]

/** Zip no modo "stored" (sem compressão): o suficiente para um .xlsx. */
export function criarZip(arquivos: { nome: string; dados: Uint8Array }[]): Uint8Array {
  const codificador = new TextEncoder()
  const locais: number[][] = []
  const centrais: number[][] = []
  const corpos: Uint8Array[] = []
  let deslocamento = 0

  for (const { nome, dados } of arquivos) {
    const nomeBytes = codificador.encode(nome)
    const crc = crc32(dados)
    const tamanho = dados.length
    const comum = [...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21)]
    const tamanhos = [
      ...u32(crc),
      ...u32(tamanho),
      ...u32(tamanho),
      ...u16(nomeBytes.length),
      ...u16(0),
    ]

    const local = [0x50, 0x4b, 0x03, 0x04, ...comum, ...tamanhos, ...nomeBytes]
    locais.push(local)
    corpos.push(dados)
    centrais.push([
      0x50,
      0x4b,
      0x01,
      0x02,
      ...u16(20),
      ...comum,
      ...tamanhos,
      ...u16(0),
      ...u16(0),
      ...u16(0),
      ...u32(0),
      ...u32(deslocamento),
      ...nomeBytes,
    ])
    deslocamento += local.length + tamanho
  }

  const diretorio = centrais.flat()
  const fim = [
    0x50,
    0x4b,
    0x05,
    0x06,
    ...u16(0),
    ...u16(0),
    ...u16(arquivos.length),
    ...u16(arquivos.length),
    ...u32(diretorio.length),
    ...u32(deslocamento),
    ...u16(0),
  ]

  const saida = new Uint8Array(deslocamento + diretorio.length + fim.length)
  let posicao = 0
  locais.forEach((cabecalho, i) => {
    saida.set(cabecalho, posicao)
    posicao += cabecalho.length
    const corpo = corpos[i] ?? new Uint8Array()
    saida.set(corpo, posicao)
    posicao += corpo.length
  })
  saida.set(diretorio, posicao)
  saida.set(fim, posicao + diretorio.length)
  return saida
}

const escapar = (texto: string) =>
  texto
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

function colunaLetra(indice: number): string {
  let n = indice + 1
  let letras = ''
  while (n > 0) {
    letras = String.fromCharCode(65 + ((n - 1) % 26)) + letras
    n = Math.floor((n - 1) / 26)
  }
  return letras
}

/** "1.234,5" → 1234.5; "22,6%" → 0.226 (formato percentual); texto → null. */
export function lerNumero(texto: string): { valor: number; percentual: boolean } | null {
  const t = texto.trim()
  const percentual = /^-?\d+(,\d+)?\s?%$/.test(t)
  const simples = /^-?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/.test(t)
  if (!percentual && !simples) return null
  const limpo = t.replace('%', '').trim()
  // "0123" é código, não quantidade: o zero à esquerda precisa sobreviver.
  if (/^-?0\d/.test(limpo) && !limpo.includes(',')) return null
  const valor = Number(limpo.replace(/\./g, '').replace(',', '.'))
  if (!Number.isFinite(valor)) return null
  return { valor: percentual ? valor / 100 : valor, percentual }
}

/* Índices de `cellXfs` em `styles.xml` (mais abaixo). */
const ESTILO = {
  geral: 0,
  percentual: 1,
  cabecalho: 2,
  sistema: 3,
  titulo: 4,
  meta: 5,
  zebra: 6,
  zebraPercentual: 7,
  inteiro: 8,
  zebraInteiro: 9,
  faixa: 10,
  acento: 11,
  rodape: 12,
  codigo: 13,
  zebraCodigo: 14,
  cabecalhoNumerico: 15,
} as const

/** Linhas do bloco de título; o cabeçalho da tabela é a de baixo. */
const LINHAS_DO_TOPO = 4
const LINHA_DO_CABECALHO = LINHAS_DO_TOPO + 2

function planilha(
  { cabecalho, linhas }: DadosDaTabela,
  tituloBruto: string,
  meta?: MetaDeExportacao,
) {
  const titulo = tituloLegivel(tituloBruto)
  const ultima = colunaLetra(Math.max(0, cabecalho.length - 1))

  const textoEm = (texto: string, coluna: number, linha: number, estilo: number) =>
    texto === ''
      ? ''
      : `<c r="${colunaLetra(coluna)}${linha}" t="inlineStr" s="${estilo}"><is><t xml:space="preserve">${escapar(texto)}</t></is></c>`

  /* Colunas de ano ou de código: número inteiro SEM separador de milhar ("2025", não "2.025"). */
  const semMilhar = cabecalho.map((nome, j) => {
    if (/\b(ano|c[oó]digo|ibge|cnes|id)\b/i.test(nome)) return true
    const amostra = linhas
      .slice(0, 200)
      .map((l) => (l[j] ?? '').trim())
      .filter((t) => t !== '')
    return amostra.length > 0 && amostra.every((t) => /^(19|20)\d{2}$/.test(t))
  })
  /* Colunas numéricas: o cabeçalho acompanha o alinhamento à direita dos valores. */
  const numericas = cabecalho.map((_, j) => {
    const amostra = linhas
      .slice(0, 200)
      .map((l) => (l[j] ?? '').trim())
      .filter((t) => t !== '')
    return amostra.length > 0 && amostra.every((t) => lerNumero(t) !== null)
  })

  const celulaDeDado = (texto: string, coluna: number, linha: number, zebra: boolean) => {
    const ref = `${colunaLetra(coluna)}${linha}`
    const numero = lerNumero(texto)
    if (numero && semMilhar[coluna] && !numero.percentual && Number.isInteger(numero.valor)) {
      return `<c r="${ref}" s="${zebra ? ESTILO.zebraCodigo : ESTILO.codigo}"><v>${numero.valor}</v></c>`
    }
    if (numero) {
      const inteiro = !numero.percentual && Number.isInteger(numero.valor)
      const estilo = numero.percentual
        ? zebra
          ? ESTILO.zebraPercentual
          : ESTILO.percentual
        : inteiro
          ? zebra
            ? ESTILO.zebraInteiro
            : ESTILO.inteiro
          : zebra
            ? ESTILO.zebra
            : ESTILO.geral
      return `<c r="${ref}" s="${estilo}"><v>${numero.valor}</v></c>`
    }
    return textoEm(texto, coluna, linha, zebra ? ESTILO.zebra : ESTILO.geral)
  }

  const larguras = cabecalho.map((_, i) =>
    Math.min(
      60,
      Math.max(
        12,
        (cabecalho[i] ?? '').length + 4,
        ...linhas.slice(0, 500).map((linha) => (linha[i] ?? '').length + 2),
      ),
    ),
  )
  const colunas = larguras
    .map((l, i) => `<col min="${i + 1}" max="${i + 1}" width="${l}" customWidth="1"/>`)
    .join('')

  const celulasVazias = (linha: number, estilo: number) =>
    cabecalho
      .map((_, j) => (j < 1 ? '' : `<c r="${colunaLetra(j)}${linha}" s="${estilo}"/>`))
      .join('')

  /* Faixa de abertura no molde do HPVISION: fundo azul-marinho, título branco e filete azul. */
  const topo = [
    `<row r="1" ht="22" customHeight="1">${textoEm(NOME_DO_SISTEMA, 0, 1, ESTILO.sistema)}${celulasVazias(1, ESTILO.faixa)}</row>`,
    `<row r="2" ht="30" customHeight="1">${textoEm(titulo, 0, 2, ESTILO.titulo)}${celulasVazias(2, ESTILO.faixa)}</row>`,
    `<row r="3" ht="18" customHeight="1">${textoEm(linhaDeAssinatura(meta), 0, 3, ESTILO.sistema)}${celulasVazias(3, ESTILO.faixa)}</row>`,
    `<row r="4" ht="18" customHeight="1">${textoEm(meta?.recorte ? `Recorte: ${meta.recorte}` : 'Recorte: todos os dados disponíveis', 0, 4, ESTILO.sistema)}${celulasVazias(4, ESTILO.faixa)}</row>`,
    `<row r="5" ht="3" customHeight="1"><c r="A5" s="${ESTILO.acento}"/>${celulasVazias(5, ESTILO.acento)}</row>`,
  ].join('')

  const cabecalhoXml = `<row r="${LINHA_DO_CABECALHO}" ht="24" customHeight="1">${cabecalho
    .map((nome, j) =>
      textoEm(
        nome,
        j,
        LINHA_DO_CABECALHO,
        numericas[j] ? ESTILO.cabecalhoNumerico : ESTILO.cabecalho,
      ),
    )
    .join('')}</row>`

  const corpo = linhas
    .map((linha, i) => {
      const numeroDaLinha = LINHA_DO_CABECALHO + 1 + i
      const celulas = cabecalho
        .map((_, j) => celulaDeDado(linha[j] ?? '', j, numeroDaLinha, i % 2 === 1))
        .join('')
      return `<row r="${numeroDaLinha}">${celulas}</row>`
    })
    .join('')

  const linhaDoRodape = LINHA_DO_CABECALHO + linhas.length + 2
  const rodape = `<row r="${linhaDoRodape}">${textoEm(NOTA_DE_RODAPE, 0, linhaDoRodape, ESTILO.rodape)}</row>`
  const fimDosDados = LINHA_DO_CABECALHO + Math.max(1, linhas.length)

  const mesclar = [1, 2, 3, 4, linhaDoRodape]
    .map((linha) => `<mergeCell ref="A${linha}:${ultima}${linha}"/>`)
    .join('')

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><tabColor rgb="FF1D2A3D"/><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${LINHA_DO_CABECALHO}" topLeftCell="A${LINHA_DO_CABECALHO + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${colunas}</cols><sheetData>${topo}${cabecalhoXml}${corpo}${rodape}</sheetData><autoFilter ref="A${LINHA_DO_CABECALHO}:${ultima}${fimDosDados}"/><mergeCells count="5">${mesclar}</mergeCells><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`
}

/* Paleta e tipografia do molde (HPVISION-qualidade-do-registro.xlsx). */
const FAIXA = 'FF1D2A3D'
const AZUL_MARINHO = 'FF24354A'
const DESTAQUE = 'FF2A78D6'
const ZEBRA = 'FFF8FAFC'
const LINHA = 'FFE0E5EC'

const fonte = (tam: number, cor: string, negrito = false) =>
  `<font>${negrito ? '<b/>' : ''}<sz val="${tam}"/><color rgb="${cor}"/><name val="Manrope"/><family val="2"/></font>`
const preencher = (cor: string) =>
  `<fill><patternFill patternType="solid"><fgColor rgb="${cor}"/><bgColor indexed="64"/></patternFill></fill>`
const xf = (num: number, fonteId: number, fillId: number, borda: number, alinhamento = '') =>
  `<xf numFmtId="${num}" fontId="${fonteId}" fillId="${fillId}" borderId="${borda}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"${alinhamento ? ' applyAlignment="1">' + alinhamento + '</xf>' : '/>'}`

const ESTILOS_XML =
  '<numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0"/><numFmt numFmtId="165" formatCode="0.0%"/></numFmts>' +
  `<fonts count="6">${fonte(10, 'FF192535')}${fonte(10, 'FFFFFFFF', true)}${fonte(17, 'FFFFFFFF', true)}${fonte(10, 'FFA4B2C7')}${fonte(9, 'FF647184')}${fonte(8, 'FF647184')}</fonts>` +
  `<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${preencher(AZUL_MARINHO)}${preencher(ZEBRA)}${preencher(FAIXA)}${preencher(DESTAQUE)}</fills>` +
  `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="${LINHA}"/></bottom><diagonal/></border></borders>` +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  `<cellXfs count="16">${[
    xf(0, 0, 0, 1),
    xf(165, 0, 0, 1),
    xf(0, 1, 2, 0, '<alignment horizontal="left" vertical="center" wrapText="1"/>'),
    xf(0, 3, 4, 0, '<alignment vertical="center"/>'),
    xf(0, 2, 4, 0, '<alignment vertical="center"/>'),
    xf(0, 4, 0, 0),
    xf(0, 0, 3, 1),
    xf(165, 0, 3, 1),
    xf(164, 0, 0, 1),
    xf(164, 0, 3, 1),
    xf(0, 0, 4, 0),
    xf(0, 0, 5, 0),
    xf(0, 5, 0, 0),
    xf(1, 0, 0, 1),
    xf(1, 0, 3, 1),
    xf(0, 1, 2, 0, '<alignment horizontal="right" vertical="center" wrapText="1"/>'),
  ].join('')}</cellXfs>`

export function gerarXlsx(
  dados: DadosDaTabela,
  tituloBruto: string,
  meta?: MetaDeExportacao,
): Blob {
  const titulo = tituloLegivel(tituloBruto)
  const codificador = new TextEncoder()
  const aba = escapar(
    titulo
      .replace(/[[\]:*?/\\]/g, ' ')
      .trim()
      .slice(0, 31) || 'Tabela',
  )
  const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
  const rel = 'http://schemas.openxmlformats.org/package/2006/relationships'
  const doc = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const prologo = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'

  const partes: Record<string, string> = {
    '[Content_Types].xml': `${prologo}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': `${prologo}<Relationships xmlns="${rel}"><Relationship Id="rId1" Type="${doc}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${prologo}<workbook xmlns="${ns}" xmlns:r="${doc}"><sheets><sheet name="${aba}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'${aba.replace(/'/g, "''")}'!$${LINHA_DO_CABECALHO}:$${LINHA_DO_CABECALHO}</definedName></definedNames></workbook>`,
    'xl/_rels/workbook.xml.rels': `${prologo}<Relationships xmlns="${rel}"><Relationship Id="rId1" Type="${doc}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${doc}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${prologo}<styleSheet xmlns="${ns}">${ESTILOS_XML}</styleSheet>`,
    'xl/worksheets/sheet1.xml': planilha(dados, titulo, meta),
  }

  const bytes = criarZip(
    Object.entries(partes).map(([nome, conteudo]) => ({
      nome,
      dados: codificador.encode(conteudo),
    })),
  )
  return new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

export function baixarXlsx(dados: DadosDaTabela, titulo: string, meta?: MetaDeExportacao) {
  const dia = new Date().toISOString().slice(0, 10)
  const base =
    titulo
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'tabela'
  const url = URL.createObjectURL(gerarXlsx(dados, titulo, meta))
  const link = document.createElement('a')
  link.href = url
  link.download = `hpvision-${base}-${dia}.xlsx`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
