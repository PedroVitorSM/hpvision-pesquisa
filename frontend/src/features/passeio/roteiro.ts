import type { Permission } from '@/types/auth'

/**
 * O roteiro do passeio da Nira (decisão 021): o que ela mostra, em que ordem e o que diz.
 *
 * Só conteúdo. Cada parada aponta para um `data-passeio="<alvo>"` na tela; a parada sem alvo
 * vira balão centralizado. Botão fechado só é iluminado, nunca aberto: a fala conta o que há
 * dentro. Mudou o roteiro de forma grande? Suba a versão para oferecer o passeio de novo.
 */
export type Layout = 'desktop' | 'celular'

export interface Parada {
  id: string
  /** Tela da parada; se a pessoa estiver em outra, o passeio navega até ela. */
  rota?: string
  /** Valor de `data-passeio` do que será iluminado. */
  alvo?: string
  titulo: string
  texto: string
  /** Sem a permissão, a parada some (regra 05: o que não se pode ver não é desenhado). */
  permissao?: Permission
  /** Quando o alvo só existe num dos layouts. */
  layout?: Layout
}

export const VERSAO_DO_PASSEIO = 'v1'

export const PARADAS: readonly Parada[] = [
  {
    id: 'boas-vindas',
    rota: '/dashboard',
    titulo: 'Oi, eu sou a Nira',
    texto:
      'Em uns 2 minutos eu te mostro onde fica cada coisa. Use as setas do teclado ou os botões aqui embaixo.',
  },
  {
    id: 'menu',
    alvo: 'menu',
    layout: 'desktop',
    titulo: 'O menu',
    texto: 'Cada ícone é uma seção do site. Passe o mouse em cima para ver o nome.',
  },
  {
    id: 'menu-celular',
    alvo: 'menu',
    layout: 'celular',
    titulo: 'O menu',
    texto: 'Toque aqui para abrir o menu com todas as seções do site.',
  },
  {
    id: 'filtros',
    alvo: 'filtros',
    titulo: 'Os filtros',
    texto:
      'Aqui ficam período, faixa etária, sexo e dose. O que você escolher vale para todas as telas.',
  },
  {
    id: 'busca',
    alvo: 'busca',
    titulo: 'A busca',
    texto: 'Digite o nome de um município ou de uma tela e vá direto para ela.',
  },
  {
    id: 'dashboard',
    rota: '/dashboard',
    alvo: 'dashboard-indicadores',
    permissao: 'dashboard.ver',
    titulo: 'A Dashboard',
    texto:
      'O resumo do recorte: quantos faltam vacinar, o esquema completo, as doses aplicadas e as unidades ativas.',
  },
  {
    id: 'mapa',
    rota: '/mapa',
    alvo: 'mapa',
    permissao: 'mapa.ver',
    titulo: 'O mapa',
    texto:
      'O Brasil por estado. Onde falta dado, a área fica hachurada: falta de dado nunca vira zero.',
  },
  {
    id: 'quem-chamar',
    rota: '/municipios',
    alvo: 'quem-chamar',
    permissao: 'municipios.ver',
    titulo: 'Do dado à ação',
    texto:
      'Cada município tem sua ficha. A Lista de quem chamar mostra quantos faltam vacinar e as unidades que vacinam lá.',
  },
  {
    id: 'predicao',
    rota: '/predicoes',
    alvo: 'predicao',
    permissao: 'predicoes.ver',
    titulo: 'A predição',
    texto:
      'Aqui o modelo estima o que vem. O previsto aparece tracejado, separado do que foi medido.',
  },
  {
    id: 'relatorios',
    rota: '/relatorios',
    alvo: 'relatorios',
    permissao: 'relatorios.gerar',
    titulo: 'Relatórios',
    texto: 'Aqui você baixa e imprime os dados e os relatórios gerados nas telas.',
  },
  {
    id: 'nira',
    alvo: 'nira',
    permissao: 'assistente.usar',
    titulo: 'Eu fico aqui',
    texto:
      'Quando tiver dúvida, me chame por esta aba. Eu leio os números do seu recorte com você.',
  },
  {
    id: 'fim',
    alvo: 'conta',
    titulo: 'Pronto!',
    texto:
      'Para refazer o passeio, abra o menu da sua conta. Agora experimente: abra os filtros e mude o período.',
  },
]

/** As paradas que esta pessoa vê, neste layout. */
export function paradasPara(can: (p: Permission) => boolean, layout: Layout): Parada[] {
  return PARADAS.filter(
    (p) => (!p.permissao || can(p.permissao)) && (!p.layout || p.layout === layout),
  )
}
