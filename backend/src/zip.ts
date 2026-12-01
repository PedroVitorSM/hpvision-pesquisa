import { inflateRawSync } from 'node:zlib'

/**
 * Leitor de ZIP mínimo — só o que um arquivo do Office exige.
 *
 * ## Por que não uma biblioteca
 *
 * `docx`, `xlsx` e `pptx` são ZIPs com XML dentro. Ler uma entrada nomeada de um
 * ZIP é percorrer o diretório central e inflar um bloco — o Node já traz o
 * `inflateRaw`, que é a única parte difícil. Uma dependência traria escrita de
 * arquivo, ZIP64, criptografia e streaming para fazer o que aqui são sessenta
 * linhas de leitura.
 *
 * ## Por que não `unzip` do sistema
 *
 * O binário existe na imagem por acidente do `node:22-slim`, não por declaração.
 * Depender dele é depender de algo que ninguém prometeu, e que some numa troca
 * de imagem base — sem erro de build, só uma falha em produção.
 *
 * ## O que NÃO cobre
 *
 * ZIP64 (acima de 4 GB ou 65535 entradas), volumes divididos e entradas
 * cifradas. Nada disso aparece num documento de escritório; se aparecer, a
 * leitura falha com mensagem clara em vez de devolver lixo.
 */

/** Assinatura do fim do diretório central: "PK\x05\x06". */
const FIM_DIRETORIO = 0x06054b50
/** Assinatura de uma entrada do diretório central. */
const ENTRADA_DIRETORIO = 0x02014b50

export class ZipInvalido extends Error {}

/**
 * O arquivo estourou o teto de descompressão — é uma zip bomb, não um documento.
 *
 * Herda de `ZipInvalido` de propósito: todos os pontos que já tratam "este ZIP
 * não dá para ler" passam a tratá-lo sem mudar, e quem responde HTTP (ver
 * `DocumentoInvalido.status`, em `documentos.ts`) distingue 413 de 400 pelo
 * tipo — o arquivo recusado por tamanho não é o mesmo problema de um ZIP
 * corrompido, e a mensagem para a pessoa é outra.
 */
export class ZipGrande extends ZipInvalido {}

/**
 * Teto de bytes DESCOMPRIMIDOS por entrada do ZIP.
 *
 * Um documento de escritório legítimo tem XML de poucos megabytes; 64 MB por
 * entrada é folga de ordens de grandeza. O `inflateRawSync` recebe isto como
 * `maxOutputLength` e para de inflar ESTOURADO o teto — a memória alocada é a
 * do teto, nunca a do que o arquivo diz ser.
 */
const MAXIMO_ENTRADA = 64 * 1024 * 1024

/**
 * Teto de descompressão somado ao longo de TODAS as entradas lidas.
 *
 * Por entrada não basta: um ZIP com dez mil entradas de 60 MB também é bomba,
 * e o caminho `textos()` segura todas na mão ao mesmo tempo. O orçamento é do
 * `abrirZip`, que desconta o que cada leitura gasta.
 */
const MAXIMO_TOTAL = 256 * 1024 * 1024

/**
 * Razão máxima entre bytes descomprimidos e comprimidos.
 *
 * Deflate em XML de Office comprime na casa de 5 a 20 vezes; as zip bombs
 * públicas passam de 1000 para 1. O teto de 100 deixa margem para o
 * improvável sem deixar passar o que só existe para explodir memória.
 */
const RAZAO_MAXIMA = 100

interface Entrada {
  nome: string
  metodo: number
  offsetLocal: number
  tamanhoComprimido: number
}

/**
 * Acha o fim do diretório central.
 *
 * Ele fica no FIM do arquivo, depois de um comentário de tamanho variável — por
 * isso a varredura é de trás para frente. O comentário tem no máximo 65535
 * bytes, então o limite da busca é conhecido e não é preciso varrer tudo.
 */
function acharFimDoDiretorio(buffer: Buffer): number {
  const minimo = Math.max(0, buffer.length - 22 - 0xffff)
  for (let i = buffer.length - 22; i >= minimo; i--) {
    if (buffer.readUInt32LE(i) === FIM_DIRETORIO) return i
  }
  throw new ZipInvalido('Arquivo não parece um ZIP válido.')
}

