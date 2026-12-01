import { apiRequest } from '@/services/apiClient'

/** Meta de cobertura de um município num ano. Sem linha gravada, vale a referência da API. */
export interface MetaDeMunicipio {
  codIbge: string
  ano: number
  metaPercentual: number
  atualizadaEm: string
}

export interface MetasDoAno {
  ano: number
  /** A referência usada quando nenhum administrador gravou uma meta (90%). */
  padrao: number
  metas: MetaDeMunicipio[]
}

export const metasService = {
  doAno: (ano: number) => apiRequest<MetasDoAno>('/metas', { query: { ano } }),
  gravar: (codIbge: string, ano: number, metaPercentual: number) =>
    apiRequest<MetaDeMunicipio>(`/metas/${codIbge}/${ano}`, {
      method: 'PUT',
      body: { metaPercentual },
    }),
}

/** A meta que vale para o município: a gravada, ou a referência, com a indicação de qual é. */
export function metaDoMunicipio(
  metas: MetasDoAno | undefined,
  codIbge: string,
): { valor: number; definida: boolean } {
  const gravada = metas?.metas.find((m) => m.codIbge === codIbge)
  return gravada
    ? { valor: gravada.metaPercentual, definida: true }
    : { valor: metas?.padrao ?? 90, definida: false }
}
