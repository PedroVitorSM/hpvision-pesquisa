import {
  Activity,
  BarChart3,
  Building2,
  ClipboardList,
  Database,
  FileText,
  BookOpen,
  CalendarRange,
  FlaskConical,
  GitBranch,
  GitCompare,
  Hospital,
  Layers,
  LayoutDashboard,
  Map,
  Megaphone,
  Radar,
  ScrollText,
  ServerCog,
  ShieldAlert,
  SlidersHorizontal,
  Syringe,
  TrendingUp,
  TriangleAlert,
  Users,
} from 'lucide-react'
import type { ComponentType } from 'react'

import { SparkIcon } from '@/components/ai/SparkIcon'
import { permissionsForRole } from '@/constants/permissions'
import type { Permission, Role } from '@/types/auth'

export interface NavItem {
  label: string
  to: string
  icon: ComponentType<{ className?: string }>
  permission: Permission
  /** Sinônimos que a busca global também aceita (itens 66, 67). */
  keywords?: string[]
  /** Uma linha dizendo o que a tela resolve — usada no seletor de módulos. */
  hint?: string
  /**
   * Rótulo curto, só para a barra de navegação.
   *
   * A barra é uma linha, e nela o nome disputa espaço com todos os outros; o
   * grid de módulos, a busca global e o leitor de tela continuam recebendo o
   * `label` inteiro, onde não há disputa.
   *
   * Medido: com os nomes completos, a fileira dos cinco fixos pedia 1084px, e
   * abaixo de 1280 a barra caía para só-ícones — num monitor de 1024 a
   * navegação inteira ficava sem nome. Com o rótulo curto ela pede 671px e cabe
   * já em 768. A economia veio de "Mapa Epidemiológico" e "Assistente
   * HPVISION", que na barra não precisam se apresentar por extenso.
   */
  curto?: string
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

/**
 * Navegação declarativa (item 3).
 *
 * Fonte única: a Sidebar renderiza a partir daqui, e a paleta de comandos
 * indexa a mesma lista — então uma página nova aparece nos dois lugares de uma
 * vez, com a mesma regra de permissão.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Visão geral',
    items: [
      {
        label: 'Dashboard',
        to: '/dashboard',
        icon: LayoutDashboard,
        permission: 'dashboard.ver',
        keywords: ['início', 'visão geral', 'indicadores'],
        hint: 'Panorama sob os filtros ativos. Dados: microdado RNDS/PNI (2023+), TabNet (até 2022), IBGE.',
      },
      {
        label: 'Mapa Epidemiológico',
        to: '/mapa',
        curto: 'Mapa',
        icon: Map,
        permission: 'mapa.ver',
        keywords: ['território', 'coroplético', 'geografia'],
        hint: 'Distribuição territorial de cobertura, predição e risco.',
      },
      {
        label: 'Cobertura Vacinal',
        to: '/cobertura-vacinal',
        icon: Syringe,
        permission: 'cobertura.ver',
        keywords: ['dose', 'imunização'],
        hint: 'Cobertura por dose, faixa etária, sexo e território. Dados: RNDS/PNI e IBGE.',
      },
      {
        label: 'Municípios',
        to: '/municipios',
        curto: 'Municípios',
        icon: Building2,
        permission: 'municipios.ver',
        keywords: ['cidades', 'territórios'],
        hint: 'Lista completa, com busca, ordenação e comparação.',
      },
      {
        label: 'Coortes',
        to: '/coortes',
        icon: CalendarRange,
        permission: 'cobertura.ver',
        keywords: ['nascimento', 'faixa etária', 'calendário'],
        hint: 'Cobertura por ano de nascimento no calendário de HPV.',
      },
      {
        label: 'Doses e Esquema',
        to: '/doses',
        icon: Layers,
        permission: 'cobertura.ver',
        keywords: ['abandono', 'primeira dose', 'segunda dose', 'esquema completo'],
        hint: 'Primeira dose, esquema completo e abandono entre as duas.',
      },
      {
        label: 'Unidades de Saúde',
        to: '/unidades',
        icon: Hospital,
        permission: 'cobertura.ver',
        keywords: ['ubs', 'posto', 'rede', 'sala de vacina'],
        hint: 'Unidades que aplicaram dose no ano (microdado RNDS/PNI) e as que pararam.',
      },
      {
        label: 'Campo',
        to: '/campo',
        icon: ClipboardList,
        permission: 'cobertura.ver',
        keywords: ['visita', 'escola', 'mutirão', 'pesquisa de campo', 'busca ativa', 'motivos'],
        hint: 'O que as equipes registram em campo (app HPVISION) e por que as pessoas não vacinam.',
      },
      {
        label: 'Comparações',
        to: '/comparar',
        icon: GitCompare,
        permission: 'comparacao.ver',
        keywords: ['comparar', 'confronto'],
        hint: 'Municípios lado a lado no mesmo recorte.',
      },
    ],
  },
  {
    label: 'Inteligência',
    items: [
      {
        label: 'Predições',
        to: '/predicoes',
        curto: 'Predições',
        icon: TrendingUp,
        permission: 'predicoes.ver',
        keywords: ['previsão', 'estimativa', 'modelo'],
        hint: 'Estimativas do modelo para os próximos períodos.',
      },
      {
        label: 'Análise de Risco',
        to: '/risco',
        curto: 'Risco',
        icon: ShieldAlert,
        permission: 'risco.ver',
        keywords: ['classificação', 'crítico'],
        hint: 'Classificação do território em escala ordenada.',
      },
      {
        label: 'Alertas',
        to: '/alertas',
        icon: TriangleAlert,
        permission: 'alertas.ver',
        keywords: ['avisos', 'severidade', 'notificações'],
        hint: 'Avisos registrados na plataforma; reconheça ou resolva cada um.',
      },
      {
        label: 'Cenários',
        to: '/cenarios',
        icon: GitBranch,
        permission: 'predicoes.ver',
        keywords: ['simulação', 'projeção', 'e se'],
        hint: 'Projeção sob diferentes intensidades de campanha.',
      },
      {
        label: 'Anomalias',
        to: '/anomalias',
        icon: Radar,
        permission: 'dados.ver',
        keywords: ['atípico', 'duplicidade', 'inconsistência'],
        hint: 'Registros atípicos que pedem conferência humana.',
      },
      {
        label: 'Campanhas',
        to: '/campanhas',
        icon: Megaphone,
        permission: 'campanhas.ver',
        keywords: ['mutirão', 'vacinação'],
        hint: 'Ações de vacinação por município e período.',
      },
    ],
  },
  {
    label: 'Ciência e dados',
    items: [
      {
        label: 'Fontes de Dados',
        to: '/dados/fontes',
        icon: Database,
        permission: 'dados.ver',
        keywords: ['origem', 'bases'],
        hint: 'Bases de origem, data de posição e o link oficial para conferir cada número.',
      },
      {
        label: 'Qualidade dos Dados',
        to: '/dados/qualidade',
        icon: Activity,
        permission: 'dados.ver',
        keywords: ['inconsistência', 'duplicados'],
        hint: 'Onde os registros apresentam inconsistência.',
      },
      {
        label: 'Modelo Preditivo',
        to: '/modelos',
        icon: BarChart3,
        permission: 'modelos.ver',
        keywords: ['versão', 'treinamento'],
        hint: 'Versão em uso, treinamento e métricas declaradas.',
      },
      {
        label: 'Experimentos',
        to: '/modelos/experimentos',
        icon: FlaskConical,
        permission: 'modelos.experimentos.ver',
        keywords: ['ensaios', 'métricas'],
        hint: 'Execuções do modelo e seus resultados.',
      },
      {
        label: 'Metodologia',
        to: '/metodologia',
        icon: BookOpen,
        permission: 'dados.ver',
        keywords: ['glossário', 'definições', 'como é calculado', 'limitações'],
        hint: 'Como cada indicador é calculado e onde ele para.',
      },
      {
        label: 'Relatórios',
        to: '/relatorios',
        icon: FileText,
        permission: 'relatorios.gerar',
        keywords: ['pdf', 'exportar', 'xlsx'],
        hint: 'Relatórios gerados nas telas e dados do HPV para baixar em Excel ou imprimir.',
      },
    ],
  },
  {
    label: 'Gestão',
    items: [
      {
        label: 'Usuários',
        to: '/admin/usuarios',
        icon: Users,
        permission: 'admin.usuarios',
        keywords: ['perfis', 'acessos'],
        hint: 'Contas, perfis de acesso e situação.',
      },
      {
        label: 'Auditoria',
        to: '/admin/auditoria',
        icon: ScrollText,
        permission: 'admin.auditoria',
        keywords: ['log', 'registro'],
        hint: 'Registro de quem fez o quê, quando e de onde.',
      },
      {
        label: 'Sistema',
        to: '/admin/sistema',
        icon: ServerCog,
        permission: 'admin.sistema',
        keywords: ['status', 'api', 'sincronização'],
        hint: 'Estado dos componentes e sincronizações.',
      },
    ],
  },
]

/**
 * Conta e preferências.
 *
 * Não aparecem no menu lateral: o mesmo destino já está no menu do avatar, no
 * cabeçalho, e repetir o item em dois lugares só torna a lateral mais longa.
 * Continuam listados aqui para que a busca global (Ctrl+K) os encontre.
 */
export const NAV_ACCOUNT: NavItem[] = [
  {
    label: 'Nira',
    to: '/iris',
    curto: 'Nira',
    icon: SparkIcon,
    permission: 'assistente.usar',
    keywords: ['iris', 'nira', 'ia', 'chat', 'pergunta', 'assistente', 'deusa'],
    hint: 'Mensageira de inteligência epidemiológica e leitura de indicadores.',
  },
  {
    label: 'Configurações',
    to: '/configuracoes',
    icon: SlidersHorizontal,
    permission: 'dashboard.ver',
    keywords: ['preferências', 'tema', 'ajustes'],
    hint: 'Aparência, densidade, tela inicial e alertas.',
  },
  {
    label: 'Perfil',
    to: '/perfil',
    icon: ClipboardList,
    permission: 'dashboard.ver',
    keywords: ['conta', 'usuário', 'meus dados'],
    hint: 'Seus dados, acessos e segurança.',
  },
]

/**
 * Os cinco que ficam fixos na barra flutuante.
 *
 * Um de cada natureza — visão geral, território, entidade, inteligência e a
 * IA —, que é o fluxo principal do documento (item 100). O resto vive atrás do
 * "+": deixar tudo à mão é o mesmo que não destacar nada.
 */
export const NAV_PINNED: NavItem[] = ['/dashboard', '/mapa', '/municipios', '/predicoes', '/risco']
  .map((to) => NAV_GROUPS.flatMap((group) => group.items).find((item) => item.to === to))
  .filter((item): item is NavItem => item !== undefined)

export const ALL_NAV_ITEMS: NavItem[] = [
  ...NAV_GROUPS.flatMap((group) => group.items),
  ...NAV_ACCOUNT,
]

/**
 * Telas unificadas: cada seção é UMA entrada no menu lateral e as telas que ela
 * reúne viram abas dentro dela. As rotas continuam as mesmas, então links e
 * favoritos antigos seguem funcionando; só o menu ficou curto.
 */
export interface NavSecao {
  label: string
  icon: NavItem['icon']
  hint: string
  rotas: string[]
}

export const NAV_SECOES: NavSecao[] = [
  {
    label: 'Dashboard',
    icon: LayoutDashboard,
    hint: 'Panorama da cobertura sob os filtros ativos.',
    rotas: ['/dashboard'],
  },
  {
    label: 'Cobertura',
    icon: Syringe,
    hint: 'Cobertura por dose, território, esquema e coorte.',
    rotas: ['/cobertura-vacinal', '/mapa', '/doses', '/coortes'],
  },
  {
    label: 'Territórios',
    icon: Building2,
    hint: 'Municípios, unidades de saúde, comparações e campanhas.',
    rotas: ['/municipios', '/unidades', '/comparar', '/campanhas'],
  },
  {
    label: 'Previsões e risco',
    icon: TrendingUp,
    hint: 'Predições, classificação de risco, cenários e anomalias.',
    rotas: ['/predicoes', '/risco', '/cenarios', '/anomalias'],
  },
  {
    label: 'Dados e modelos',
    icon: Database,
    hint: 'Fontes, qualidade, modelo preditivo, experimentos e metodologia.',
    rotas: [
      '/dados/fontes',
      '/dados/qualidade',
      '/modelos',
      '/modelos/experimentos',
      '/metodologia',
    ],
  },
  {
    label: 'Relatórios',
    icon: FileText,
    hint: 'Relatórios gerados e dados do HPV para baixar em Excel ou imprimir.',
    rotas: ['/relatorios'],
  },
  {
    label: 'Administração',
    icon: ServerCog,
    hint: 'Usuários, auditoria e estado do sistema.',
    rotas: ['/admin/usuarios', '/admin/auditoria', '/admin/sistema'],
  },
]

/** As telas da seção que o papel alcança, na ordem das abas. */
export function abasDaSecao(secao: NavSecao, can: (permissao: Permission) => boolean): NavItem[] {
  return secao.rotas
    .map((rota) => ALL_NAV_ITEMS.find((item) => item.to === rota))
    .filter((item): item is NavItem => item !== undefined && can(item.permission))
}

/** A seção dona de um caminho; vale o prefixo mais longo (`/modelos/experimentos` antes de `/modelos`). */
export function secaoDaRota(pathname: string): NavSecao | undefined {
  let melhor: { secao: NavSecao; tamanho: number } | undefined
  for (const secao of NAV_SECOES) {
    for (const rota of secao.rotas) {
      const bate = pathname === rota || pathname.startsWith(`${rota}/`)
      if (bate && (!melhor || rota.length > melhor.tamanho))
        melhor = { secao, tamanho: rota.length }
    }
  }
  return melhor?.secao
}

/**
 * Os módulos que um papel alcança de verdade.
 *
 * Sai do cruzamento entre `ROLE_PERMISSIONS` e a permissão declarada em cada
 * item de navegação — as duas fontes que já governam o que aparece na barra
 * lateral e o que a rota direta libera. Não é prosa escrita à mão sobre o que
 * cada papel "faz": é a lista do que ele efetivamente abre, e ela muda sozinha
 * quando uma permissão muda.
 *
 * Serve à tela de escolha de cargo (quem está decidindo precisa saber o que vai
 * poder ver) e ao resumo de permissões na administração.
 */
export function modulosDoPapel(papel: Role): string[] {
  const permitidas = new Set(permissionsForRole(papel))
  /*
   * Itens, e não grupos.
   *
   * Por grupo, pesquisador e analista saíam com a mesma lista — os dois
   * alcançam "Ciência e dados", e a diferença entre eles mora DENTRO do grupo.
   * Uma lista que não distingue os papéis não ajuda quem está escolhendo entre
   * eles, que é exatamente o momento em que ela é lida.
   *
   * `curto` quando existe: é o rótulo que a navegação já usa quando falta
   * espaço, e aqui o espaço também falta.
   */
  return NAV_GROUPS.flatMap((grupo) =>
    grupo.items
      .filter((item) => permitidas.has(item.permission))
      .map((item) => item.curto ?? item.label),
  )
}

/**
 * O que ESTE papel abre e o papel base não abre.
 *
 * A lista completa de `modulosDoPapel` serve à administração, que precisa ver
 * o alcance inteiro. Não serve ao cartão de escolha de cargo: os quatro papéis
 * começam com Dashboard, Mapa e Cobertura, e vinte itens iguais nas primeiras
 * posições não ajudam ninguém a decidir entre eles — a diferença mora no fim
 * da lista, onde o olho não chega.
 *
 * Aqui a resposta é o acréscimo sobre `visualizador`, que é o piso do sistema.
 * Para o próprio visualizador não há acréscimo, e a resposta passa a ser o que
 * ele alcança — que é a informação certa para ele.
 */
const TODOS_OS_PAPEIS: Role[] = ['administrador', 'pesquisador', 'analista', 'visualizador']

export function destaquesDoPapel(papel: Role): string[] {
  const base = new Set(modulosDoPapel('visualizador'))
  const meus = modulosDoPapel(papel)
  const acrescimo = meus.filter((modulo) => !base.has(modulo))
  const lista = acrescimo.length ? acrescimo : meus

  /*
   * Do mais exclusivo para o mais comum.
   *
   * Em ordem de navegação, o que distingue o administrador — Usuários,
   * Auditoria, Sistema — cai no fim da lista, e qualquer corte para caber no
   * cartão apaga justamente isso: administrador e pesquisador apareciam com os
   * mesmos seis primeiros itens.
   *
   * Contando quantos papéis alcançam cada módulo, o que é de poucos vem antes.
   * O corte passa a remover o que os papéis têm em comum, que é o que menos
   * informa quem está decidindo entre eles.
   */
  /* Objeto e não `Map`: este arquivo importa o ícone `Map` do lucide, e o nome
     do construtor está sombreado aqui dentro. */
  const alcance: Record<string, number> = {}
  for (const outro of TODOS_OS_PAPEIS) {
    for (const modulo of modulosDoPapel(outro)) {
      alcance[modulo] = (alcance[modulo] ?? 0) + 1
    }
  }
  return [...lista].sort((a, b) => (alcance[a] ?? 0) - (alcance[b] ?? 0))
}
