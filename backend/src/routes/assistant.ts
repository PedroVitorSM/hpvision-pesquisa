import { Router } from 'express'
import type { Request, Response } from 'express'

import {
  transcricaoConfigurada,
} from '../config.js'
import { pool } from '../db.js'
import { exigirContaAtiva, falhar } from '../usuarios.js'
import { ehAudio, transcrever, TranscricaoInvalida } from '../transcricao.js'
import { INSTRUCAO_DO_PLANO, instrucaoDaPesquisa, listaDeFontes, prepararPesquisa } from '../niraPesquisa.js'
import { DocumentoInvalido, LIMITE_BYTES, extrairTexto } from '../documentos.js'
import { ErroDoModelo, conversarComModelo, escreverDitado, motorConfigurado, provedoresAtivos, type MensagemDoModelo } from '../modelos.js'
import { buscarTrechosDaNira, skillDaNira } from '../niraDados.js'
import { FERRAMENTAS_DA_IRIS, executorDaIris, instrucaoDaIris, rotuloDaFerramenta } from '../iris.js'
import {
  buscarNaApi,
  lerRecorte,
  parametrosDoRecorte,
  rotuloDoRecorte,
  type RecorteDaPergunta,
} from '../irisDados.js'

/**
 * Nira — assistente de saúde do HPVISION.
 *
 * Responde pelo modelo da NVIDIA (ver `modelos.ts`), lê a base científica pelas ferramentas de `iris.ts` e a base de conhecimento HPV
 * pelas tabelas `nira_*`. Não há resumo automático: sem nenhum motor configurado, a Nira diz isso.
 */
export const assistantRoutes = Router()

assistantRoutes.use('/assistente', exigirContaAtiva)
assistantRoutes.use('/assistant', exigirContaAtiva)

/* ------------------------------------------------------------- catálogo */

function catalogoDeModelos() {
  return provedoresAtivos().map((p, i) => ({
    id: `${p.id}/${p.modelo}`,
    nome: p.nome,
    caso: p.modelo,
    recomendado: i === 0,
  }))
}

assistantRoutes.get('/assistant/models', (_request, response) => {
  response.json({ modelos: catalogoDeModelos() })
})

assistantRoutes.get('/assistente/modelos', (_request, response) => {
  response.json({ modelos: catalogoDeModelos() })
})

/* ------------------------------------------------------------- transcrição */

assistantRoutes.get('/assistente/transcricao/disponivel', (_request, response) => {
  response.json({ disponivel: transcricaoConfigurada() })
})

/**
 * A Nira está disponível?
 *
 * Só quando há motor para responder (NVIDIA_API_KEY): é a mesma regra de
 * `/assistente/perguntar`, que sem motor responde 503. Antes era `true` fixo, e
 * o site mostrava a Nira para a pergunta falhar depois.
 */
assistantRoutes.get('/assistente/disponivel', async (_request, response) => {
  response.json({ disponivel: motorConfigurado() })
})

assistantRoutes.post('/assistente/transcrever', async (request, response) => {
  const corpo = (request.body ?? {}) as { audio?: unknown }
  if (typeof corpo.audio !== 'string' || !corpo.audio) {
    falhar(response, 400, 'dados-invalidos', 'Envie o áudio capturado.')
    return
  }

  let bytes: Buffer
  try {
    const semPrefixo = corpo.audio.replace(/^data:[^;]+;base64,/, '')
    bytes = Buffer.from(semPrefixo, 'base64')
  } catch {
    falhar(response, 400, 'dados-invalidos', 'O áudio recebido não é um base64 válido.')
    return
  }

  if (bytes.length === 0 || bytes.length > 10 * 1024 * 1024) {
    falhar(response, 413, 'audio-grande', 'O áudio precisa ter entre 1 byte e 10 MB.')
    return
  }

  try {
    const ouvido = await transcrever(bytes, 'ditado.webm', 60_000)
    /* O Whisper ouve; o modelo escreve o texto final. Se ele falhar, vale o que
       o Whisper ouviu — o ditado não se perde. */
    let texto = ouvido
    if (motorConfigurado() && ouvido.trim()) {
      try {
        texto = await escreverDitado(ouvido)
      } catch (falha) {
        console.warn(
          '[HPVISION] Ditado sem revisão do modelo:',
          falha instanceof Error ? falha.message : falha,
        )
      }
    }
    response.json({ texto })
  } catch (causa) {
    if (causa instanceof TranscricaoInvalida) {
      const status = causa.motivo === 'indisponivel' ? 503 : 422
      falhar(response, status, causa.motivo, causa.message)
      return
    }
    falhar(response, 502, 'falhou', 'Não foi possível transcrever o áudio.')
  }
})

