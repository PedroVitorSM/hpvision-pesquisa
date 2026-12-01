export const landingPage = () =>
  import('@/app/pages/LandingPage').then((m) => ({ Component: m.LandingPage }))
export const dashboardPage = () =>
  import('@/features/dashboard/pages/DashboardPage').then((m) => ({ Component: m.DashboardPage }))
export const mapPage = () =>
  import('@/features/map/pages/MapPage').then((m) => ({ Component: m.MapPage }))
export const municipalitiesPage = () =>
  import('@/features/municipalities/pages/MunicipalitiesPage').then((m) => ({
    Component: m.MunicipalitiesPage,
  }))
export const quemChamarPage = () =>
  import('@/features/municipalities/pages/QuemChamarPage').then((m) => ({
    Component: m.QuemChamarPage,
  }))
export const municipalityDetailPage = () =>
  import('@/features/municipalities/pages/MunicipalityDetailPage').then((m) => ({
    Component: m.MunicipalityDetailPage,
  }))

export const coveragePage = () =>
  import('@/features/vaccination/pages/VaccinationCoveragePage').then((m) => ({
    Component: m.VaccinationCoveragePage,
  }))
export const cohortsPage = () =>
  import('@/features/cohorts/pages/CohortsPage').then((m) => ({ Component: m.CohortsPage }))
export const dosesPage = () =>
  import('@/features/doses/pages/DosesPage').then((m) => ({ Component: m.DosesPage }))
export const healthUnitsPage = () =>
  import('@/features/units/pages/HealthUnitsPage').then((m) => ({ Component: m.HealthUnitsPage }))
export const campoPage = () =>
  import('@/features/campo/pages/CampoPage').then((m) => ({ Component: m.CampoPage }))
export const scenariosPage = () =>
  import('@/features/scenarios/pages/ScenariosPage').then((m) => ({ Component: m.ScenariosPage }))
export const anomaliesPage = () =>
  import('@/features/anomalies/pages/AnomaliesPage').then((m) => ({ Component: m.AnomaliesPage }))
export const methodologyPage = () =>
  import('@/features/methodology/pages/MethodologyPage').then((m) => ({
    Component: m.MethodologyPage,
  }))
export const predictionsPage = () =>
  import('@/features/predictions/pages/PredictionsPage').then((m) => ({
    Component: m.PredictionsPage,
  }))
export const riskPage = () =>
  import('@/features/risk/pages/RiskPage').then((m) => ({ Component: m.RiskPage }))
export const alertsPage = () =>
  import('@/features/alerts/pages/AlertsPage').then((m) => ({ Component: m.AlertsPage }))
export const campaignsPage = () =>
  import('@/features/campaigns/pages/CampaignsPage').then((m) => ({ Component: m.CampaignsPage }))
export const comparisonPage = () =>
  import('@/features/comparison/pages/ComparisonPage').then((m) => ({
    Component: m.ComparisonPage,
  }))
export const reportsPage = () =>
  import('@/features/reports/pages/ReportsPage').then((m) => ({ Component: m.ReportsPage }))
export const dataSourcesPage = () =>
  import('@/features/data-quality/pages/DataSourcesPage').then((m) => ({
    Component: m.DataSourcesPage,
  }))
export const dataQualityPage = () =>
  import('@/features/data-quality/pages/DataQualityPage').then((m) => ({
    Component: m.DataQualityPage,
  }))
export const modelPage = () =>
  import('@/features/models/pages/ModelPage').then((m) => ({ Component: m.ModelPage }))
export const experimentsPage = () =>
  import('@/features/models/pages/ExperimentsPage').then((m) => ({ Component: m.ExperimentsPage }))
export const usersPage = () =>
  import('@/features/users/pages/UsersPage').then((m) => ({ Component: m.UsersPage }))
export const auditPage = () =>
  import('@/features/audit/pages/AuditPage').then((m) => ({ Component: m.AuditPage }))
export const systemPage = () =>
  import('@/features/users/pages/SystemPage').then((m) => ({ Component: m.SystemPage }))
export const profilePage = () =>
  import('@/features/settings/pages/ProfilePage').then((m) => ({ Component: m.ProfilePage }))
export const settingsPage = () =>
  import('@/features/settings/pages/SettingsPage').then((m) => ({ Component: m.SettingsPage }))

export const LAZY_ROUTES = [
  dashboardPage,
  municipalitiesPage,
  municipalityDetailPage,
  mapPage,
  coveragePage,
  predictionsPage,
  riskPage,
  alertsPage,
  campaignsPage,
  cohortsPage,
  dosesPage,
  healthUnitsPage,
  scenariosPage,
  anomaliesPage,
  methodologyPage,
]

/**
 * Baixa os pedaços de código das telas pesadas quando o navegador está ocioso.
 *
 * Sem isto, cada primeira visita a uma tela dessas deixa a área de conteúdo em
 * branco enquanto o arquivo chega. Como o carregamento acontece depois que a
 * aplicação já está interativa, nada disso concorre com o primeiro desenho.
 */
export function prefetchRoutes(): void {
  const run = () => {
    for (const load of LAZY_ROUTES) void load().catch(() => undefined)
  }

  if (typeof window === 'undefined') return

  const idle = (window as Window & typeof globalThis).requestIdleCallback
  if (typeof idle === 'function') idle(run, { timeout: 4000 })
  else setTimeout(run, 2000)
}
