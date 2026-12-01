/**
 * Gera a marca do HPVISION (2026-10-21): o capsídeo do HPV como esfera em
 * meio-tom, no espírito do "A" pontilhado do aura.build.
 *
 * Os pontos crescem onde a luz bate, então a esfera lê em volume. Um setor de
 * pontos falta (a lacuna vacinal) e um ponto azul fica dentro dela: onde atuar.
 *
 *   node scripts/marca.mjs
 *
 * Grava:
 * - `public/favicon*.svg`: com fundo, grade mais grossa para ler em 16 px.
 *   Copiar também para `frontend/dist` e `frontend/public` (o app).
 * - `src/assets/marca-{claro,escuro}.svg`: sem fundo, para os menus. Os
 *   `logo-*.webp` do app (1024 px) saem destes dois.
 * - a marca da tela de abertura, embutida no `index.html` entre os marcadores
 *   `marca:inicio` e `marca:fim`, com a ordem de entrada de cada ponto.
 */
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const TINTA = '#1d2a3d'
const CREME = '#eef1f5'
const AZUL = '#2a78d6'
const LUZ = normalizar([-0.55, -0.62, 0.56])

function normalizar([x, y, z]) {
  const n = Math.hypot(x, y, z)
  return [x / n, y / n, z / n]
}

/** Pontos da esfera numa grade `n` × `n`, sem os da lacuna. */
export function pontos({ n, raio = 200, centro = 256, folga = 0.48 }) {
  const passo = (2 * raio) / n
  const lista = []
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x = centro - raio + passo * (i + 0.5)
      const y = centro - raio + passo * (j + 0.5)
      const dx = (x - centro) / raio
      const dy = (y - centro) / raio
      const d = Math.hypot(dx, dy)
      if (d > 1) continue
      const angulo = (Math.atan2(dy, dx) * 180) / Math.PI
      // A lacuna: um setor no quadrante de baixo, à direita, longe do centro.
      if (d > 0.42 && angulo > 12 && angulo < 68) continue
      const nz = Math.sqrt(Math.max(0, 1 - d * d))
      const luz = Math.max(0, dx * LUZ[0] + dy * LUZ[1] + nz * LUZ[2])
      lista.push({ x, y, r: passo * folga * (0.42 + 0.58 * luz ** 0.85) })
    }
  }
  return { lista, alvo: { x: centro + raio * 0.62, y: centro + raio * 0.5, r: passo * folga * 0.95 } }
}

const circulo = ({ x, y, r }, cor) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${cor}"/>`

function desenho(n, cor) {
  const { lista, alvo } = pontos({ n })
  return lista.map((p) => circulo(p, cor)).join('') + circulo(alvo, AZUL)
}

const marca = (cor) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="HPVISION"><title>HPVISION</title>${desenho(13, cor)}</svg>\n`

const azulejo = (fundo, cor, classe = '') =>
  `<g${classe ? ` class="${classe}"` : ''}><rect width="512" height="512" rx="116" fill="${fundo}"/><g transform="translate(51.2 51.2) scale(.8)">${desenho(7, cor)}</g></g>`

const favicon = (conteudo) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="64" height="64" role="img" aria-label="HPVISION"><title>HPVISION</title>${conteudo}</svg>\n`

const temas = `<style>.tema-escuro{display:none}@media (prefers-color-scheme: dark){.tema-claro{display:none}.tema-escuro{display:inline}}</style>`

// Conferência: a esfera tem corpo, a lacuna existe e nenhum ponto sai do quadro.
for (const n of [7, 13]) {
  const { lista } = pontos({ n })
  assert.ok(lista.length > n * 2, `grade ${n}: poucos pontos`)
  assert.ok(lista.every((p) => p.x - p.r >= 0 && p.x + p.r <= 512 && p.y - p.r >= 0 && p.y + p.r <= 512), `grade ${n}: ponto fora do quadro`)
}
const semLacuna = pontos({ n: 13 }).lista.filter((p) => {
  const a = (Math.atan2(p.y - 256, p.x - 256) * 180) / Math.PI
  return Math.hypot(p.x - 256, p.y - 256) > 0.42 * 200 && a > 12 && a < 68
})
assert.equal(semLacuna.length, 0, 'a lacuna sumiu')

// Na abertura os pontos entram a partir do lado iluminado (`--i` é a ordem).
function marcaDeAbertura() {
  const { lista, alvo } = pontos({ n: 13 })
  const ordem = [...lista].sort((a, b) => a.x + a.y - (b.x + b.y))
  const corpo = ordem.map((p, i) => circulo(p, TINTA).replace('/>', ` style="--i:${i}"/>`)).join('')
  return `<svg viewBox="0 0 512 512" aria-hidden="true">${corpo}${circulo(alvo, AZUL).replace('/>', ' class="alvo"/>')}</svg>`
}

const raiz = fileURLToPath(new URL('../', import.meta.url))
const indice = readFileSync(raiz + 'index.html', 'utf8')
const marcadores = /<!-- marca:inicio -->[\s\S]*<!-- marca:fim -->/
assert.match(indice, marcadores, 'index.html sem os marcadores da marca')
writeFileSync(raiz + 'index.html', indice.replace(marcadores, `<!-- marca:inicio -->${marcaDeAbertura()}<!-- marca:fim -->`))

const arquivos = {
  'src/assets/marca-claro.svg': marca(TINTA),
  'src/assets/marca-escuro.svg': marca(CREME),
  'public/favicon-light.svg': favicon(azulejo(CREME, TINTA)),
  'public/favicon-dark.svg': favicon(azulejo(TINTA, CREME)),
  'public/favicon.svg': favicon(temas + azulejo(CREME, TINTA, 'tema-claro') + azulejo(TINTA, CREME, 'tema-escuro')),
}
for (const [nome, svg] of Object.entries(arquivos)) writeFileSync(raiz + nome, svg)
console.log('gravados:', Object.keys(arquivos).join(', '))
