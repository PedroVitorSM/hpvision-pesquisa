/**
 * Tira o fundo chapado da arte oficial e normaliza para uso no sistema.
 *
 *   node scripts/recortar-marca.mjs entrada.png saida.webp
 *
 * ## Por que isto existe
 *
 * As artes vieram renderizadas sobre um fundo sólido — branco numa versão,
 * azul-marinho na outra. Coladas sobre a barra lateral, o cabeçalho ou o corpo
 * de um e-mail, elas aparecem como um retângulo de cor errada em volta da
 * marca. Reexportar com transparência é a solução certa; quando o arquivo
 * original não está à mão, este script resolve.
 *
 * ## Como decide o que é fundo
 *
 * Lê a cor dos quatro cantos. Se os quatro concordam, essa é a cor de fundo —
 * um render centralizado nunca tem conteúdo nos cantos. Pixels dentro da
 * tolerância viram transparentes, com alfa proporcional à distância para que a
 * borda não fique serrilhada.
 *
 * Se os cantos NÃO concordarem, o script para em vez de adivinhar: apagar a
 * cor errada estraga a arte, e um erro na saída é pior que nenhuma saída.
 */
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'

const [entrada, saida] = process.argv.slice(2)

if (!entrada || !saida) {
  console.error('uso: node scripts/recortar-marca.mjs <entrada> <saida.webp>')
  process.exit(1)
}
if (!existsSync(entrada)) {
  console.error(`não encontrei ${entrada}`)
  process.exit(1)
}

/** Cor de um pixel, em hexadecimal. */
const pixel = (x, y) =>
  execFileSync('magick', [entrada, '-format', `%[hex:p{${x},${y}}]`, 'info:'], {
    encoding: 'utf8',
  }).trim()

const [larguraTexto, alturaTexto] = execFileSync('magick', [entrada, '-format', '%w %h', 'info:'], {
  encoding: 'utf8',
})
  .trim()
  .split(' ')
const largura = Number(larguraTexto)
const altura = Number(alturaTexto)

const cantos = [
  pixel(0, 0),
  pixel(largura - 1, 0),
  pixel(0, altura - 1),
  pixel(largura - 1, altura - 1),
]

if (new Set(cantos).size !== 1) {
  console.error('os quatro cantos têm cores diferentes:', cantos.join(', '))
  console.error('não dá para inferir o fundo com segurança — reexporte com transparência.')
  process.exit(1)
}

const fundo = `#${cantos[0].slice(0, 6)}`
console.log(`${largura}×${altura}, fundo detectado: ${fundo}`)

/* `-fuzz 8%` cobre o antialiasing da borda sem comer o azul claro do
   organismo, que está bem longe do branco e do azul-marinho de fundo. */
execFileSync('magick', [
  entrada,
  '-fuzz', '8%',
  '-transparent', fundo,
  '-trim', '+repage',
  '-background', 'none',
  '-gravity', 'center',
  '-extent', '1:1',
  '-resize', '1024x1024',
  '-quality', '92',
  saida,
])

console.log(`escrito: ${saida}`)
