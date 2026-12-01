/**
 * Onde conferir cada número do HPVISION na fonte oficial.
 *
 * Fonte única: a página Fontes de Dados monta a tabela daqui, o botão "Fonte"
 * (`BotaoDaFonte`) acha o link daqui, e `docs/FONTES-DE-DADOS.md` repete esta
 * lista em texto. Link só entra depois de aberto e conferido (2026-10-29);
 * sem link exato, `link` fica `null` e `busca` diz o termo usado.
 */

export interface BaseOficial {
  id: string
  nome: string
  /** Página da própria base ou tabela (não a página inicial do órgão). */
  link: string | null
  /** Como foi conferido, ou por que não foi. */
  conferido: string
  /** O id desta base em /api/dados/fontes, de onde vem a data da última atualização. */
  idNaApi?: string
}

export const BASES: Record<string, BaseOficial> = {
  rnds: {
    id: 'rnds',
    idNaApi: 'rnds_microdado',
    nome: 'Doses aplicadas pelo PNI (microdado RNDS/SI-PNI), OpenDataSUS',
    link: 'https://dadosabertos.saude.gov.br/dataset/doses-aplicadas-pelo-programa-de-nacional-de-imunizacoes-pni-2026',
    conferido:
      'Conferido em 2026-10-29 pelo script consultar-ultimo-ano: o conjunto de 2026 tem arquivos mensais "Vacinação - <mês> 2026" (jan. a set.). O conjunto de 2025 segue no portal. Use o ano mais recente que o script encontrar.',
  },
  tabnetDoses: {
    id: 'tabnetDoses',
    idNaApi: 'tabnet',
    nome: 'TabNet DATASUS · Imunizações - Doses Aplicadas - Brasil (1994 a 2022)',
    link: 'http://tabnet.datasus.gov.br/cgi/dhdat.exe?bd_pni/dpnibr.def',
    conferido:
      'Aberto em 2026-10-29: construtor de tabela com Linha/Coluna por Município, Ano, Imunobiológicos e Dose.',
  },
  tabnetCobertura: {
    id: 'tabnetCobertura',
    nome: 'TabNet DATASUS · Imunizações - Cobertura - Brasil',
    link: 'http://tabnet.datasus.gov.br/cgi/dhdat.exe?bd_pni/cpnibr.def',
    conferido:
      'Link publicado pelo Ministério da Saúde (gov.br, página "Vacinação" da transparência ativa); ao abrir direto, o servidor recusou a conexão em 2026-10-29.',
  },
  sidraCenso: {
    id: 'sidraCenso',
    idNaApi: 'ibge_sidra',
    nome: 'IBGE SIDRA · Tabela 9514 (população residente por sexo e idade, Censo 2022)',
    link: 'https://sidra.ibge.gov.br/tabela/9514',
    conferido:
      'Aberto em 2026-10-29: "População residente, por sexo, idade e forma de declaração da idade".',
  },
  sidraTotal: {
    id: 'sidraTotal',
    idNaApi: 'ibge_sidra',
    nome: 'IBGE SIDRA · Tabela 4714 (população residente, Censo 2022)',
    link: 'https://sidra.ibge.gov.br/tabela/4714',
    conferido:
      'Aberto em 2026-10-29: "População Residente, Área territorial e Densidade demográfica".',
  },
  malhas: {
    id: 'malhas',
    idNaApi: 'ibge_malhas',
    nome: 'IBGE · API de malhas geográficas v3',
    link: 'https://servicodados.ibge.gov.br/api/docs/malhas?versao=3',
    conferido:
      'Aberto em 2026-10-29: documentação da API, malha municipal em /api/v3/malhas/municipios/{id}.',
  },
  painelMs: {
    id: 'painelMs',
    nome: 'Painel de Vacinação HPV do Ministério da Saúde (conferência, não fonte)',
    link: null,
    conferido:
      'Não localizado com link exato. O endereço guardado no projeto (infoms.saude.gov.br/extensions/SEIDIGI_DEMAS_VACINACAO_HPV/...) só devolve "Redirecionando..." sem sessão. Busca usada: "SEIDIGI_DEMAS_VACINACAO_HPV painel vacinação HPV Ministério da Saúde".',
  },
  proprio: {
    id: 'proprio',
    nome: 'Cálculo do HPVISION (modelo e regras próprias)',
    link: null,
    conferido:
      'Não há fonte externa: o número é calculado pela plataforma a partir das bases acima. O método está na Metodologia.',
  },
}

export interface IndicadorComFonte {
  id: string
  tela: string
  componente: string
  bases: (keyof typeof BASES)[]
  /** O que procurar no link para reproduzir o número. */
  reproduzir: string
}