/* ------------------------------------------------------------------ anexo */

assistantRoutes.post('/assistente/anexo', async (request, response) => {
  const bruto = request.body as Buffer
  if (!Buffer.isBuffer(bruto) || bruto.length === 0) {
    falhar(response, 400, 'dados-invalidos', 'Nenhum arquivo recebido.')
    return
  }
  if (bruto.length > LIMITE_BYTES) {
    falhar(response, 413, 'arquivo-grande', 'O arquivo passa de 100 MB.')
    return
  }

  const cabecalho = request.header('X-Nome-Arquivo') ?? 'arquivo'
  let nome: string
  try {
    nome = decodeURIComponent(cabecalho)
  } catch {
    nome = cabecalho
  }

  nome = nome.replace(/[\\/]+/g, '_').trim() || 'arquivo'

  if (ehAudio(nome)) {
    try {
      const texto = await transcrever(bruto, nome, 120_000)
      response.json({ nome, texto, caracteres: texto.length, cortado: false })
    } catch (causa) {
      if (causa instanceof TranscricaoInvalida) {
        const status = causa.motivo === 'indisponivel' ? 503 : 422
        falhar(response, status, causa.motivo, causa.message)
        return
      }
      falhar(response, 502, 'falhou', 'Não foi possível transcrever o áudio.')
    }
    return
  }

  try {
    const texto = extrairTexto(nome, bruto)
    const Corte = 400_000
    response.json({
      nome,
      texto: texto.slice(0, Corte),
      caracteres: texto.length,
      cortado: texto.length > Corte,
    })
  } catch (causa) {
    if (causa instanceof DocumentoInvalido) {
      falhar(response, 422, 'nao-legivel', causa.message)
      return
    }
    falhar(response, 422, 'nao-legivel', 'Não foi possível ler este arquivo.')
  }
})

/* -------------------------------------------------------------- histórico */

interface LinhaResumo {
  id: string
  titulo: string
  modelo_id: string | null
  atualizada_em: Date
  pesquisa_profunda: boolean
}

assistantRoutes.get('/assistente/conversas', async (request, response) => {
  /* Uma pergunta em pesquisa profunda basta para a conversa entrar em "Pesquisas". */
  const { rows } = await pool.query<LinhaResumo>(
    `SELECT c.id, c.titulo, c.modelo_id, c.atualizada_em,
            EXISTS (
              SELECT 1 FROM mensagens m
               WHERE m.conversa_id = c.id AND m.pesquisa_profunda
            ) AS pesquisa_profunda
       FROM conversas c
      WHERE c.usuario_id = $1
      ORDER BY c.atualizada_em DESC`,
    [request.conta!.id],
  )

  response.json(
    rows.map((linha) => ({
      id: linha.id,
      title: linha.titulo,
      modelo: linha.modelo_id,
      updatedAt: linha.atualizada_em.toISOString(),
      pesquisaProfunda: linha.pesquisa_profunda,
    })),
  )
})

interface LinhaMensagem {
  id: string
  papel: 'user' | 'assistant'
  conteudo: string
  modelo: string | null
  criada_em: Date
}

/* Id que não é uuid faria o Postgres lançar (500); é só uma conversa que não existe. */
const ehUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)

