import type { Role } from '@/types/auth'

export interface RoleExperience {
  headline: string
  summary: string
  scope: string
  focus: string
  cadence: string
  team: string
  responsibilities: string[]
  indicators: string[]
  defaultNotifications: string[]
}

/** Conteúdo de produto exibido conforme o papel da sessão atual. */
export const ROLE_EXPERIENCE: Record<Role, RoleExperience> = {
  administrador: {
    headline: 'Governança e operação da plataforma',
    summary: 'Você administra acessos, configurações, auditoria e a operação completa do HPVISION.',
    scope: 'Toda a plataforma',
    focus: 'Governança, segurança e continuidade',
    cadence: 'Acompanhamento diário',
    team: 'Administração HPVISION',
    responsibilities: [
      'Gerenciar usuários e perfis',
      'Acompanhar auditoria',
      'Manter o sistema e as fontes operacionais',
    ],
    indicators: [
      'Usuários ativos',
      'Eventos de auditoria',
      'Saúde dos serviços',
      'Atualização das bases',
    ],
    defaultNotifications: [
      'Falhas de serviço',
      'Novos acessos',
      'Alterações de permissão',
      'Atualização de bases',
    ],
  },
  pesquisador: {
    headline: 'Pesquisa baseada em evidências',
    summary:
      'Você investiga tendências, valida modelos e transforma séries epidemiológicas em evidências.',
    scope: 'Dados, modelos e experimentos',
    focus: 'Método, predição e qualidade científica',
    cadence: 'Ciclos de pesquisa',
    team: 'Equipe de Pesquisa HPVISION',
    responsibilities: [
      'Explorar séries históricas',
      'Avaliar predições',
      'Documentar experimentos e hipóteses',
    ],
    indicators: [
      'Cobertura observada',
      'Cobertura prevista',
      'Erro do modelo',
      'Intervalo de confiança',
    ],
    defaultNotifications: [
      'Execuções de modelo',
      'Mudanças na qualidade dos dados',
      'Tendências relevantes',
      'Novas campanhas',
    ],
  },
  analista: {
    headline: 'Análise para priorizar território',
    summary:
      'Você acompanha indicadores, compara municípios e prepara leituras para orientar a operação.',
    scope: 'Dashboard, risco e relatórios',
    focus: 'Prioridades territoriais e comunicação',
    cadence: 'Rotina semanal',
    team: 'Núcleo de Análise HPVISION',
    responsibilities: [
      'Monitorar a cobertura',
      'Investigar territórios de atenção',
      'Produzir relatórios analíticos',
    ],
    indicators: [
      'Municípios abaixo da referência',
      'Risco elevado',
      'Variação no período',
      'Cobertura por dose',
    ],
    defaultNotifications: [
      'Cobertura abaixo da referência',
      'Tendência de queda',
      'Campanhas',
      'Atualização de dados',
    ],
  },
  visualizador: {
    headline: 'Acompanhamento simples e confiável',
    summary:
      'Você consulta os principais indicadores para entender a situação da cobertura sem alterar os dados.',
    scope: 'Consultas analíticas',
    focus: 'Leitura rápida e contextualizada',
    cadence: 'Sob demanda',
    team: 'Consulta HPVISION',
    responsibilities: [
      'Consultar o dashboard',
      'Explorar municípios',
      'Acompanhar alertas publicados',
    ],
    indicators: ['Cobertura atual', 'Meta', 'Municípios analisados', 'Cobertura prevista'],
    defaultNotifications: [
      'Cobertura abaixo da referência',
      'Tendência de queda',
      'Atualização de dados',
    ],
  },
}
