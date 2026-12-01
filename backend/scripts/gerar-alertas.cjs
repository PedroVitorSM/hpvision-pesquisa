/*
 * Gera alertas de cobertura a partir da API de dados. Roda mensalmente na VPS:
 *   docker exec -i hpvision-backend-1 node -e "$(cat /opt/hpvision/scripts/gerar-alertas.cjs)"
 * Idempotente: o titulo inclui o ano, então cada ano gera o seu, e nada se repete.
 * Regra: critico = cobertura abaixo de 50% (dados de confianca alta ou media);
 * atencao = um resumo dos municipios entre 50% e 75%.
 */
const { Pool } = require('pg')
const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const fmt = (n) => Math.round(n).toLocaleString('pt-BR')
fetch('http://api:3000/api/lacuna')
  .then((r) => r.json())
  .then(async (j) => {
    const ano = (j.period || '').match(/\d{4}/)?.[0] || 'sem-ano'
    const confiaveis = j.items.filter((i) => ['ALTA', 'MEDIA'].includes(i.confiabilidade) && i.popAlvo > 0)
    const pct = (i) => (i.vacinados / i.popAlvo) * 100
    const criticos = confiaveis.filter((i) => pct(i) < 50)
    const atencao = confiaveis.filter((i) => pct(i) >= 50 && pct(i) < 75)
    const FONTE = 'SI-PNI (DataSUS)'
    const INDICADOR = 'Cobertura HPV, 9 a 14 anos'
    const referencia = /^\d{4}$/.test(ano) ? `${ano}-01-01` : null
    const criar = async (severidade, titulo, descricao, municipio, valor) => {
      const r = await pool.query(
        `INSERT INTO alertas (severidade, titulo, descricao, municipio_id, municipio_nome, fonte, indicador, valor, referencia_em)
         SELECT $1, $2, $3, $4, $5, $6, $7, $8, $9::date
         WHERE NOT EXISTS (SELECT 1 FROM alertas WHERE titulo = $2)`,
        [severidade, titulo, descricao, municipio?.municipalityId ?? null, municipio?.name ?? null, FONTE, INDICADOR, valor, referencia],
      )
      return r.rowCount
    }
    let criados = 0
    for (const i of criticos) {
      criados += await criar(
        'critico',
        `Cobertura de HPV abaixo de 50% (${ano}): ${i.name} (${i.uf})`,
        `Cobertura de 9 a 14 anos em ${pct(i).toFixed(1).replace('.', ',')}% (dados ${ano}, confiança ${i.confiabilidade === 'ALTA' ? 'alta' : 'média'}). Faltam ${fmt(i.faltam)} pessoas para chegar a 90%. Quem chamar: lista por município no HPVISION.`,
        i,
        `${pct(i).toFixed(1).replace('.', ',')}%`,
      )
    }
    criados += await criar(
      'atencao',
      `Cobertura de HPV abaixo de 75% em ${atencao.length} municípios (${ano})`,
      `Dados de ${ano}, com confiança alta ou média. A lista completa está em Quem chamar, por prioridade.`,
      null,
      `${atencao.length} municípios`,
    )
    const total = await pool.query('SELECT count(*)::int AS n FROM alertas')
    console.log(JSON.stringify({ ano, criticos: criticos.length, atencao: atencao.length, criados, totalAlertas: total.rows[0].n }))
    await pool.end()
  })
  .catch(async (e) => {
    console.error('erro', e.message)
    await pool.end()
    process.exit(1)
  })
