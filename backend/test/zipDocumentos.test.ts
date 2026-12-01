import assert from 'node:assert/strict'
import { randomFillSync } from 'node:crypto'
import { deflateRawSync } from 'node:zlib'
import { test } from 'node:test'

import { abrirZip, ZipInvalido } from '../src/zip.js'
import { extrairTexto } from '../src/documentos.js'

/**
 * Maldade comum contra servidores que abrem documentos de escritório: offsets
 * mentirosos no cabeçalho do ZIP e entidades `&#…;` gigantes no XML. O que a
 * leitura deve responder é "ZIP inválido" (`ZipInvalido` → 400) ou ignorar a
 * entidade — nunca `RangeError` (500).
 *
 * Testes puros: sem banco, sem rede — sempre rodam.
 */

/**
 * Monta um ZIP com uma única entrada (`word/document.xml`) eixa a bagunça
 * trocar bytes por cima, do jeito que cada caso pede.
 */
function zipeDeExemplo(xml: string, bagunca?: (buffer: Buffer, inicioDoCentral: number) => void): Buffer {
  const conteudo = deflateRawSync(Buffer.from(xml))
  const nomeBytes = Buffer.from('word/document.xml')

  const local = Buffer.alloc(30 + nomeBytes.length + conteudo.length)
  local.writeUInt32LE(0x04034b50, 0)
  local.writeUInt16LE(8, 8) // deflate
  local.writeUInt32LE(conteudo.length, 18) // tamanho comprimido
  local.writeUInt16LE(nomeBytes.length, 26)
  nomeBytes.copy(local, 30)
  conteudo.copy(local, 30 + nomeBytes.length)

  const diretorio = Buffer.alloc(46 + nomeBytes.length)
  diretorio.writeUInt32LE(0x02014b50, 0)
  diretorio.writeUInt16LE(8, 10) // deflate
  diretorio.writeUInt32LE(conteudo.length, 20)
  diretorio.writeUInt16LE(nomeBytes.length, 28)
  diretorio.writeUInt32LE(0, 42) // offsetLocal: aponta para o início do buffer
  nomeBytes.copy(diretorio, 46)

  const fim = local.length + diretorio.length
  const central = Buffer.alloc(22)
  central.writeUInt32LE(0x06054b50, 0)
  central.writeUInt16LE(1, 8) // entradas neste "disco"
  central.writeUInt16LE(1, 10) // total de entradas
  central.writeUInt32LE(local.length, 16) // onde o diretório começa

  const arquivo = Buffer.concat([local, diretorio, central])
  bagunca?.(arquivo, local.length)
  return arquivo
}

test('offset mentiroso do diretório central vira ZIP inválido, não RangeError', () => {
  const arquivo = zipeDeExemplo('<w:document/>', (buffer) => {
    /* offsetLocal aponta para além do fim do buffer. */
    buffer.writeUInt32LE(buffer.length + 800, buffer.length - 22 + 16)
  })
  assert.throws(() => abrirZip(arquivo), ZipInvalido)
})

test('contagem de entradas mentirosa vira ZIP inválido, não RangeError', () => {
  const arquivo = zipeDeExemplo('<w:document/>', (buffer) => {
    /* O "fim" declara 12.000 entradas — o passeio do diretório sairia do buffer. */
    buffer.writeUInt16LE(12_000, buffer.length - 22 + 10)
  })
  assert.throws(() => abrirZip(arquivo), ZipInvalido)
})

test('bloco comprimido avariado vira ZIP inválido, não erro do zlib', () => {
  const arquivo = zipeDeExemplo('<w:document/>', (buffer, inicioDoCentral) => {
    /* Só os dados comprimidos viram ruído: os cabeçalhos continuam plausíveis.
       Ruído aleatório não é quase nunca um stream deflate válido. */
    randomFillSync(buffer.subarray(30 + 17, inicioDoCentral))
  })
  const zip = abrirZip(arquivo)
  assert.throws(() => zip.texto('word/document.xml'), ZipInvalido)
})

test('entidade numérica gigante no XML não derruba a leitura do documento', () => {
  const arquivo = zipeDeExemplo(
    '<w:document><w:p><w:t>&#99999999999;Cobertura de HPV</w:t></w:p></w:document>',
  )
  const texto = extrairTexto('moeda.docx', arquivo)
  /* A entidade inválida desaparece; o texto legível sobrevive. */
  assert.equal(texto, 'Cobertura de HPV')
})
