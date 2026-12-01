/**
 * Configuração por variáveis de ambiente.
 *
 * Os padrões servem ao desenvolvimento local (sem Docker); o compose passa os
 * valores reais em produção. Nenhum segredo em código — só valores de
 * conveniência de desenvolvimento.
 */

export const PORT = Number(process.env.PORT ?? 3001)

/**
 * A conexão DIRETA vem primeiro. O Neon criado pelo painel da Vercel põe em
 * DATABASE_URL o endereço com pooling (PgBouncer em modo transação) e em
 * DATABASE_URL_UNPOOLED o direto. As migrações seguram `pg_advisory_lock` numa
 * conexão só; pelo pooler, o lock e o unlock podem cair em conexões diferentes
 * do servidor, e o lock fica preso (decisão 016). No Docker e no PC só existe
 * DATABASE_URL, e nada muda.
 */
export function escolherUrlDoBanco(env: NodeJS.ProcessEnv): string {
  return (
    env.DATABASE_URL_UNPOOLED ||
    env.POSTGRES_URL_NON_POOLING ||
    env.DATABASE_URL ||
    'postgres://hpvision:hpvision@localhost:5432/hpvision'
  )
}

export const DATABASE_URL = escolherUrlDoBanco(process.env)

/**
 * Segredo do JWT — `||` cobre variável vazia (compose pode passar "").
 *
 * O valor padrão existe SÓ para desenvolvimento: é o que faz o `npm run dev`
 * subir sem configurar nada. Em produção o padrão é proibido de propósito —
 * um segredo conhecido em código assina tokens válidos para qualquer um, e
 * este valor está escrito em todo repositório clonado. Sem `JWT_SECRET`, o
 * boot FALHA aqui, na importação que assina e verifica token, com a mensagem
 * dizendo o que falta: erro explícito no log vale mais do que um sistema
 * rodando com segredo de conveniência.
 *
 * O ambiente local em Docker NÃO quebra: o `docker-compose.yml` passa
 * `JWT_SECRET=hpvision-dev-secret` explicitamente, então o valor existe e esta
 * função só lê — o teto é contra esquecimento, não contra dev.
 */
function segredoJwt(): string {
  const valor = process.env.JWT_SECRET?.trim() || ''
  if (valor) return valor
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'JWT_SECRET não configurado: em produção não há valor padrão. ' +
        'Defina a variável de ambiente (JWT_SECRET=$(openssl rand -hex 32)).',
    )
  }
  return 'hpvision-dev-secret-troque-em-producao'
}

export const JWT_SECRET = segredoJwt()

/**
 * Quantos saltos de proxy à frente o backend confia (`trust proxy` do Express).
 *
 * ## Por que é variável, e por que o padrão é NÃO confiar
 *
 * Atrás de um proxy reverso (Caddy, nginx — DEPLOY.md seção 6) todo pedido
 * chega com o IP DO PROXY no socket: sem `trust proxy`, o freio de tentativas
 * de `limite.ts` enxerga um IP só para todo mundo — um atacante esgota o limite
 * e derruba o acesso de todos junto. É o bug que este número resolve.
 *
 * Do lado oposto, confiar de mais (`true`) faz o `X-Forwarded-For` do CLIENTE
 * valer como IP: quem manda o cabeçalho troca de identidade a cada requisição
 * e o freio não freia nada. Por isso aceita número de saltos — `1` = um proxy
 * na frente, e o endereço que o cliente mandou é descartado por estar à direita
 * do que o proxy acrescentou.
 *
 * Vazio (padrão) = confiar em nada, que é o certo quando o backend é exposto
 * direto na porta 80, como é o deploy documentado. `docker-compose.prod.yml`
 * passa o valor; qualquer formato que o Express aceita funciona aqui: `1`,
 * `true`, `false`, IP, CIDR ou `loopback`/`uniquelocal`.
 */
function trustProxyDeEnv(): boolean | number | string {
  const bruto = (process.env.TRUST_PROXY ?? '').trim()
  if (!bruto || bruto === 'false' || bruto === '0') return false
  if (bruto === 'true') return true
  if (/^\d+$/.test(bruto)) return Number(bruto)
  return bruto
}

export const TRUST_PROXY = trustProxyDeEnv()

/** Produção é uma só verdade — usada pelo CORS e pelo servidor do `dist`. */
export const EM_PRODUCAO = process.env.NODE_ENV === 'production'
/*
 * Sessão longa de propósito.
 *
 * 12h significava reencontrar a tela de login quase todo dia de trabalho, e o
 * acesso desta plataforma é reivindicado UMA vez: expirar cedo não protege
 * nada, só obriga a pessoa a redigitar uma senha que ela viu uma vez só.
 */
export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '30d'

