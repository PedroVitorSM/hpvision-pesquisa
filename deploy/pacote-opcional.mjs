/**
 * Roda `npm --prefix <pasta> run <script>` — mas so se a pasta existir.
 *
 * Existe por causa da `api/`: ela e um dos tres servicos do projeto, mas nao
 * acompanha todo checkout (a arvore que roda na VPS nao a tem). Sem isto,
 * `npm run typecheck` e `npm run test` na raiz morriam com ENOENT no
 * `api/package.json` antes de checar o frontend — o checkout parecia quebrado
 * quando o que faltava era um servico opcional.
 *
 * Uso: node deploy/pacote-opcional.mjs <pasta> <script>
 *
 * Codigo de saida: o do npm, para `&&` e CI continuarem valendo. Pacote
 * ausente sai 0 — ausencia nao e falha.
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const [pasta, script] = process.argv.slice(2)
if (!pasta || !script) {
  console.error('uso: node deploy/pacote-opcional.mjs <pasta> <script>')
  process.exit(2)
}

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..')

if (!existsSync(resolve(raiz, pasta, 'package.json'))) {
  console.log(`[pulado] ${pasta}/ nao esta neste checkout - "${script}" nao roda.`)
  process.exit(0)
}

/* `shell` no Windows pelos dois motivos de sempre: `npm` la e `npm.cmd`, e o
   Node recusa executar `.cmd` sem shell desde a correcao da CVE-2024-27980.
   `pasta` e `script` vem do package.json deste repositorio, nao de fora. */
const r = spawnSync('npm', ['--prefix', pasta, 'run', script], {
  cwd: raiz,
  stdio: 'inherit',
  shell: process.platform === 'win32',
})
process.exit(r.status ?? 1)
