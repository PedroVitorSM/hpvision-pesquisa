import type { Permission, Role } from '@/types/auth'

export const ROLE_LABELS: Record<Role, string> = {
  administrador: 'Administrador',
  pesquisador: 'Pesquisador',
  analista: 'Analista',
  visualizador: 'Visualizador',
}

const ANALYTICAL: Permission[] = [
  'dashboard.ver',
  'mapa.ver',
  'cobertura.ver',
  'municipios.ver',
  'comparacao.ver',
  'predicoes.ver',
  'risco.ver',
  'assistente.usar',
  'alertas.ver',
  'campanhas.ver',
]

const SCIENTIFIC: Permission[] = [
  'relatorios.gerar',
  'dados.ver',
  'modelos.ver',
  'modelos.experimentos.ver',
]

const ADMIN: Permission[] = ['admin.usuarios', 'admin.auditoria', 'admin.sistema']

/**
 * Mapa papel → permissões.
 *
 * - Visualizador: apenas consulta das telas analíticas.
 * - Analista: consulta + relatórios e fontes de dados.
 * - Pesquisador: tudo que é científico, incluindo modelo e experimentos.
 * - Administrador: tudo, mais a área de gestão.
 */
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  visualizador: ANALYTICAL,
  analista: [...ANALYTICAL, 'relatorios.gerar', 'dados.ver'],
  pesquisador: [...ANALYTICAL, ...SCIENTIFIC],
  administrador: [...ANALYTICAL, ...SCIENTIFIC, ...ADMIN],
}

export function permissionsForRole(role: Role): Permission[] {
  return ROLE_PERMISSIONS[role] ?? []
}
