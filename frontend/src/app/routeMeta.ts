import { useMatches } from 'react-router'

import { useBreadcrumbExtra } from '@/stores/breadcrumbStore'
import type { Permission } from '@/types/auth'

/** Metadados que cada rota declara em `handle` (itens 4, 82, 94). */
export interface RouteMeta {
  title: string
  description?: string
  /** Rótulo no breadcrumb; cai no título quando ausente. */
  breadcrumb?: string
  /**
   * Para onde o crumb aponta, quando não é a própria rota.
   *
   * Numa tela de detalhe (`/municipios/:id`) o crumb se chama "Municípios" mas
   * o caminho casado é o do item — sem isto ele apontaria para a página onde o
   * usuário já está, e clicar não fazia nada.
   */
  breadcrumbTo?: string
  /** Rótulo da aba do navegador; cai no breadcrumb e depois no título. */
  documentTitle?: string
  /**
   * A tela se comporta como shell: altura da janela, rolagem por dentro.
   *
   * O padrão é o oposto — a página cresce com o conteúdo e quem rola é a área
   * principal. É o certo para quase tudo aqui, e travar a altura de todas
   * quebrava as longas: conteúdo mais alto que um contêiner de altura fixa
   * transborda, e o transbordo não respeita o recuo do rodapé, escondendo o
   * fim da lista atrás do menu.
   *
   * O Assistente precisa do contrário: campo de pergunta e controles parados,
   * com só a conversa rolando. Quem precisa disso declara aqui, e a exceção
   * fica visível na definição da rota em vez de escondida num CSS global.
   */
  telaCheia?: boolean
  permission?: Permission
}

export interface Crumb {
  label: string
  to: string
}

interface MatchWithHandle {
  pathname: string
  handle?: unknown
}

function metaOf(match: MatchWithHandle): RouteMeta | null {
  const handle = match.handle
  if (handle && typeof handle === 'object' && 'title' in handle) return handle as RouteMeta
  return null
}

/**
 * Título e trilha da página corrente, lidos das rotas.
 *
 * O Header não sabe nada sobre páginas específicas: quem declara o próprio
 * título é a rota, então adicionar uma tela não exige tocar no cabeçalho.
 */
export function useRouteMeta(): {
  meta: RouteMeta | null
  crumbs: Crumb[]
  title: string
  breadcrumbExtra: string | null
} {
  const matches = useMatches() as MatchWithHandle[]
  const extra = useBreadcrumbExtra()

  const withMeta = matches
    .map((match) => ({ match, meta: metaOf(match) }))
    .filter((entry): entry is { match: MatchWithHandle; meta: RouteMeta } => entry.meta !== null)

  /*
   * A trilha sai de TODAS as rotas casadas que declaram meta — inclusive as
   * intermediárias.
   *
   * Uma rota-pai como `/iris` é casada junto com a filha, então declarando
   * meta nela a trilha passa a dizer `Dashboard › Assistente › Histórico` em vez
   * de pular o meio do caminho.
   *
   * O `dedupe` é o par necessário disso: numa rota `index` o pai e o filho
   * descrevem o MESMO lugar, e sem ele a trilha repetiria "Assistente ›
   * Assistente".
   *
   * Compara destino E rótulo porque comparar só o destino não bastou — medido:
   * em `/iris` os dois crumbs saíam idênticos na tela e ainda assim
   * passavam pelo filtro, o que quer dizer que os `pathname` casados diferem em
   * algo que não aparece. Dois crumbs CONSECUTIVOS com o mesmo nome são sempre
   * redundantes: dentro de um mesmo galho, isso só acontece quando um é o grupo
   * do outro. Telas homônimas em galhos diferentes nunca ficam lado a lado.
   */
  const crumbs: Crumb[] = withMeta
    .map(({ match, meta }) => ({
      label: meta.breadcrumb ?? meta.title,
      to: meta.breadcrumbTo ?? match.pathname,
    }))
    .filter((crumb, indice, lista) => {
      const anterior = lista[indice - 1]
      if (!anterior) return true
      return anterior.to !== crumb.to && anterior.label !== crumb.label
    })

  /*
   * A Dashboard NÃO é prefixada aqui.
   *
   * Ela era, e o efeito colateral é que toda tela passava a ter dois níveis —
   * inclusive as dezesseis que não têm tela nenhuma dentro. A trilha então
   * aparecia em todo lugar dizendo `Dashboard › X`, que não informa nada: já se
   * sabe que se está dentro da aplicação, e o botão voltar já resolve a subida.
   *
   * Sem o prefixo, o comprimento da lista passa a significar o que parece
   * significar: `1` é tela solta, `2` ou mais é hierarquia de verdade
   * (`Municípios › Campinas`, `Assistente › Histórico`). É esse número que o
   * `PageHeader` usa para decidir se desenha a trilha.
   */

  if (extra) {
    crumbs.push({ label: extra, to: matches.at(-1)?.pathname ?? '' })
  }

  const meta = withMeta.at(-1)?.meta ?? null
  return { meta, crumbs, title: extra ?? meta?.title ?? 'HPVISION', breadcrumbExtra: extra }
}
