import { semearDadosDaNira } from './niraDados.js'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import pg from 'pg'

import { DATABASE_URL } from './config.js'
import { MIGRACOES_EMBUTIDAS } from './embutido.js'

/** A cascata da Nira não tem um modelo fixo: o valor só marca o motor padrão no painel. */
const MODELO_PADRAO = 'nira/cascata'

export const pool = new pg.Pool({ connectionString: DATABASE_URL })

/**
 * Os papéis do sistema — um responsável para cada.
 *
 * Não existe conta semeada para eles. Antes havia quatro credenciais de
 * demonstração prontas (`admin@hpvision.local` e companhia) esperando quem as
 * pegasse, e isso deixava a plataforma cheia de contas que ninguém criou, com
 * senhas que o próprio servidor guardava em texto. Um papel agora só ganha dono
 * quando uma pessoa de verdade se cadastra nele com o próprio e-mail.
 */
export const PAPEIS_DO_SISTEMA = [
  'administrador',
  'pesquisador',
  'analista',
  'visualizador',
] as const

/**
 * Cada cargo tem UM titular (regra de 05/11/2026): um único administrador, um único
 * pesquisador, um único analista e um único visualizador titular. Quem pede um
 * cargo que já tem titular entra como visualizador aguardando aprovação; a
 * administração libera o acesso ou TROCA o tipo de login de quem já está na
 * plataforma (ver `PATCH /admin/usuarios/:id`). O banco garante a unicidade
 * (índice `usuarios_titular_unico_por_papel`, migração 020).
 */
export const LIMITE_POR_PAPEL: Record<(typeof PAPEIS_DO_SISTEMA)[number], number> = {
  administrador: 1,
  pesquisador: 1,
  analista: 1,
  visualizador: 1,
}

/** Cargos que nunca existem em duplicidade: só mudam de dono pela administração. */
export const PAPEIS_DE_LOGIN_UNICO = ['administrador', 'pesquisador', 'analista'] as const

/**
 * Configurações gerais da plataforma, sem conteúdo do assunto real.
 *
 * Valores de demonstração; a VPS de teste já nasce com elas no banco e a API
 * permite alterar pela tela de administração quando o frontend consumir.
 */
const CONFIGURACOES_DEMO = [
  {
    chave: 'nome_plataforma',
    valor: 'HPVISION',
    descricao: 'Nome exibido no cabeçalho e no título da aplicação.',
  },
  {
    chave: 'modo_demonstracao',
    valor: true,
    descricao: 'Quando ligado, o app avisa que os dados são de demonstração.',
  },
  {
    chave: 'manutencao',
    valor: false,
    descricao: 'Quando ligado, o app exibe aviso de manutenção programada.',
  },
  {
    chave: 'limite_perguntas_dia',
    valor: 100,
    descricao: 'Limite diário de perguntas por usuário no Assistente.',
  },
  {
    chave: 'modelo_padrao',
    valor: MODELO_PADRAO,
    descricao: 'Modelo sugerido no seletor quando o usuário não escolhe um.',
  },
]

/**
 * Apaga contas de demonstração que sobraram de versões anteriores.
 *
 * `@hpvision.local` é um domínio que não existe — nenhuma pessoa recebe e-mail
 * nele, então toda conta com esse sufixo é resto de demonstração, inclusive as
 * que chegaram a ser usadas. Roda a cada boot e é idempotente: depois da
 * primeira vez não sobra o que apagar.
 *
 * ⚠️ Isto NÃO poupa a última conta de administrador. Se a única que restasse
 * fosse de demonstração, mantê-la seria manter aberta exatamente a porta que
 * este produto decidiu fechar — a promoção de um administrador real precisa
 * acontecer antes, e é por isso que ela foi feita antes deste código subir.
 */
async function removerContasDeDemonstracao(): Promise<void> {
  const apagadas = await pool.query("DELETE FROM usuarios WHERE email LIKE '%@hpvision.local'")
  if (apagadas.rowCount) {
    console.log(`[HPVISION] ${apagadas.rowCount} conta(s) de demonstração removida(s).`)
  }
}

async function seedConfiguracoes(): Promise<void> {
  for (const configuracao of CONFIGURACOES_DEMO) {
    await pool.query(
      `INSERT INTO configuracoes (chave, valor, descricao)
       VALUES ($1, $2::jsonb, $3)
       ON CONFLICT (chave) DO NOTHING`,
      [configuracao.chave, JSON.stringify(configuracao.valor), configuracao.descricao],
    )
  }
  /* O modelo é fixo: bancos com outro valor guardado (opencode, Opus) se alinham. */
  await pool.query(
    `UPDATE configuracoes SET valor = $1::jsonb, atualizada_em = now()
      WHERE chave = 'modelo_padrao' AND valor <> $1::jsonb`,
    [JSON.stringify(MODELO_PADRAO)],
  )
}

