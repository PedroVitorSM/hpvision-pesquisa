import mesh from '@mesh'

/*
 * Os números da landing. Tudo sai do `br-mesh.json` (gerado de microdado do
 * PNI/RNDS, ano 2025) ou da base — nada é digitado à mão aqui além das
 * contagens estruturais em `NUMEROS`, que a base confirma.
 *
 * A medida do mesh é intensidade do ano (vacinados de 9 a 14 anos por mil
 * habitantes dessa idade), NÃO cobertura acumulada; a tela precisa dizer isso.
 */

type Feature = { uf: string; porMil: number; pessoas: number; b: number; d: string; cx: number; cy: number }

export const viewBox: string = mesh.viewBox
export const resumo = mesh.resumo

const ordenadas = [...(mesh.features as Feature[])].sort((a, b) => b.porMil - a.porMil)

export const ufs = ordenadas.map((f, i) => ({
  uf: f.uf,
  porMil: f.porMil,
  pessoas: f.pessoas,
  posicao: i + 1,
  d: f.d,
  cx: f.cx,
  cy: f.cy,
  faixa: f.b as 0 | 1 | 2 | 3 | 4,
}))

export type UF = (typeof ufs)[number]

export const fmt = (n: number, casas = 0) =>
  n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })

/** Quanto `menor` fica abaixo de `maior`, em pontos percentuais inteiros. */
export const diferencaPct = (menor: number, maior: number) => Math.round((1 - menor / maior) * 100)

export const NUMEROS = { ufs: 27, municipios: 5570, serie: '2014–2025', anos: 12, perfis: 4 } as const

export const NOMES_UF: Record<string, string> = {
  AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará',
  DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso',
  MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná',
  PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte',
  RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina',
  SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins',
}
