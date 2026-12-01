import type { QueryClient } from '@tanstack/react-query'

import {
  adminService,
  alertService,
  anomalyService,
  campaignService,
  cohortService,
  coverageService,
  dashboardService,
  dataService,
  doseService,
  healthUnitService,
  mapService,
  modelService,
  municipalityService,
  predictionService,
  reportService,
  riskService,
  scenarioService,
} from '@/services'
import { queryKeys } from '@/services/queryKeys'
import { ROLE_PERMISSIONS } from '@/constants/permissions'
import type { MunicipalityListParams } from '@/services'
import type { Role } from '@/types/auth'
import type { GlobalFilters } from '@/stores/filterStore'
import type { Permission } from '@/types/auth'

const pode = (role: Role, permission: Permission) => ROLE_PERMISSIONS[role].includes(permission)

/** O primeiro estado da lista de municípios, espelhando `MunicipalitiesPage`. */
const LISTA_INICIAL: MunicipalityListParams = {
  search: '',
  sort: 'menor-cobertura',
  page: 1,
  pageSize: 20,
}

/**
 * Enche o cache com os dados de todas as telas, enquanto o navegador está
 * ocioso.
 *
 * O problema que isto resolve: cada tela só buscava seus dados quando o
 * usuário chegava nela, então **toda** navegação passava pela cobertura de
 * carregamento — inclusive voltar a uma tela já visitada. Com o cache quente,
 * a maioria das trocas encontra o dado pronto e acontece sem intervalo.
 *
 * Roda uma vez por sessão, depois que a aplicação já está interativa, e em
 * lotes: disparar dezoito requisições no mesmo quadro competiria com a tela
 * que o usuário está de fato olhando. As telas do fluxo principal vêm no
 * primeiro lote justamente por serem as mais prováveis.
 *
 * `prefetchQuery` não repete o que já está fresco no cache, então isto não
 * duplica o trabalho da tela que já carregou.
 */
export function warmupCache(queryClient: QueryClient, filters: GlobalFilters, role: Role): void {
  /*
   * Telas que o papel não pode abrir não são aquecidas: além do desperdício, a
   * busca devolveria 403 e sujaria o cache com um erro que a interface trataria
   * como falha real quando a pessoa chegasse na tela.
   */
  const lotes: (() => Promise<unknown>)[][] = [
    // Fluxo principal — o que o usuário abre primeiro (item 100).
    [
      () =>
        queryClient.prefetchQuery({
          queryKey: queryKeys.dashboard(filters),
          queryFn: () => dashboardService.summary(filters),
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: queryKeys.map(filters, 'cobertura-atual'),
          queryFn: () => mapService.values(filters, 'cobertura-atual'),
        }),
      /* Os MESMOS parâmetros que a tela usa ao abrir: a chave de cache inclui
         busca, ordem, página e tamanho, então aquecer com `{}` gerava uma
         entrada que a tela nunca consultava — e ela buscava tudo de novo. */
      () =>
        queryClient.prefetchQuery({
          queryKey: queryKeys.municipalities(filters, LISTA_INICIAL),
          queryFn: () => municipalityService.list(filters, LISTA_INICIAL),
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: queryKeys.predictions(filters, 3),
          queryFn: () => predictionService.result(filters, 3),
        }),
    ],
    // Inteligência e cobertura.
    [
      () =>
        queryClient.prefetchQuery({
          queryKey: queryKeys.risk(filters),
          queryFn: () => riskService.distribution(filters),
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: queryKeys.coverage(filters),
          queryFn: () => coverageService.overview(filters),
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: queryKeys.alerts(),
          queryFn: () => alertService.list(),
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: queryKeys.campaigns(),
          queryFn: () => campaignService.list(),
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: queryKeys.scenarios(),
          queryFn: () => scenarioService.overview(),
        }),
      ...(pode(role, 'dados.ver')
        ? [
            () =>
              queryClient.prefetchQuery({
                queryKey: queryKeys.anomalies(),
                queryFn: () => anomalyService.overview(),
              }),
          ]
        : []),
    ],
    // Módulos e áreas de apoio.
    [
      () =>
        queryClient.prefetchQuery({
          queryKey: queryKeys.cohorts(filters),
          queryFn: () => cohortService.overview(filters),
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: queryKeys.doses(filters),
          queryFn: () => doseService.overview(filters),
        }),
      () =>
        queryClient.prefetchQuery({
          queryKey: queryKeys.healthUnits(filters),
          queryFn: () => healthUnitService.overview(filters),
        }),
      ...(pode(role, 'dados.ver')
        ? [
            () =>
              queryClient.prefetchQuery({
                queryKey: queryKeys.dataSources(),
                queryFn: () => dataService.sources(),
              }),
            () =>
              queryClient.prefetchQuery({
                queryKey: queryKeys.dataQuality(),
                queryFn: () => dataService.quality(),
              }),
          ]
        : []),
      ...(pode(role, 'modelos.ver')
        ? [
            () =>
              queryClient.prefetchQuery({
                queryKey: queryKeys.model(),
                queryFn: () => modelService.active(),
              }),
          ]
        : []),
      ...(pode(role, 'modelos.experimentos.ver')
        ? [
            () =>
              queryClient.prefetchQuery({
                queryKey: queryKeys.experiments(),
                queryFn: () => modelService.experiments(),
              }),
          ]
        : []),
      ...(pode(role, 'relatorios.gerar')
        ? [
            () =>
              queryClient.prefetchQuery({
                queryKey: queryKeys.reports(),
                queryFn: () => reportService.list(),
              }),
          ]
        : []),
      ...(pode(role, 'admin.usuarios')
        ? [
            () =>
              queryClient.prefetchQuery({
                queryKey: queryKeys.users(),
                queryFn: () => adminService.users(),
              }),
          ]
        : []),
      ...(pode(role, 'admin.auditoria')
        ? [
            () =>
              queryClient.prefetchQuery({
                queryKey: queryKeys.audit({}),
                queryFn: () => adminService.audit({}),
              }),
          ]
        : []),
      ...(pode(role, 'admin.sistema')
        ? [
            () =>
              queryClient.prefetchQuery({
                queryKey: queryKeys.system(),
                queryFn: () => adminService.system(),
              }),
          ]
        : []),
    ],
  ]

  const ocioso = (fn: () => void) => {
    if (typeof window === 'undefined') return
    if ('requestIdleCallback' in window) window.requestIdleCallback(fn, { timeout: 2500 })
    else globalThis.setTimeout(fn, 400)
  }

  const rodar = (indice: number) => {
    const lote = lotes[indice]
    if (!lote) return
    // Falha aqui não é erro de tela: a consulta será refeita quando o usuário
    // realmente entrar. Por isso o `catch` silencioso.
    void Promise.allSettled(lote.map((tarefa) => tarefa())).then(() =>
      ocioso(() => rodar(indice + 1)),
    )
  }

  ocioso(() => rodar(0))
}
