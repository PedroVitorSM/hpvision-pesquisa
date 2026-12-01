/**
 * Gera os arquivos estáticos da marca a partir da mesma geometria usada pelo
 * componente `LogoMark.tsx` (`src/assets/logos/geometry.json`).
 *
 *   node scripts/build-logos.mjs      (ou `npm run logos`)
 *
 * Saída:
 *   public/favicon-light.svg          favicon do tema claro
 *   public/favicon-dark.svg           favicon do tema escuro
 *   public/favicon.svg                fallback (segue o `prefers-color-scheme`)
 *   src/assets/logos/logo-symbol.svg  símbolo neutro
 *   src/assets/logos/logo-light.svg   símbolo + wordmark, tema claro
 *   src/assets/logos/logo-dark.svg    símbolo + wordmark, tema escuro
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const geometry = JSON.parse(readFileSync(resolve(root, 'src/assets/logos/geometry.json'), 'utf8'))

const PALETTES = {
  light: {
    ring: '#5B9BD9',
    dots: '#5B9BD9',
    cell: '#BFDCF5',
    cellEdge: '#8FC2EC',
    glass: '#EAF4FD',
    stroke: '#4A8CCC',
    liquid: '#7FBCEA',
    word: '#131D2B',
    /* Selo do favicon do tema CLARO: fundo claro, desenho navy — igual à
       marca na sidebar clara. */
    badge: '#E8EFF8',
    badgeCell: '#9FBCDD',
    badgeInk: '#1D2A3D',
  },
  dark: {
    ring: '#9BADC6',
    dots: '#9BADC6',
    cell: '#41546F',
    cellEdge: '#69809E',
    glass: '#8FA2BC',
    stroke: '#B7C6DA',
    liquid: '#6E819C',
    word: '#F4F9FE',
    /* Selo do favicon do tema ESCURO: navy cheio com desenho claro vazado. */
    badge: '#1D2A3D',
    badgeCell: '#35507A',
    badgeInk: '#DBE9F8',
  },
}

/**
 * Corpo da marca.
 *
 * `boost` engrossa traços e reduz detalhe: num favicon de 16 px o desenho
 * completo vira borrão, então a versão de ícone perde a graduação e a trilha
 * de pontos mais fina.
 */
function markBody(c, id, { boost = 1 } = {}) {
  const w = (value) => (value * boost).toFixed(2)

  const dots = geometry.dots
    .map(
      ([cx, cy, r], i) =>
        `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c.dots}" opacity="${(0.9 - i * 0.06).toFixed(2)}"/>`,
    )
    .join('')

  const blobs = geometry.cellBlobs
    .map(
      ([cx, cy, r]) =>
        `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#cell-${id})" stroke="${c.cellEdge}" stroke-width="${w(1.6)}" opacity="0.85"/>`,
    )
    .join('')

  const graduations = geometry.graduations
    .map(
      (y, i) =>
        `<line x1="240" y1="${y}" x2="${i % 2 === 0 ? 262 : 254}" y2="${y}" stroke="${c.stroke}" stroke-width="4" stroke-linecap="round" opacity="0.8"/>`,
    )
    .join('')

  return `
  <defs>
    <radialGradient id="cell-${id}" cx="42%" cy="36%" r="72%">
      <stop offset="0%" stop-color="${c.cell}" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="${c.cell}" stop-opacity="0.45"/>
    </radialGradient>
    <linearGradient id="glass-${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c.glass}" stop-opacity="0.55"/>
      <stop offset="45%" stop-color="${c.glass}" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="${c.glass}" stop-opacity="0.42"/>
    </linearGradient>
  </defs>
  <path d="M 145 372 A 150 150 0 1 1 176 402" fill="none" stroke="${c.ring}" stroke-width="${w(11)}" stroke-linecap="round" transform="rotate(-14 256 256)" opacity="0.9"/>
  <path d="M 196 400 A 118 118 0 0 0 372 330" fill="none" stroke="${c.ring}" stroke-width="${w(11)}" stroke-linecap="round" opacity="0.75"/>
  ${dots}
  <g opacity="0.9">${blobs}</g>
  <g transform="rotate(45 256 256)">
    <rect x="248" y="86" width="16" height="66" rx="4" fill="${c.glass}" stroke="${c.stroke}" stroke-width="${w(5)}"/>
    <rect x="208" y="66" width="96" height="24" rx="12" fill="${c.glass}" stroke="${c.stroke}" stroke-width="${w(6)}"/>
    <rect x="226" y="150" width="60" height="196" rx="10" fill="url(#glass-${id})" stroke="${c.stroke}" stroke-width="${w(6)}"/>
    <rect x="204" y="142" width="104" height="24" rx="12" fill="${c.glass}" stroke="${c.stroke}" stroke-width="${w(6)}"/>
    <path d="M 232 246 L 280 236 L 280 340 A 6 6 0 0 1 274 346 L 238 346 A 6 6 0 0 1 232 340 Z" fill="${c.liquid}" opacity="0.65"/>
    ${graduations}
    <path d="M 240 346 L 272 346 L 266 372 L 246 372 Z" fill="${c.glass}" stroke="${c.stroke}" stroke-width="${w(5)}"/>
    <rect x="243" y="370" width="26" height="20" rx="4" fill="${c.glass}" stroke="${c.stroke}" stroke-width="${w(5)}"/>
    <line x1="256" y1="390" x2="256" y2="452" stroke="${c.stroke}" stroke-width="${w(4.5)}" stroke-linecap="round"/>
  </g>`
}