/**
 * O motor da Nira: NVIDIA (NIM, a API de modelos hospedados em build.nvidia.com).
 *
 * É compatível com "chat completions" (streaming e ferramentas). Só entra com chave: a chave é segredo,
 * vem do `.env` (`NVIDIA_API_KEY`) e nunca do código. Sem ela, a Nira responde que não tem motor; não há
 * resumo automático. O modelo e a URL podem ser trocados por `NVIDIA_MODEL` e `NVIDIA_BASE_URL`.
 */
export interface ProvedorDaNira {
  id: 'nvidia'
  nome: string
  base: string
  chave: string
  modelo: string
  timeoutMs: number
}

const env = (nome: string, padrao = '') => (process.env[nome] ?? padrao).trim()
const segundos = (nome: string, padrao: number) => Math.max(5, Number(env(nome, String(padrao))) || padrao) * 1000

const CANDIDATOS: ProvedorDaNira[] = [
  {
    id: 'nvidia',
    nome: 'NVIDIA',
    base: env('NVIDIA_BASE_URL', 'https://integrate.api.nvidia.com/v1').replace(/\/+$/, ''),
    chave: env('NVIDIA_API_KEY'),
    modelo: env('NVIDIA_MODEL', 'mistralai/mistral-large-4-1t-a52b'),
    timeoutMs: segundos('NVIDIA_TIMEOUT_SECONDS', 60),
  },
]

/** Só as camadas completas (base, chave e modelo). */
export const PROVEDORES_DA_NIRA: ProvedorDaNira[] = CANDIDATOS.filter((p) => p.base && p.chave && p.modelo)

/**
 * Onde vive a API científica (o snapshot epidemiológico em SQLite).
 *
 * Vazio DESLIGA o encaminhamento, e é esse o padrão: a `api/` é opcional, e um
 * backend que tentasse encaminhar para um endereço morto trocaria um 404 claro
 * por um tempo de espera até o timeout.
 *
 * Em desenvolvimento ninguém precisa disto — quem encaminha lá é o proxy do
 * Vite. Isto existe para a produção, onde não há Vite e o backend é quem
 * atende `/api` na mesma origem.
 */
export const API_DADOS_URL = process.env.API_DADOS_URL ?? ''

/**
 * Envio de e-mail (Resend).
 *
 * Sem chave, o backend NÃO finge que enviou: os códigos vão para o log com um
 * aviso, e é assim que o fluxo se testa em desenvolvimento. Em produção a chave
 * é obrigatória — ver `emailConfigurado()`.
 */
export const RESEND_API_KEY = (process.env.RESEND_API_KEY ?? '').trim()

/* Os arquivos enviados (logo) moram no Postgres desde a decisão 016 — ver `arquivos.ts`. */

/**
 * Endereço público da aplicação.
 *
 * O e-mail precisa dele porque cliente de e-mail não resolve caminho relativo:
 * a logo tem que sair daqui como URL absoluta, ou não carrega em lugar nenhum.
 */
export const APP_URL = (process.env.APP_URL ?? 'https://hpvision.vercel.app').replace(/\/$/, '')

/**
 * Remetente dos e-mails.
 *
 * O padrão é o remetente de teste da Resend, que só entrega para o dono da
 * conta. Em produção, defina EMAIL_REMETENTE no `.env` com um domínio próprio
 * VERIFICADO na Resend (DKIM + SPF): um e-mail do HPVISION saindo do domínio
 * de outro produto faz o destinatário desconfiar do remetente.
 */
export const EMAIL_REMETENTE =
  process.env.EMAIL_REMETENTE ?? 'HPVISION <onboarding@resend.dev>'

/** Papel dado a quem solicita acesso pela tela pública, até a administração revisar. */
export const PAPEL_PADRAO_SOLICITACAO = process.env.PAPEL_PADRAO_SOLICITACAO ?? 'visualizador'

/**
 * Transcrição de áudio — provedor dedicado, separado do motor de conversa.
 *
 * Os modelos de texto da Nira não recebem áudio, então o ditado passa por um
 * serviço de transcrição à parte: qualquer serviço com a rota `/audio/transcriptions` da OpenAI — a própria
 * OpenAI, Groq (Whisper), e a maioria dos compatíveis. É um POST multipart, sem
 * SDK.
 *
 * Sem chave configurada, a rota responde 501 dizendo exatamente isso. O botão
 * de microfone some da interface, em vez de gravar para depois falhar.
 */
export const TRANSCRICAO_URL =
  process.env.TRANSCRICAO_URL ?? 'https://api.openai.com/v1/audio/transcriptions'
export const TRANSCRICAO_CHAVE = (process.env.TRANSCRICAO_CHAVE ?? '').trim()
export const TRANSCRICAO_MODELO = process.env.TRANSCRICAO_MODELO ?? 'whisper-1'

export function transcricaoConfigurada(): boolean {
  return TRANSCRICAO_CHAVE.length > 0
}

/** Origens permitidas no CORS — `*` em desenvolvimento, lista no compose. */
export const CORS_ORIGINS = (process.env.CORS_ORIGINS ?? APP_URL).split(',').map((s) => s.trim())