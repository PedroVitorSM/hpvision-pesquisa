/**
 * Gerado por `frontend/scripts/consultar-ultimo-ano.mts` em 2026-10-29T13:14:53.683Z.
 * Não edite à mão: rode o script de novo para atualizar.
 */
export interface AnoDaFonte {
  id: string
  fonte: string
  metodo: string
  anoMaisRecente: number | null
  detalhe: string
  enderecoConsultado: string
  verificadoEm: string
  erro: string | null
}

export const ULTIMO_ANO_DAS_FONTES: AnoDaFonte[] = [
  {
    id: 'rnds',
    fonte: 'Doses aplicadas pelo PNI (microdado), OpenDataSUS',
    verificadoEm: '2026-10-29T13:14:53.683Z',
    metodo: 'página do conjunto (recursos mensais)',
    anoMaisRecente: 2026,
    detalhe:
      '9 meses publicados em 2026: Janeiro, Fevereiro, Março, Abril, Maio, Junho, Julho, Agosto, Setembro',
    enderecoConsultado:
      'https://dadosabertos.saude.gov.br/dataset/doses-aplicadas-pelo-programa-de-nacional-de-imunizacoes-pni-2026',
    erro: null,
  },
  {
    id: 'ibgeCenso',
    fonte: 'IBGE SIDRA · Tabela 9514 (população por sexo e idade)',
    verificadoEm: '2026-10-29T13:14:53.683Z',
    metodo: 'API SIDRA (valores, último período)',
    anoMaisRecente: 2022,
    detalhe: 'população, Censo: período 2022',
    enderecoConsultado: 'https://apisidra.ibge.gov.br/values/t/9514/n1/all/v/93/p/last%201',
    erro: null,
  },
  {
    id: 'ibgeTotal',
    fonte: 'IBGE SIDRA · Tabela 4714 (população residente)',
    verificadoEm: '2026-10-29T13:14:53.683Z',
    metodo: 'API SIDRA (valores, último período)',
    anoMaisRecente: 2022,
    detalhe: 'população residente: período 2022',
    enderecoConsultado: 'https://apisidra.ibge.gov.br/values/t/4714/n1/all/v/93/p/last%201',
    erro: null,
  },
  {
    id: 'tabnetDoses',
    fonte: 'TabNet DATASUS · Imunizações - Doses Aplicadas',
    verificadoEm: '2026-10-29T13:14:53.683Z',
    metodo: 'formulário TabNet (seletor de ano)',
    anoMaisRecente: 2022,
    detalhe: 'maior ano oferecido no seletor: 2022',
    enderecoConsultado: 'http://tabnet.datasus.gov.br/cgi/dhdat.exe?bd_pni/dpnibr.def',
    erro: null,
  },
]