assistantRoutes.get('/assistente/conversas/:id', async (request, response) => {
  if (!ehUuid(request.params.id)) {
    falhar(response, 404, 'nao-encontrado', 'Conversa não encontrada.')
    return
  }
  const { rows } = await pool.query<{
    id: string
    titulo: string
    modelo_id: string | null
    criada_em: Date
    atualizada_em: Date
  }>(
    `SELECT id, titulo, modelo_id, criada_em, atualizada_em
       FROM conversas
      WHERE id = $1 AND usuario_id = $2`,
    [request.params.id, request.conta!.id],
  )

  const conversa = rows[0]
  if (!conversa) {
    falhar(response, 404, 'nao-encontrado', 'Conversa não encontrada.')
    return
  }

  const mensagens = await pool.query<LinhaMensagem>(
    `SELECT id, papel, conteudo, modelo, criada_em
       FROM mensagens
      WHERE conversa_id = $1
      ORDER BY criada_em ASC`,
    [conversa.id],
  )

  response.json({
    id: conversa.id,
    title: conversa.titulo,
    modelId: conversa.modelo_id,
    createdAt: conversa.criada_em.toISOString(),
    updatedAt: conversa.atualizada_em.toISOString(),
    messages: mensagens.rows.map((mensagem) => ({
      id: mensagem.id,
      role: mensagem.papel,
      content: mensagem.conteudo,
      createdAt: mensagem.criada_em.toISOString(),
      ...(mensagem.modelo
        ? {
            motor: {
              tipo: 'ia',
              modelo: mensagem.modelo,
            },
          }
        : {}),
    })),
  })
})

/* Apagar: só o dono. A conversa de outra pessoa responde 404, como se não existisse. */
assistantRoutes.delete('/assistente/conversas/:id', async (request, response) => {
  const r = ehUuid(request.params.id)
    ? await pool.query('DELETE FROM conversas WHERE id = $1 AND usuario_id = $2', [
        request.params.id,
        request.conta!.id,
      ])
    : { rowCount: 0 }
  if (!r.rowCount) {
    falhar(response, 404, 'nao-encontrado', 'Conversa não encontrada.')
    return
  }
  response.json({ ok: true })
})

assistantRoutes.delete('/assistente/conversas/:id/mensagens/:mensagemId', async (request, response) => {
  const { id, mensagemId } = request.params
  const r =
    ehUuid(id) && ehUuid(mensagemId)
      ? await pool.query(
          `DELETE FROM mensagens m
            USING conversas c
            WHERE m.id = $1 AND m.conversa_id = c.id AND c.id = $2 AND c.usuario_id = $3`,
          [mensagemId, id, request.conta!.id],
        )
      : { rowCount: 0 }
  if (!r.rowCount) {
    falhar(response, 404, 'nao-encontrado', 'Mensagem não encontrada.')
    return
  }
  response.json({ ok: true })
})



/* ---------------------------------------------------------------- perguntar */

interface CorpoDePergunta {
  conversationId?: string | null
  question?: string
  context?: unknown
  pesquisaProfunda?: boolean
  modelo?: string | null
  /** Período, UF, faixa, sexo e dose aplicados no app — a Nira responde nesse recorte. */
  recorte?: unknown
}

/**
 * O limite diário de perguntas de cada pessoa (Configurações →
 * `limite_perguntas_dia`), contado no dia de Brasília. Devolve o limite quando
 * ele foi atingido; sem número válido configurado, não há limite.
 *
 * Com o modelo, cada pergunta custa de 1 a 6 chamadas pagas: este é o teto de
 * gasto por pessoa.
 */
async function limiteDiarioAtingido(usuarioId: string): Promise<number | null> {
  const { rows } = await pool.query<{ limite: unknown; feitas: number }>(
    `SELECT (SELECT valor FROM configuracoes WHERE chave = 'limite_perguntas_dia') AS limite,
            (SELECT count(*)::int
               FROM mensagens m JOIN conversas c ON c.id = m.conversa_id
              WHERE c.usuario_id = $1 AND m.papel = 'user'
                AND m.criada_em >= (date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo')
                                    AT TIME ZONE 'America/Sao_Paulo')) AS feitas`,
    [usuarioId],
  )
  const limite = Number(rows[0]?.limite)
  const feitas = rows[0]?.feitas ?? 0
  return Number.isInteger(limite) && limite > 0 && feitas >= limite ? limite : null
}

