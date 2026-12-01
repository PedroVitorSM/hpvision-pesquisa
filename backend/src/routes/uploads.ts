import path from 'node:path'

import { Router } from 'express'

import { lerArquivo } from '../arquivos.js'

/**
 * Arquivos enviados (logo do perfil), servidos em `/uploads`.
 *
 * Os bytes ficam na tabela `arquivos` (decisão 016). O nome é a ÚNICA chave
 * até eles, então quem manda o nome precisa ser conferido de verdade, e o tipo
 * é declarado por nós.
 *
 * As conferências, na ordem em que acontecem:
 *
 *   1. O nome tem que ter o formato que `arquivos.ts` gera: UUID + extensão
 *      da lista branca. Qualquer outra coisa morre aqui, antes do banco.
 *   2. O content-type sai do mapa abaixo (escrito à mão) pela extensão, e não
 *      do que estiver gravado: HTML ou SVG executados na ORIGEM da plataforma
 *      é exatamente o que não pode acontecer. `nosniff` fecha o resto.
 *
 * O cache é longo porque o nome do arquivo é sorteado: trocar a logo gera
 * outro nome, e o antigo deixa de ser referenciado.
 */
export const uploadsRoutes = Router()

const TIPOS_SERVIDOS: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
}

/** O formato que `gravarDataUri` grava: UUID minúsculo + extensão da lista. */
const NOME_GRAVADO =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:png|jpe?g|webp|svg)$/i

uploadsRoutes.get('/uploads/:arquivo', async (request, response) => {
  const naoEncontrado = () =>
    response.status(404).json({ message: 'Arquivo não encontrado.', code: 'nao-encontrado' })

  const nome = request.params.arquivo ?? ''
  if (!NOME_GRAVADO.test(nome)) {
    naoEncontrado()
    return
  }

  const arquivo = await lerArquivo(nome)
  if (!arquivo) {
    naoEncontrado()
    return
  }

  const extensao = path.extname(nome).toLowerCase()
  response.setHeader('Content-Type', TIPOS_SERVIDOS[extensao] ?? 'application/octet-stream')
  response.setHeader('X-Content-Type-Options', 'nosniff')
  response.setHeader('Cache-Control', 'public, max-age=2592000')
  if (extensao === '.svg') {
    /*
     * SVG é XML, e XML aceita `<script>` — servido daqui, um script dentro
     * dele rodaria na ORIGEM da plataforma se a pessoa abrisse a URL
     * direto. Esta CSP vale só nesta resposta: mata script, frame e origem,
     * e quem exibe a logo em `<img src>` continua vendo a imagem inteira.
     */
    response.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox")
  }
  response.end(arquivo.bytes)
})