const RNDS_COBERTURA =
  'Baixe os meses do ano no conjunto do OpenDataSUS, filtre vacina HPV e residência no município, conte pessoas de 9 a 14 anos; divida pela população da mesma idade na tabela 9514 do SIDRA.'
const TABNET_DOSES =
  'Linha: Município; Coluna: Ano; Imunobiológicos: HPV (códigos 93 feminino e 94 masculino, conforme a descrição da base TABNET em /api/dados/fontes; a nota técnica do TabNet não foi aberta); Dose: 1ª dose; Períodos 2014 a 2022.'

export const INDICADORES: IndicadorComFonte[] = [
  {
    id: 'dashboard-cobertura',
    tela: 'Dashboard',
    componente: 'Cartão de cobertura observada e variação',
    bases: ['rnds', 'tabnetDoses', 'sidraCenso'],
    reproduzir: `2023 em diante: ${RNDS_COBERTURA} Até 2022: ${TABNET_DOSES}`,
  },
  {
    id: 'dashboard-lacuna',
    tela: 'Dashboard',
    componente: 'Faltam vacinar (9 a 14 anos)',
    bases: ['rnds', 'sidraCenso'],
    reproduzir:
      'População de 9 a 14 anos (SIDRA 9514) menos as pessoas residentes com dose de HPV no microdado do ano.',
  },
  {
    id: 'dashboard-evolucao',
    tela: 'Dashboard',
    componente: 'Gráfico de evolução da cobertura',
    bases: ['tabnetDoses', 'rnds', 'sidraCenso'],
    reproduzir: `Série anual: ${TABNET_DOSES} De 2023 em diante, o microdado anual.`,
  },
  {
    id: 'dashboard-risco',
    tela: 'Dashboard',
    componente: 'Distribuição por risco e municípios em atenção',
    bases: ['proprio'],
    reproduzir: 'Classificação própria; ver Metodologia e Análise de Risco.',
  },
  {
    id: 'dashboard-mapa',
    tela: 'Dashboard',
    componente: 'Mapa resumido',
    bases: ['malhas', 'rnds'],
    reproduzir:
      'Contorno dos municípios na API de malhas; o valor pintado é a cobertura do microdado.',
  },
  {
    id: 'mapa-indicadores',
    tela: 'Mapa',
    componente: 'Mapa coroplético, legenda e lista do território',
    bases: ['malhas', 'rnds', 'tabnetDoses', 'sidraCenso'],
    reproduzir:
      'Malha: /api/v3/malhas/municipios/{código IBGE}. Valores: como na cobertura (microdado a partir de 2023, TabNet até 2022).',
  },
  {
    id: 'cobertura-resumo',
    tela: 'Cobertura Vacinal',
    componente: 'Resumo (cobertura, doses, variação, população)',
    bases: ['rnds', 'tabnetDoses', 'sidraCenso'],
    reproduzir: RNDS_COBERTURA,
  },
  {
    id: 'cobertura-detalhamento',
    tela: 'Cobertura Vacinal',
    componente: 'Detalhamento por faixa, sexo e dose',
    bases: ['rnds', 'sidraCenso'],
    reproduzir:
      'No microdado: agrupe por idade, sexo e dose aplicada; população por idade e sexo na tabela 9514.',
  },
  {
    id: 'municipios-lista',
    tela: 'Municípios',
    componente: 'Lista (cobertura, predição, tendência, risco)',
    bases: ['rnds', 'proprio'],
    reproduzir: 'Cobertura como no microdado; predição, tendência e risco são cálculo próprio.',
  },
  {
    id: 'municipios-quem-chamar',
    tela: 'Municípios · Lista de quem chamar',
    componente: 'Faltam vacinar por município e unidades',
    bases: ['rnds', 'sidraCenso'],
    reproduzir:
      'Lacuna como no Dashboard; unidades: estabelecimento que aplicou a dose no microdado (ver dicionário de dados).',
  },
  {
    id: 'ficha-municipio',
    tela: 'Ficha do município',
    componente: 'Números, série histórica e território',
    bases: ['rnds', 'tabnetDoses', 'sidraTotal', 'sidraCenso'],
    reproduzir:
      'Série: TabNet até 2022 (Linha Município filtrado) e microdado depois; população total na tabela 4714.',
  },
  {
    id: 'coortes',
    tela: 'Coortes',
    componente: 'Lista de coortes e ficha',
    bases: ['tabnetDoses', 'sidraCenso'],
    reproduzir: `Por ano de nascimento: ${TABNET_DOSES} com Faixa Etária na coluna.`,
  },
  {
    id: 'doses',
    tela: 'Doses e Esquema',
    componente: '1ª dose, 2ª dose, esquema completo e ranking',
    bases: ['rnds'],
    reproduzir: 'No microdado: conte pessoas por dose (1ª, 2ª, dose única) para HPV no ano.',
  },
  {
    id: 'unidades',
    tela: 'Unidades de Saúde',
    componente: 'Rede, situação e doses por unidade',
    bases: ['rnds'],
    reproduzir:
      'No microdado: agrupe pelo estabelecimento que aplicou a dose (nome do campo no dicionário de dados do conjunto) e conte doses e pessoas.',
  },
  {
    id: 'comparacoes',
    tela: 'Comparações',
    componente: 'Cartões e tabela do confronto',
    bases: ['rnds', 'tabnetDoses', 'sidraCenso'],
    reproduzir: 'Mesmos números da ficha de cada município.',
  },
  {
    id: 'predicoes',
    tela: 'Predições',
    componente: 'Série estimada e modelo',
    bases: ['proprio', 'tabnetDoses'],
    reproduzir: 'Estimativa do modelo, treinado na série do TabNet; ver Modelo Preditivo.',
  },
  {
    id: 'risco',
    tela: 'Análise de Risco',
    componente: 'Escala, ranking e justificativa',
    bases: ['proprio'],
    reproduzir: 'Classificação própria sobre a cobertura observada; ver Metodologia.',
  },
  {
    id: 'alertas',
    tela: 'Alertas',
    componente: 'Avisos',
    bases: ['proprio'],
    reproduzir: 'Criados na própria plataforma; não vêm de base externa.',
  },
  {
    id: 'cenarios',
    tela: 'Cenários',
    componente: 'Curvas e ano a ano',
    bases: ['proprio'],
    reproduzir: 'Projeção própria a partir da cobertura observada.',
  },
  {
    id: 'anomalias',
    tela: 'Anomalias',
    componente: 'Ocorrências',
    bases: ['proprio', 'rnds'],
    reproduzir: 'Detecção própria sobre o microdado (mês fora da mediana da série, por exemplo).',
  },
  {
    id: 'campanhas',
    tela: 'Campanhas',
    componente: 'Agenda',
    bases: ['proprio'],
    reproduzir: 'Cadastro interno da plataforma.',
  },
  {
    id: 'fontes',
    tela: 'Fontes de Dados',
    componente: 'Fichas das bases',
    bases: ['tabnetDoses', 'sidraCenso', 'rnds', 'malhas', 'painelMs'],
    reproduzir: 'Cada ficha corresponde a uma base desta tabela.',
  },
  {
    id: 'qualidade',
    tela: 'Qualidade dos Dados',
    componente: 'Saúde da base, margem e série',
    bases: ['proprio', 'rnds'],
    reproduzir: 'Verificação própria das linhas carregadas do microdado.',
  },
  {
    id: 'modelo',
    tela: 'Modelo Preditivo',
    componente: 'Ficha e métricas',
    bases: ['proprio'],
    reproduzir: 'Registro do treino do modelo da plataforma.',
  },
  {
    id: 'relatorios',
    tela: 'Relatórios',
    componente: 'Arquivos CSV',
    bases: ['rnds', 'tabnetDoses', 'proprio'],
    reproduzir: 'Cada relatório reúne números das telas acima, com a mesma origem.',
  },
]