/** Lista as entradas do arquivo, sem inflar nenhuma. */
function lerDiretorio(buffer: Buffer): Map<string, Entrada> {
  const fim = acharFimDoDiretorio(buffer)
  const total = buffer.readUInt16LE(fim + 10)
  let posicao = buffer.readUInt32LE(fim + 16)

  const entradas = new Map<string, Entrada>()
  for (let i = 0; i < total; i++) {
    /* Offset mentiroso apontaria além do buffer: `readUInt*LE` lançaria
       `RangeError` — um 500 no lugar de "ZIP inválido". Zebra por aqui. */
    if (posicao + 46 > buffer.length) throw new ZipInvalido('Diretório do ZIP corrompido.')
    if (buffer.readUInt32LE(posicao) !== ENTRADA_DIRETORIO) {
      throw new ZipInvalido('Diretório do ZIP corrompido.')
    }
    const metodo = buffer.readUInt16LE(posicao + 10)
    const tamanhoComprimido = buffer.readUInt32LE(posicao + 20)
    const tamanhoNome = buffer.readUInt16LE(posicao + 28)
    const tamanhoExtra = buffer.readUInt16LE(posicao + 30)
    const tamanhoComentario = buffer.readUInt16LE(posicao + 32)
    const offsetLocal = buffer.readUInt32LE(posicao + 42)
    const nome = buffer.toString('utf8', posicao + 46, posicao + 46 + tamanhoNome)

    entradas.set(nome, { nome, metodo, offsetLocal, tamanhoComprimido })
    posicao += 46 + tamanhoNome + tamanhoExtra + tamanhoComentario
  }
  return entradas
}

/**
 * Devolve o conteúdo de uma entrada como texto.
 *
 * O cabeçalho LOCAL é lido de novo em vez de confiar no diretório: os tamanhos
 * de nome e extra podem diferir entre os dois, e usar os do diretório para
 * pular o cabeçalho local desalinha a leitura em alguns geradores.
 *
 * `consumir` é o orçamento de descompressão do arquivo inteiro (ver
 * `abrirZip`): cada entrada avisa quanto gastou, e é ele que derruba a leitura
 * quando o conjunto passa do teto. O limite POR entrada o próprio
 * `inflateRawSync` aplica — `maxOutputLength` para de inflar no teto, então a
 * memória nunca é a que a bomba reivindica.
 */
function lerEntrada(buffer: Buffer, entrada: Entrada, consumir: (bytes: number) => void): string {
  const base = entrada.offsetLocal
  /* Do diretório central para o cabeçalho local: um `offsetLocal` mentiroso
     faria as leituras abaixo saltar para fora do buffer (`RangeError`, 500).
     Zebrado logo aqui, o ZIP vira "inválido" (400) como é devido. */
  if (base + 30 > buffer.length) throw new ZipInvalido('Entrada do ZIP corrompida.')
  const tamanhoNome = buffer.readUInt16LE(base + 26)
  const tamanhoExtra = buffer.readUInt16LE(base + 28)
  const inicio = base + 30 + tamanhoNome + tamanhoExtra
  const dados = buffer.subarray(inicio, inicio + entrada.tamanhoComprimido)

  if (entrada.metodo === 0) {
    /* Sem compressão não há bomba: o que existe é o que se lê. Só desconta. */
    consumir(dados.length)
    return dados.toString('utf8')
  }
  if (entrada.metodo === 8) {
    /* Os dois tetos numa conta só: 64 MB absolutos, e no máximo 100x o que
       veio comprimido — o menor dos dois vale. */
    const limite = Math.min(MAXIMO_ENTRADA, Math.max(entrada.tamanhoComprimido * RAZAO_MAXIMA, 1))
    let inflado: Buffer
    try {
      inflado = inflateRawSync(dados, { maxOutputLength: limite })
    } catch (causa) {
      if ((causa as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE') {
        throw new ZipGrande('Esta entrada cresce demais ao descomprimir — recusada como zip bomb.')
      }
      /* Bytes avariados falham com erro genérico do zlib: para a rota, ainda é
         "este ZIP não dá para ler" (400), não uma pane 500. */
      throw new ZipInvalido('Entrada do ZIP não pôde ser descomprimida.')
    }
    consumir(inflado.length)
    return inflado.toString('utf8')
  }
  throw new ZipInvalido(`Compressão não suportada (método ${entrada.metodo}).`)
}

/** Abre o ZIP uma vez e devolve funções para consultá-lo. */
export function abrirZip(buffer: Buffer) {
  const entradas = lerDiretorio(buffer)

  /*
   * Orçamento compartilhado de descompressão.
   *
   * Por entrada os tetos acima resolvem; o que sobra é o somatório — dez mil
   * entradas pequenas também enchem a memória, e `textos()` guarda todas as
   * respostas na mão enquanto percorre.
   */
  let descomprimidos = 0
  const consumir = (bytes: number): void => {
    descomprimidos += bytes
    if (descomprimidos > MAXIMO_TOTAL) {
      throw new ZipGrande('O ZIP descompacta para mais do que o teto aceita — recusado como zip bomb.')
    }
  }

  return {
    nomes: () => [...entradas.keys()],
    /** Texto de uma entrada, ou `null` quando ela não existe. */
    texto: (nome: string): string | null => {
      const entrada = entradas.get(nome)
      return entrada ? lerEntrada(buffer, entrada, consumir) : null
    },
    /** Todas as entradas cujo nome casa, em ordem — slides, planilhas. */
    textos: (padrao: RegExp): string[] =>
      [...entradas.keys()]
        .filter((nome) => padrao.test(nome))
        .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
        .map((nome) => lerEntrada(buffer, entradas.get(nome)!, consumir)),
  }
}