/**
 * Pesquisa profunda gasta muitas chamadas do motor e do PubMed: tem limite diário próprio
 * (configuração `limite_pesquisas_profundas_dia`, padrão 5). O administrador não tem teto.
 */
const LIMITE_PADRAO_DE_PESQUISAS = 5
async function limiteDePesquisasAtingido(usuarioId: string, papel: string): Promise<number | null> {
  if (papel === 'administrador') return null
  const { rows } = await pool.query<{ limite: unknown; feitas: number }>(
    `SELECT (SELECT valor FROM configuracoes WHERE chave = 'limite_pesquisas_profundas_dia') AS limite,
            (SELECT count(*)::int
               FROM mensagens m JOIN conversas c ON c.id = m.conversa_id
              WHERE c.usuario_id = $1 AND m.papel = 'user' AND m.pesquisa_profunda
                AND m.criada_em >= (date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo')
                                    AT TIME ZONE 'America/Sao_Paulo')) AS feitas`,
    [usuarioId],
  )
  const configurado = Number(rows[0]?.limite)
  const limite = Number.isInteger(configurado) && configurado > 0 ? configurado : LIMITE_PADRAO_DE_PESQUISAS
  return (rows[0]?.feitas ?? 0) >= limite ? limite : null
}

/** Quantas falas anteriores voltam para o modelo como memória da conversa. */
const FALAS_DE_MEMORIA = 20

/**
 * As últimas falas da conversa, no formato da API: alternando usuário e
 * assistente e começando pelo usuário. Falas seguidas do mesmo papel (uma
 * resposta que não chegou a ser gravada) viram uma só.
 */
async function memoriaDaConversa(conversaId: string): Promise<MensagemDoModelo[]> {
  const { rows } = await pool.query<{ papel: 'user' | 'assistant'; conteudo: string }>(
    `SELECT papel, conteudo FROM (
       SELECT papel, conteudo, criada_em FROM mensagens
        WHERE conversa_id = $1
        ORDER BY criada_em DESC
        LIMIT $2
     ) recentes ORDER BY criada_em ASC`,
    [conversaId, FALAS_DE_MEMORIA],
  )
  const falas: { role: 'user' | 'assistant'; content: string }[] = []
  for (const { papel, conteudo } of rows) {
    const ultima = falas.at(-1)
    if (ultima?.role === papel) ultima.content += `\n\n${conteudo}`
    else falas.push({ role: papel, content: conteudo })
  }
  while (falas[0]?.role === 'assistant') falas.shift()
  return falas
}

/**
 * Como a resposta viaja.
 *
 * A interface nova pede `Accept: application/x-ndjson` e recebe uma linha JSON
 * por evento — texto, etapa ("Lendo o panorama…"), aviso e erro. Quem não pede
 * (a interface antiga, ainda no `dist` publicado) recebe só o texto, como antes.
 */
function canalDaResposta(request: Request, response: Response) {
  const ndjson = (request.get('accept') ?? '').includes('application/x-ndjson')
  response.setHeader(
    'Content-Type',
    ndjson ? 'application/x-ndjson; charset=utf-8' : 'text/plain; charset=utf-8',
  )
  const linha = (evento: Record<string, unknown>) => response.write(`${JSON.stringify(evento)}\n`)
  return {
    texto: (texto: string) => (ndjson ? linha({ tipo: 'texto', texto }) : response.write(texto)),
    etapa: (rotulo: string) => ndjson && linha({ tipo: 'etapa', rotulo }),
    motor: (motor: 'ia', modelo: string) => ndjson && linha({ tipo: 'motor', motor, modelo }),
    aviso: (mensagem: string) => (ndjson ? linha({ tipo: 'aviso', mensagem }) : response.write(`_${mensagem}_\n\n`)),
    erro: (mensagem: string) => (ndjson ? linha({ tipo: 'erro', mensagem }) : response.write(`\n\n_${mensagem}_`)),
    gravado: (pergunta: string | null, resposta: string | null) =>
      ndjson && !response.writableEnded && !response.destroyed && linha({ tipo: 'gravado', pergunta, resposta }),
  }
}