const PADROES: { teste: RegExp; base: keyof typeof BASES }[] = [
  { teste: /rnds|microdado|opendatasus/i, base: 'rnds' },
  { teste: /tabnet|si-pni/i, base: 'tabnetDoses' },
  { teste: /malha/i, base: 'malhas' },
  { teste: /sidra/i, base: 'sidraCenso' },
]

/** A base oficial citada num texto de procedência da API ("Microdado ... RNDS/PNI ..."). */
export function baseDoTexto(texto: string): BaseOficial | null {
  const achado = PADROES.find((p) => p.teste.test(texto))
  return achado ? BASES[achado.base]! : null
}

export const ancoraDoIndicador = (id: string) => `indicador-${id}`

/**
 * A base que vale para um rodapé: a registrada para o indicador quando ele é
 * informado (é o registro que diz, por exemplo, que o risco é cálculo próprio),
 * e a citada no texto da procedência quando não é.
 */
function basesDaFonte(texto: string, indicador?: string): BaseOficial[] {
  const registrado = indicador ? INDICADORES.find((i) => i.id === indicador) : undefined
  if (registrado) return registrado.bases.map((id) => BASES[id]!)
  const doTexto = baseDoTexto(texto)
  return doTexto ? [doTexto] : []
}

/** Link exato para o botão "Fonte"; `null` manda para a linha do indicador em Fontes de Dados. */
export const linkDaFonte = (texto: string, indicador?: string) =>
  basesDaFonte(texto, indicador).find((b) => b.link)?.link ?? null

/** Id em /api/dados/fontes da base cuja data de atualização o rodapé mostra. */
export const idNaApiDaFonte = (texto: string, indicador?: string) =>
  basesDaFonte(texto, indicador).find((b) => b.idNaApi)?.idNaApi