/**
 * Marca reduzida, para o favicon.
 *
 * Um favicon transparente some: contra a barra de abas clara ele fica invisível
 * no tema claro, e contra a escura no tema escuro. Por isso a versão de ícone é
 * um SELO PREENCHIDO — fundo sólido da marca e desenho vazado — que se lê em
 * qualquer navegador, em qualquer tema, a 16 px.
 *
 * Some também todo detalhe que não sobrevive nesse tamanho: ficam o anel de
 * cobertura aberto, a massa celular e a seringa em silhueta.
 */
function iconBody(c, id) {
  return `
  <rect x="0" y="0" width="512" height="512" rx="116" fill="${c.badge}"/>
  <circle cx="256" cy="266" r="112" fill="${c.badgeCell}"/>
  <path d="M 145 372 A 150 150 0 1 1 176 402" fill="none" stroke="${c.badgeInk}" stroke-width="28" stroke-linecap="round" transform="rotate(-14 256 256)"/>
  <g transform="rotate(45 256 256)">
    <rect x="204" y="58" width="104" height="36" rx="18" fill="${c.badgeInk}"/>
    <rect x="240" y="90" width="32" height="60" rx="10" fill="${c.badgeInk}"/>
    <rect x="198" y="138" width="116" height="36" rx="18" fill="${c.badgeInk}"/>
    <rect x="220" y="150" width="72" height="202" rx="18" fill="none" stroke="${c.badgeInk}" stroke-width="22"/>
    <path d="M 234 352 L 278 352 L 270 394 L 242 394 Z" fill="${c.badgeInk}"/>
    <line x1="256" y1="394" x2="256" y2="462" stroke="${c.badgeInk}" stroke-width="16" stroke-linecap="round"/>
  </g>`
}

const svg = (body, { width = 512, height = 512, viewBox = '0 0 512 512' } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${height}" role="img" aria-label="HPVISION"><title>HPVISION</title>${body}\n</svg>\n`

const wordmark = (c) =>
  `<text x="560" y="316" font-family="Manrope, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="150" font-weight="700" letter-spacing="2" fill="${c.word}">HPVISION</text>`

const files = {
  'public/favicon-light.svg': svg(iconBody(PALETTES.light, 'fl'), { width: 64, height: 64 }),
  'public/favicon-dark.svg': svg(iconBody(PALETTES.dark, 'fd'), { width: 64, height: 64 }),
  'src/assets/logos/logo-symbol.svg': svg(markBody(PALETTES.light, 'sym')),
  'src/assets/logos/logo-light.svg': svg(
    markBody(PALETTES.light, 'wl') + wordmark(PALETTES.light),
    { width: 1720, height: 512, viewBox: '0 0 1720 512' },
  ),
  'src/assets/logos/logo-dark.svg': svg(markBody(PALETTES.dark, 'wd') + wordmark(PALETTES.dark), {
    width: 1720,
    height: 512,
    viewBox: '0 0 1720 512',
  }),
}

/**
 * O favicon padrão precisa funcionar antes do JavaScript rodar, então ele
 * troca sozinho pelo `prefers-color-scheme`. Depois que a aplicação carrega,
 * `useFavicon` passa a apontar para a variante correspondente à preferência
 * escolhida pelo usuário, que pode diferir da do sistema.
 */
files['public/favicon.svg'] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="64" height="64" role="img" aria-label="HPVISION"><title>HPVISION</title>
<style>
  .tema-escuro { display: none }
  @media (prefers-color-scheme: dark) {
    .tema-claro { display: none }
    .tema-escuro { display: inline }
  }
</style>
<g class="tema-claro">${iconBody(PALETTES.light, 'dl')}</g>
<g class="tema-escuro">${iconBody(PALETTES.dark, 'dd')}</g>
</svg>
`

for (const [path, content] of Object.entries(files)) {
  writeFileSync(resolve(root, path), content)
  console.log('gerado:', path)
}