assistantRoutes.post('/assistente/perguntar', async (request, response) => {
  const corpo = (request.body ?? {}) as CorpoDePergunta
  const pergunta = (corpo.question ?? '').trim()

  if (!pergunta) {
    falhar(response, 400, 'dados-invalidos', 'Escreva uma pergunta.')
    return
  }
  if (pergunta.length > 20_000) {
    falhar(response, 413, 'pergunta-longa', 'A pergunta passa de 20 mil caracteres.')
    return
  }

  const usuarioId = request.conta!.id

  const limite = await limiteDiarioAtingido(usuarioId)
  if (limite !== null) {
    falhar(
      response,
      429,
      'limite-diario',
      `Você chegou ao limite de ${limite} ${limite === 1 ? 'pergunta' : 'perguntas'} por dia à Nira. Ele volta à meia-noite.`,
    )
    return
  }

  if (!motorConfigurado()) {
    falhar(response, 503, 'motor-nao-credenciado', 'Nenhum motor da Nira está configurado (NVIDIA_API_KEY).')
    return
  }
  if (corpo.pesquisaProfunda) {
    const teto = await limiteDePesquisasAtingido(usuarioId, request.conta!.papel)
    if (teto !== null) {
      falhar(
        response,
        429,
        'limite-pesquisa-profunda',
        `Você chegou ao limite de ${teto} ${teto === 1 ? 'pesquisa profunda' : 'pesquisas profundas'} por dia. Ela volta à meia-noite; perguntas comuns continuam liberadas.`,
      )
      return
    }
  }
  const recorte = lerRecorte(corpo.recorte)

  /* Recupera a conversa pedida, conferindo o dono; cria se não vier id.
     (A coluna `opencode_session_id` ficou no banco, sem uso: a imagem de
     rollback da VPS ainda a lê.) */
  let conversaId: string | null = corpo.conversationId ?? null
  let memoria: MensagemDoModelo[] = []
  const titulo = (pergunta.replace(/--- Anexo:[\s\S]*$/, '').trim() || 'Análise de anexo').slice(0, 60)

  if (conversaId && !ehUuid(conversaId)) {
    falhar(response, 404, 'nao-encontrado', 'Conversa não encontrada.')
    return
  }
  if (conversaId) {
    const { rows } = await pool.query<{ id: string }>(
      `SELECT id FROM conversas WHERE id = $1 AND usuario_id = $2`,
      [conversaId, usuarioId],
    )
    if (!rows[0]) {
      falhar(response, 404, 'nao-encontrado', 'Conversa não encontrada.')
      return
    }
    memoria = await memoriaDaConversa(conversaId)
  } else {
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO conversas (usuario_id, titulo, modelo_id)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [usuarioId, titulo, 'nira'],
    )
    const nova = rows[0]
    if (!nova) {
      falhar(response, 500, 'erro', 'Não foi possível abrir a conversa.')
      return
    }
    conversaId = nova.id
  }

  const gravadaPergunta = await pool.query<{ id: string }>(
    `INSERT INTO mensagens (conversa_id, papel, conteudo, contexto, pesquisa_profunda)
     VALUES ($1, 'user', $2, $3, $4)
     RETURNING id`,
    [
      conversaId,
      pergunta,
      corpo.context === undefined ? null : JSON.stringify(corpo.context),
      Boolean(corpo.pesquisaProfunda),
    ],
  )

  response.status(200)
  response.setHeader('Cache-Control', 'no-cache')
  response.setHeader('X-Conversa-Id', conversaId!)
  const canal = canalDaResposta(request, response)

  /* O fechamento da RESPOSTA antes do fim é a pessoa que parou ou saiu; o
     `close` do pedido dispara já quando o corpo termina de chegar. */
  const controlador = new AbortController()
  response.on('close', () => {
    if (!response.writableFinished) controlador.abort()
  })

  let resposta = ''
  let fontesDaPesquisa: Awaited<ReturnType<typeof prepararPesquisa>>['fontes'] | null = null
  let quemRespondeu = 'nira'
  const pesquisaProfunda = Boolean(corpo.pesquisaProfunda)

  try {
    const ultima = memoria.at(-1)
    const falas: MensagemDoModelo[] =
      ultima?.role === 'user'
        ? [...memoria.slice(0, -1), { role: 'user', content: `${ultima.content}\n\n${pergunta}` }]
        : [...memoria, { role: 'user', content: pergunta }]

    /* Pesquisa profunda: plano, base curada e PubMed primeiro; depois o relatório, com os dados do HPVISION. */
    let sistema: string
    if (pesquisaProfunda) {
      const { fontes } = await prepararPesquisa(pergunta, {
        etapa: (rotulo) => canal.etapa(rotulo),
        baseCurada: buscarTrechosDaNira,
        planejar: (texto) =>
          conversarComModelo({
            sistema: INSTRUCAO_DO_PLANO,
            mensagens: [{ role: 'user', content: texto }],
            ferramentas: [],
            executar: async () => '',
            aoTexto: () => {},
            signal: controlador.signal,
            tempoLimiteMs: 120_000,
          }),
      })
      fontesDaPesquisa = fontes
      canal.etapa('Escrevendo o relatório')
      sistema = `${instrucaoDaIris(recorte, true, corpo.context, [], await skillDaNira())}\n\n${instrucaoDaPesquisa(fontes)}`
    } else {
      sistema = instrucaoDaIris(recorte, false, corpo.context, await buscarTrechosDaNira(pergunta), await skillDaNira())
    }

    await conversarComModelo({
      sistema,
      mensagens: falas,
      ferramentas: FERRAMENTAS_DA_IRIS,
      executar: executorDaIris(recorte, request.ip),
      aoEscolherProvedor: (id, modeloUsado) => {
        quemRespondeu = `${id}/${modeloUsado}`
        canal.motor('ia', quemRespondeu)
      },
      aoTexto: (texto) => {
        resposta += texto
        canal.texto(texto)
      },
      aoUsarFerramenta: (nome, entrada) => canal.etapa(rotuloDaFerramenta(nome, entrada, recorte)),
      signal: controlador.signal,
      ...(pesquisaProfunda ? { tempoLimiteMs: 300_000 } : {}),
    })
  } catch (causa) {
    if (!controlador.signal.aborted) {
      const motivo = causa instanceof ErroDoModelo ? causa.message : 'O motor da Nira falhou.'
      if (!(causa instanceof ErroDoModelo)) console.error('[nira] falha no motor', causa)
      if (resposta) {
        canal.erro(`${motivo} A resposta acima ficou incompleta.`)
        resposta += `\n\n_${motivo} A resposta ficou incompleta._`
      } else {
        canal.erro(`${motivo} Tente de novo em instantes.`)
      }
    }
  }

  /* A lista de fontes sai mesmo se o relatório ficou incompleto: o leitor vê o que foi consultado. */
  if (fontesDaPesquisa && resposta && !controlador.signal.aborted) {
    const lista = listaDeFontes(fontesDaPesquisa)
    resposta += lista
    canal.texto(lista)
  }

  let idDaResposta: string | null = null
  if (resposta) {
    const gravada = await pool
      .query<{ id: string }>(
        `INSERT INTO mensagens (conversa_id, papel, conteudo, modelo)
         VALUES ($1, 'assistant', $2, $3)
         RETURNING id`,
        [conversaId, resposta, quemRespondeu],
      )
      .catch((falha) => {
        console.error('[iris] resposta não gravada', falha)
        return null
      })
    idDaResposta = gravada?.rows[0]?.id ?? null
  }
  /* Mesmo sem resposta (parou antes), a pergunta foi gravada: a conversa sobe na lista. */
  await pool
    .query(`UPDATE conversas SET atualizada_em = now() WHERE id = $1`, [conversaId])
    .catch(() => undefined)

  /* Os ids reais das duas falas: a tela precisa deles para apagar sem recarregar. */
  canal.gravado(gravadaPergunta.rows[0]?.id ?? null, idDaResposta)
  response.end()
})

assistantRoutes.use(
  '/assistente',
  (erro: unknown, _request: unknown, response: Response, proximo: unknown) => {
    void proximo
    if (response.headersSent) {
      response.end()
      return
    }
    falhar(response, 500, 'erro', 'Não foi possível concluir a solicitação.')
    void erro
  },
)
