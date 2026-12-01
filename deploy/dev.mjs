/**
 * Sobe a plataforma inteira em uma linha: `npm run dev:tudo`.
 *
 * Sao tres processos e eles nao sao intercambiaveis:
 *
 *   api/       :3000  snapshot cientifico, SQLite somente leitura
 *   backend/   :3001  Postgres operacional (conteiner) - auth, perfil, alertas
 *   frontend/  :5190  Vite, que encaminha os caminhos cientificos para a :3000
 *
 * O backend fica de fora daqui de proposito: ele roda em Docker junto do
 * Postgres (`docker compose up -d`), e subi-lo por processo solto significaria
 * um banco diferente do que o resto do time usa. Este script sobe os dois que
 * sao de processo - e avisa se o terceiro nao estiver no ar, em vez de deixar
 * a tela de login falhar sem explicacao.
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/*
 * No Windows o `npm` e um `npm.cmd`, e chegar ate ele custa duas correcoes,
 * nao uma:
 *
 *   1. `spawn` nao resolve a extensao `.cmd` sozinho como o shell resolve, e
 *      um `spawn('npm')` cru falha com ENOENT;
 *   2. desde a correcao da CVE-2024-27980, o Node recusa executar `.cmd` e
 *      `.bat` sem shell — so o nome corrigido dá EINVAL.
 *
 * Por isso o shell entra junto. Os argumentos abaixo sao literais deste
 * arquivo, sem nada vindo de fora, entao nao ha o que injetar neles.
 */
const NPM = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const COM_SHELL = process.platform === 'win32'

/* A API cientifica so entra se estiver presente. Ela nao acompanha todo
   checkout (a arvore que roda na VPS nao a tem), e antes disto a ausencia
   derrubava o script inteiro com ENOENT antes de o frontend chegar a subir —
   o frontend nao depende dela para abrir, porque as telas de dados caem na
   demonstracao do MSW. */
const temApi = existsSync(resolve(raiz, 'api', 'package.json'))

const processos = [
  ...(temApi ? [{ prefixo: '[api  ]', args: ['--prefix', 'api', 'run', 'dev'] }] : []),
  { prefixo: '[web  ]', args: ['--prefix', 'frontend', 'run', 'dev'] },
]

if (!temApi) {
  console.log(
    '[aviso] api/ nao esta neste checkout - as telas de dados vao usar a' +
      ' demonstracao (MSW), com o selo amarelo. O resto sobe normalmente.',
  )
}

const filhos = processos.map(({ prefixo, args }) => {
  const filho = spawn(NPM, args, { cwd: raiz, stdio: ['ignore', 'pipe', 'pipe'], shell: COM_SHELL })
  for (const fluxo of [filho.stdout, filho.stderr]) {
    fluxo.setEncoding('utf8')
    let resto = ''
    fluxo.on('data', (pedaco) => {
      const linhas = (resto + pedaco).split('\n')
      resto = linhas.pop() ?? ''
      for (const linha of linhas) if (linha.trim()) console.log(`${prefixo} ${linha}`)
    })
  }
  return filho
})

/* O backend nao e subido aqui, mas a ausencia dele precisa ser dita: sem ele
   o login nao passa, e o sintoma na tela e generico demais para diagnosticar. */
setTimeout(async () => {
  try {
    await fetch('http://127.0.0.1:3001/api/auth/papeis', { signal: AbortSignal.timeout(2000) })
  } catch {
    console.log(
      '[aviso] backend operacional (:3001) fora do ar - login, perfil, alertas e' +
        ' Assistente nao vao responder. Suba com: docker compose up -d',
    )
  }
}, 3000)

const encerrar = () => {
  for (const filho of filhos) filho.kill('SIGTERM')
  process.exit(0)
}
process.on('SIGINT', encerrar)
process.on('SIGTERM', encerrar)
