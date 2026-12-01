#!/usr/bin/env node
/**
 * Build da Vercel (decisão 016). Roda na pasta `backend/`, que é a raiz do projeto lá.
 *
 * 1. Compila o app (`frontend/`) e a landing (`frontend/landing/`), e gera as
 *    páginas legais, como o Docker fazia à mão.
 * 2. Copia os arquivos estáticos para `backend/public/`. A CDN da Vercel não pega
 *    essa pasta (ela nasce no build, e a CDN só vê o `public/` do repositório):
 *    o `vercel.json` a leva junto da função e o Express a serve (decisão 019).
 * 3. Reescreve `src/embutido.ts` com as migrações `.sql` e as páginas HTML. A
 *    função da Vercel não leva esses arquivos no disco.
 *
 * Uso: node scripts/embutir-para-vercel.mjs   (ou com --sem-compilar, para só copiar e embutir)
 */
import { execSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const BACKEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const FRONTEND = path.resolve(BACKEND, '..', 'frontend')
const LANDING = path.join(FRONTEND, 'landing')
const DIST_APP = path.join(FRONTEND, 'dist')
const DIST_LANDING = path.join(LANDING, 'dist-vercel')
const PUBLICO = path.join(BACKEND, 'public')

const rodar = (comando, cwd) => {
  console.log(`\n[build] ${path.relative(path.resolve(BACKEND, '..'), cwd) || '.'}$ ${comando}`)
  execSync(comando, { cwd, stdio: 'inherit' })
}

if (!process.argv.includes('--sem-compilar')) {
  /* `npm ci` com as dependências de build: o lock do app exige o binário linux-x64-gnu do rolldown,
     que é exatamente o sistema da Vercel. */
  rodar('npm ci --include=dev --no-audit --no-fund', FRONTEND)
  rodar('npm run build', FRONTEND)
  rodar('npm ci --include=dev --no-audit --no-fund', LANDING)
  rodar(`npx vite build --outDir ${path.basename(DIST_LANDING)} --emptyOutDir`, LANDING)
  rodar(`node landing/scripts/gerar-legais.mjs landing/${path.basename(DIST_LANDING)}`, FRONTEND)
}

for (const pasta of [DIST_APP, DIST_LANDING]) {
  if (!existsSync(path.join(pasta, 'index.html'))) throw new Error(`[build] faltou ${pasta}/index.html`)
}

/* ---------- estáticos para a CDN: tudo menos o HTML, que o Express entrega (com a regra da sessão em `/`) */
rmSync(PUBLICO, { recursive: true, force: true })
mkdirSync(PUBLICO, { recursive: true })
const semHtml = (origem) => !origem.endsWith('.html')
/* Landing primeiro e o app por cima: nos nomes repetidos (favicon), vale o do app, como no Docker. */
for (const item of readdirSync(DIST_LANDING)) {
  cpSync(path.join(DIST_LANDING, item), path.join(PUBLICO, item), { recursive: true, filter: semHtml })
}
for (const item of readdirSync(DIST_APP)) {
  cpSync(path.join(DIST_APP, item), path.join(PUBLICO, item), { recursive: true, filter: semHtml })
}

/* ---------- o que a função lê do "disco", embutido no código */
const migracoes = readdirSync(path.join(BACKEND, 'migrations'))
  .filter((nome) => nome.endsWith('.sql'))
  .sort()
  .map((nome) => [nome, readFileSync(path.join(BACKEND, 'migrations', nome), 'utf8')])

const paginas = { 'app/index': readFileSync(path.join(DIST_APP, 'index.html'), 'utf8') }
for (const nome of ['index', 'termos', 'privacidade', 'excluir-conta']) {
  const arquivo = path.join(DIST_LANDING, `${nome}.html`)
  if (existsSync(arquivo)) paginas[`landing/${nome}`] = readFileSync(arquivo, 'utf8')
}

writeFileSync(
  path.join(BACKEND, 'src', 'embutido.ts'),
  `/* GERADO por scripts/embutir-para-vercel.mjs no build da Vercel — não editar. Ver a versão do repositório. */\n` +
    `export const MIGRACOES_EMBUTIDAS: ReadonlyArray<readonly [nome: string, sql: string]> = ${JSON.stringify(migracoes)}\n` +
    `export const PAGINAS_EMBUTIDAS: Readonly<Record<string, string>> = ${JSON.stringify(paginas)}\n`,
)
console.log(
  `\n[build] pronto: ${migracoes.length} migrações e ${Object.keys(paginas).length} páginas embutidas; estáticos em public/`,
)