const ALERTAS_INICIAIS = [
  {
    severidade: 'critico',
    titulo: 'Queda acentuada de cobertura vacinal em Carapicuíba',
    descricao:
      'A cobertura acumulada da 1ª dose de HPV na coorte de 9 a 14 anos caiu para 41,2% no 1º trimestre de 2026 (-14,8 p.p. em relação ao período homólogo). Risco crítico de não atingimento da meta de 80% preconizada pelo PNI.',
    municipio_id: '3510609',
    municipio_nome: 'Carapicuíba',
    situacao: 'aberto',
  },
  {
    severidade: 'elevado',
    titulo: 'Evasão entre doses superior a 25% no Vale do Ribeira',
    descricao:
      'Registro de 28,4% de abandono vacinal entre a primeira e a segunda dose no município de Registro e microrregião. É prioritário intensificar o chamamento via equipes de PSF.',
    municipio_id: '3542602',
    municipio_nome: 'Registro',
    situacao: 'aberto',
  },
  {
    severidade: 'atencao',
    titulo: 'Atraso no envio de registros vacinais (RNDS/SI-PNI)',
    descricao:
      '14 salas de vacina em Guarulhos não consolidaram lotes de imunização nos últimos 30 dias. Há risco de subnotificação temporária nos indicadores consolidados.',
    municipio_id: '3518800',
    municipio_nome: 'Guarulhos',
    situacao: 'aberto',
  },
  {
    severidade: 'critico',
    titulo: 'Predição indica risco muito alto em Franca para o 2º semestre',
    descricao:
      'Modelo preditivo apontou 87,4% de probabilidade de cobertura abaixo de 50% em Franca até o final do ano caso não haja reforço nas campanhas escolares e aos finais de semana.',
    municipio_id: '3516200',
    municipio_nome: 'Franca',
    situacao: 'aberto',
  },
  {
    severidade: 'informativo',
    titulo: 'Meta de cobertura superada em São José dos Campos',
    descricao:
      'A cobertura da vacinação de HPV alcançou 83,5% no público de 9 a 14 anos em São José dos Campos, consolidando o município como referência regional de busca ativa.',
    municipio_id: '3549904',
    municipio_nome: 'São José dos Campos',
    situacao: 'aberto',
  },
  {
    severidade: 'atencao',
    titulo: 'Divergência de estimativa populacional em Santos',
    descricao:
      'Discrepância entre estimativa IBGE e cadastro municipal e-SUS APS resulta em margem de erro calculada de ±3,8% no cálculo da cobertura de Santos.',
    municipio_id: '3548500',
    municipio_nome: 'Santos',
    situacao: 'aberto',
  },
  {
    severidade: 'elevado',
    titulo: 'Disparidade vacinal entre sexos em Campinas',
    descricao:
      'Adesão entre meninos de 9 a 14 anos está 18,9 p.p. menor do que entre meninas em Campinas (54,2% vs 73,1%). Recomenda-se campanha direcionada ao público masculino.',
    municipio_id: '3509502',
    municipio_nome: 'Campinas',
    situacao: 'aberto',
  },
]

async function seedAlertas(): Promise<void> {
  const contagem = await pool.query<{ total: string }>('SELECT count(*)::text AS total FROM alertas')
  if (parseInt(contagem.rows[0]?.total ?? '0', 10) > 0) return

  for (const a of ALERTAS_INICIAIS) {
    await pool.query(
      `INSERT INTO alertas (severidade, titulo, descricao, municipio_id, municipio_nome, situacao)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [a.severidade, a.titulo, a.descricao, a.municipio_id, a.municipio_nome, a.situacao],
    )
  }
  console.log(`[HPVISION] ${ALERTAS_INICIAIS.length} alertas epidemiológicos reais inicializados.`)
}

/** As migrações em ordem: as embutidas no build da Vercel, ou as da pasta `migrations/`. */
function lerMigracoes(): ReadonlyArray<readonly [string, string]> {
  if (MIGRACOES_EMBUTIDAS.length) return MIGRACOES_EMBUTIDAS
  const aqui = path.dirname(fileURLToPath(import.meta.url))
  const pastaDeMigracoes = path.join(aqui, '..', 'migrations')
  return readdirSync(pastaDeMigracoes)
    .filter((arquivo) => arquivo.endsWith('.sql'))
    .sort()
    .map((arquivo) => [arquivo, readFileSync(path.join(pastaDeMigracoes, arquivo), 'utf8')] as const)
}

/*
 * Na Vercel, várias instâncias podem ligar juntas, e cada uma roda as migrações.
 * Duas rodando `CREATE TABLE IF NOT EXISTS` ao mesmo tempo podem colidir, por
 * isso uma trava do Postgres faz uma esperar a outra. O número é só um nome.
 */
const TRAVA_DAS_MIGRACOES = 160_2026

export async function initDatabase(): Promise<void> {
  const cliente = await pool.connect()
  try {
    await cliente.query('SELECT pg_advisory_lock($1)', [TRAVA_DAS_MIGRACOES])
    for (const [, sql] of lerMigracoes()) await cliente.query(sql)
    await semearDadosDaNira()
    await removerContasDeDemonstracao()
    await seedConfiguracoes()
    // Alertas não são semeados: vêm de scripts/gerar-alertas.cjs, com dados reais.
  } finally {
    await cliente.query('SELECT pg_advisory_unlock($1)', [TRAVA_DAS_MIGRACOES]).catch(() => undefined)
    cliente.release()
  }
}