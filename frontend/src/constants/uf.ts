/**
 * As 27 unidades da federação, pelos três nomes com que elas aparecem.
 *
 * Existe porque o mapa precisa costurar duas fontes que não usam a mesma
 * chave: a malha de estados do IBGE (`public/geo/estados-br.geojson`) traz
 * `codarea` com o código de dois dígitos — `35` —, e a API devolve a sigla —
 * `SP`. Sem esta tabela, clicar num estado não teria como dizer qual arquivo
 * de municípios carregar.
 *
 * Estática porque unidade da federação do Brasil não muda. Buscá-la do IBGE a
 * cada carregamento seria uma requisição para receber sempre o mesmo.
 */
export interface UnidadeFederativa {
  /** Código IBGE de dois dígitos — a chave da malha de estados. */
  codigo: string
  sigla: string
  nome: string
}

export const UNIDADES_FEDERATIVAS: readonly UnidadeFederativa[] = [
  { codigo: '11', sigla: 'RO', nome: 'Rondônia' },
  { codigo: '12', sigla: 'AC', nome: 'Acre' },
  { codigo: '13', sigla: 'AM', nome: 'Amazonas' },
  { codigo: '14', sigla: 'RR', nome: 'Roraima' },
  { codigo: '15', sigla: 'PA', nome: 'Pará' },
  { codigo: '16', sigla: 'AP', nome: 'Amapá' },
  { codigo: '17', sigla: 'TO', nome: 'Tocantins' },
  { codigo: '21', sigla: 'MA', nome: 'Maranhão' },
  { codigo: '22', sigla: 'PI', nome: 'Piauí' },
  { codigo: '23', sigla: 'CE', nome: 'Ceará' },
  { codigo: '24', sigla: 'RN', nome: 'Rio Grande do Norte' },
  { codigo: '25', sigla: 'PB', nome: 'Paraíba' },
  { codigo: '26', sigla: 'PE', nome: 'Pernambuco' },
  { codigo: '27', sigla: 'AL', nome: 'Alagoas' },
  { codigo: '28', sigla: 'SE', nome: 'Sergipe' },
  { codigo: '29', sigla: 'BA', nome: 'Bahia' },
  { codigo: '31', sigla: 'MG', nome: 'Minas Gerais' },
  { codigo: '32', sigla: 'ES', nome: 'Espírito Santo' },
  { codigo: '33', sigla: 'RJ', nome: 'Rio de Janeiro' },
  { codigo: '35', sigla: 'SP', nome: 'São Paulo' },
  { codigo: '41', sigla: 'PR', nome: 'Paraná' },
  { codigo: '42', sigla: 'SC', nome: 'Santa Catarina' },
  { codigo: '43', sigla: 'RS', nome: 'Rio Grande do Sul' },
  { codigo: '50', sigla: 'MS', nome: 'Mato Grosso do Sul' },
  { codigo: '51', sigla: 'MT', nome: 'Mato Grosso' },
  { codigo: '52', sigla: 'GO', nome: 'Goiás' },
  { codigo: '53', sigla: 'DF', nome: 'Distrito Federal' },
] as const

const POR_CODIGO = new Map(UNIDADES_FEDERATIVAS.map((u) => [u.codigo, u]))
const POR_SIGLA = new Map(UNIDADES_FEDERATIVAS.map((u) => [u.sigla, u]))

export const ufPorCodigo = (codigo: string): UnidadeFederativa | undefined => POR_CODIGO.get(codigo)
export const ufPorSigla = (sigla: string): UnidadeFederativa | undefined => POR_SIGLA.get(sigla)

/** O arquivo de malha municipal de um estado, servido de `public/geo/`. */
export const malhaDaUf = (sigla: string): string => `/geo/municipios-${sigla.toLowerCase()}.geojson`

/** A malha das 27 unidades — o nível de entrada do mapa. */
export const MALHA_DE_ESTADOS = '/geo/estados-br.geojson'
