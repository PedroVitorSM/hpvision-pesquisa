import { Navigate, createBrowserRouter, useLocation } from 'react-router'

import { AppLayout } from '@/components/layout/AppLayout'
import { RootLayout } from '@/app/RootLayout'
import { EntradaNoApp } from '@/app/pages/EntradaNoApp'
import { RequireAuth } from '@/app/guards/RequireAuth'
import { PublicRouteGuard } from '@/app/guards/PublicRouteGuard'
import { RequirePermission } from '@/app/guards/RequirePermission'
import { ForbiddenPage } from '@/app/pages/ForbiddenPage'
import { NotFoundPage } from '@/app/pages/NotFoundPage'
import { RouteErrorPage } from '@/app/pages/RouteErrorPage'
import { RouteFallback } from '@/app/pages/RouteFallback'
import type { RouteMeta } from '@/app/routeMeta'

import { LoginPage } from '@/features/auth/pages/LoginPage'
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage'
import { CreateAccountPage } from '@/features/auth/pages/CreateAccountPage'
import { VerifyDevicePage } from '@/features/auth/pages/VerifyDevicePage'
import { VerifyEmailPage } from '@/features/auth/pages/VerifyEmailPage'
import { DocumentoIndisponivel } from '@/features/legal/components/DocumentoIndisponivel'
import { PaginaDeFora } from '@/features/legal/components/PaginaDeFora'
import { AssistantPage } from '@/features/assistant/pages/AssistantPage'
import { AssistantHistoryPage } from '@/features/assistant/pages/AssistantHistoryPage'

import {
  alertsPage,
  anomaliesPage,
  auditPage,
  campaignsPage,
  campoPage,
  cohortsPage,
  comparisonPage,
  coveragePage,
  dashboardPage,
  dataQualityPage,
  dataSourcesPage,
  dosesPage,
  experimentsPage,
  healthUnitsPage,
  landingPage,
  mapPage,
  methodologyPage,
  modelPage,
  municipalitiesPage,
  municipalityDetailPage,
  predictionsPage,
  profilePage,
  quemChamarPage,
  reportsPage,
  riskPage,
  scenariosPage,
  settingsPage,
  systemPage,
  usersPage,
} from '@/app/prefetch'

/** Açúcar para manter `handle` tipado nas definições abaixo. */
const meta = (value: RouteMeta): RouteMeta => value

/**
 * Rotas da plataforma (item 83).
 *
 * Cada rota declara em `handle` o próprio título, descrição, rótulo de
 * breadcrumb e permissão exigida — é dessa declaração que vivem o Header
 * (item 4) e o guarda de permissão (item 82). Todas as rotas apontam para telas
 * completas — não há placeholder no sistema.
 */
/** `/assistente/...` vira `/iris/...`, com a busca e a conversa preservadas. */
function ParaAIris() {
  const { pathname, search, hash } = useLocation()
  return <Navigate to={`${pathname.replace(/^\/assistente/, '/iris')}${search}${hash}`} replace />
}

export const router = createBrowserRouter([
  {
    // Raiz de tudo: resolve título da aba e favicon para rota pública e privada.
    element: <RootLayout />,
    // Sem isto, abrir direto uma rota carregada sob demanda mostra tela branca
    // até o pedaço de código chegar.
    HydrateFallback: RouteFallback,
    // Falha ao resolver uma rota renderiza uma tela explicando, e não branco.
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <PublicRouteGuard />,
        children: [
          {
            path: '/',
            lazy: landingPage,
            handle: meta({ title: 'HPVISION', documentTitle: 'Início' }),
          },
          {
            path: '/landing',
            lazy: landingPage,
            handle: meta({ title: 'HPVISION', documentTitle: 'Início' }),
          },
          {
            path: '/inicio',
            lazy: landingPage,
            handle: meta({ title: 'HPVISION', documentTitle: 'Início' }),
          },
          {
            path: '/login',
            element: <LoginPage />,
            handle: meta({ title: 'Acesso', documentTitle: 'Acesso' }),
          },
          {
            path: '/criar-conta',
            element: <CreateAccountPage />,
            handle: meta({ title: 'Criar conta', documentTitle: 'Criar conta' }),
          },
          {
            path: '/esqueci-a-senha',
            element: <ForgotPasswordPage />,
            handle: meta({ title: 'Recuperar acesso', documentTitle: 'Recuperar acesso' }),
          },
          { path: '/forgot-password', element: <Navigate to="/esqueci-a-senha" replace /> },
        ],
      },
      {
        path: '/termos',
        element: <PaginaDeFora para="/termos" antiga={() => <DocumentoIndisponivel titulo="Termos de uso" href="/termos" />} />,
        handle: meta({ title: 'Termos de uso', documentTitle: 'Termos de uso' }),
      },
      {
        path: '/privacidade',
        element: <PaginaDeFora para="/privacidade" antiga={() => <DocumentoIndisponivel titulo="Política de privacidade" href="/privacidade" />} />,
        handle: meta({ title: 'Privacidade', documentTitle: 'Política de privacidade' }),
      },
      {
        path: '/verificar-navegador',
        element: <VerifyDevicePage />,
        handle: meta({ title: 'Liberar navegador', documentTitle: 'Liberar navegador' }),
      },
      {
        path: '/verificar-email',
        element: <VerifyEmailPage />,
        handle: meta({ title: 'Confirmar e-mail', documentTitle: 'Confirmar e-mail' }),
      },
      /* O endereço antigo da Nira (`/assistente`) continua funcionando e leva ao novo, `/iris`. */
      { path: '/assistente', element: <ParaAIris /> },
      { path: '/assistente/*', element: <ParaAIris /> },
      {
        path: '/403',
        element: <ForbiddenPage />,
        handle: meta({ title: 'Acesso restrito', documentTitle: 'Acesso restrito' }),
      },

      {
        element: <RequireAuth />,
        children: [
          /* Quem acabou de entrar (ou abriu o site já logado) passa por aqui e segue para a página inicial escolhida. */
          { path: '/entrada', element: <EntradaNoApp /> },
          {
            element: <AppLayout />,
            children: [
              {
                element: <RequirePermission />,
                children: [
                  {
                    path: '/diagnostico',
                    lazy: () =>
                      import('@/features/dashboard/pages/DiagnosisPage').then((m) => ({
                        Component: m.DiagnosisPage,
                      })),
                    handle: meta({
                      title: 'Diagnóstico territorial',
                      breadcrumb: 'Diagnóstico',
                      documentTitle: 'Diagnóstico territorial',
                      permission: 'risco.ver',
                      description:
                        'Leitura integrada de cobertura vacinal, predições e risco epidemiológico por território.',
                    }),
                  },
                  {
                    path: '/dashboard',
                    lazy: dashboardPage,
                    handle: meta({
                      title: 'Dashboard',
                      breadcrumb: 'Dashboard',
                      documentTitle: 'Dashboard',
                      permission: 'dashboard.ver',
                      description:
                        'Acompanhe a situação da cobertura vacinal, predições e indicadores epidemiológicos.',
                    }),
                  },
                  {
                    path: '/mapa',
                    lazy: mapPage,
                    handle: meta({
                      title: 'Mapa Epidemiológico',
                      breadcrumb: 'Mapa',
                      documentTitle: 'Mapa Epidemiológico',
                      permission: 'mapa.ver',
                      description:
                        'Distribuição territorial dos indicadores de cobertura, predição e risco.',
                    }),
                  },
                  {
                    path: '/cobertura-vacinal',
                    lazy: coveragePage,
                    handle: meta({
                      title: 'Cobertura Vacinal',
                      documentTitle: 'Cobertura Vacinal',
                      permission: 'cobertura.ver',
                      description:
                        'Cobertura por dose, faixa etária, sexo e território, com histórico.',
                    }),
                  },
                  {
                    path: '/coortes',
                    lazy: cohortsPage,
                    handle: meta({
                      title: 'Coortes',
                      documentTitle: 'Coortes',
                      permission: 'cobertura.ver',
                      description:
                        'Cobertura por ano de nascimento, o recorte em que o calendário de HPV é acompanhado.',
                    }),
                  },
                  {
                    path: '/doses',
                    lazy: dosesPage,
                    handle: meta({
                      title: 'Doses e Esquema',
                      documentTitle: 'Doses e Esquema',
                      permission: 'cobertura.ver',
                      description: 'Primeira dose, esquema completo e o abandono entre as duas.',
                    }),
                  },
                  {
                    path: '/unidades',
                    lazy: healthUnitsPage,
                    handle: meta({
                      title: 'Unidades de Saúde',
                      documentTitle: 'Unidades de Saúde',
                      permission: 'cobertura.ver',
                      description:
                        'Rede de pontos de vacinação, doses registradas e unidades sem envio.',
                    }),
                  },
                  {
                    path: '/campo',
                    lazy: campoPage,
                    handle: meta({
                      title: 'Campo',
                      documentTitle: 'Campo',
                      permission: 'cobertura.ver',
                      description:
                        'O que as equipes registram em visitas, escolas e mutirões, ao lado da cobertura oficial.',
                    }),
                  },
                  {
                    path: '/cenarios',
                    lazy: scenariosPage,
                    handle: meta({
                      title: 'Cenários',
                      documentTitle: 'Cenários',
                      permission: 'predicoes.ver',
                      description: 'Projeção da cobertura sob diferentes intensidades de campanha.',
                    }),
                  },
                  {
                    path: '/anomalias',
                    lazy: anomaliesPage,
                    handle: meta({
                      title: 'Anomalias',
                      documentTitle: 'Anomalias',
                      permission: 'dados.ver',
                      description:
                        'Registros atípicos que pedem conferência antes de virarem leitura epidemiológica.',
                    }),
                  },
                  {
                    path: '/metodologia',
                    lazy: methodologyPage,
                    handle: meta({
                      title: 'Metodologia',
                      documentTitle: 'Metodologia',
                      permission: 'dados.ver',
                      description:
                        'Como cada indicador é calculado, de onde vêm os dados e suas limitações.',
                    }),
                  },
                  {
                    path: '/municipios',
                    /* Meta no pai para a trilha não pular o meio do caminho —
                       ver `useRouteMeta`. */
                    handle: meta({
                      title: 'Municípios',
                      breadcrumb: 'Municípios',
                      permission: 'municipios.ver',
                    }),
                    children: [
                      {
                        index: true,
                        lazy: municipalitiesPage,
                        handle: meta({
                          title: 'Municípios',
                          documentTitle: 'Municípios',
                          permission: 'municipios.ver',
                          description:
                            'Cobertura, predição, tendência e risco de cada território analisado.',
                        }),
                      },
                      {
                        path: 'quem-chamar',
                        lazy: quemChamarPage,
                        handle: meta({
                          title: 'Lista de quem chamar',
                          documentTitle: 'Lista de quem chamar',
                          breadcrumb: 'Lista de quem chamar',
                          permission: 'municipios.ver',
                          description:
                            'Pessoas de 9 a 14 anos que faltam vacinar, por município, com as unidades que vacinam lá.',
                        }),
                      },
                      {
                        path: ':id',
                        lazy: municipalityDetailPage,
                        handle: meta({
                          title: 'Municípios',
                          breadcrumb: 'Municípios',
                          breadcrumbTo: '/municipios',
                          permission: 'municipios.ver',
                        }),
                      },
                    ],
                  },
                  {
                    path: '/comparar',
                    lazy: comparisonPage,
                    handle: meta({
                      title: 'Comparações',
                      documentTitle: 'Comparações',
                      permission: 'comparacao.ver',
                      description: 'Confronto de até cinco municípios lado a lado.',
                    }),
                  },
                  {
                    path: '/predicoes',
                    lazy: predictionsPage,
                    handle: meta({
                      title: 'Predição da Cobertura Vacinal',
                      breadcrumb: 'Predições',
                      documentTitle: 'Predições',
                      permission: 'predicoes.ver',
                      description:
                        'Estimativas do modelo para o horizonte selecionado, sempre distintas do dado observado.',
                    }),
                  },
                  {
                    path: '/risco',
                    lazy: riskPage,
                    handle: meta({
                      title: 'Análise de Risco Epidemiológico',
                      breadcrumb: 'Risco',
                      documentTitle: 'Análise de Risco',
                      permission: 'risco.ver',
                      description:
                        'Classificação dos territórios e os indicadores que a sustentam.',
                    }),
                  },
                  {
                    path: '/iris',
                    /* Meta no pai para a trilha não pular o meio do caminho —
                       ver `useRouteMeta`. */
                    handle: meta({
                      title: 'Nira · Inteligência Epidemiológica',
                      breadcrumb: 'Nira',
                      permission: 'assistente.usar',
                    }),
                    children: [
                      {
                        index: true,
                        element: <AssistantPage />,
                        handle: meta({
                          title: 'Nira · Inteligência Epidemiológica',
                          breadcrumb: 'Nira',
                          documentTitle: 'Nira · Assistente IA',
                          permission: 'assistente.usar',
                          /* Shell: campo e controles parados, só a conversa rola. */
                          telaCheia: true,
                        }),
                      },
                      /*
                        `historico` vem ANTES de `:conversationId` de propósito.
                        O React Router classifica segmento estático acima de
                        dinâmico, então a ordem aqui não muda o resultado — mas
                        deixa à vista que as duas rotas disputam o mesmo nível, e
                        que "historico" nunca pode virar o id de uma conversa.
                      */
                      {
                        path: 'historico',
                        element: <AssistantHistoryPage />,
                        handle: meta({
                          title: 'Histórico da Nira',
                          breadcrumb: 'Histórico',
                          documentTitle: 'Histórico da Nira',
                          permission: 'assistente.usar',
                          /* Quadro da Nira, como as rotas irmãs. */
                          telaCheia: true,
                        }),
                      },
                      {
                        path: 'pesquisas',
                        element: <AssistantHistoryPage modo="pesquisas" />,
                        handle: meta({
                          title: 'Pesquisas da Nira',
                          breadcrumb: 'Pesquisas',
                          documentTitle: 'Pesquisas da Nira',
                          permission: 'assistente.usar',
                          telaCheia: true,
                        }),
                      },
                      {
                        path: ':conversationId',
                        element: <AssistantPage />,
                        handle: meta({
                          title: 'Nira · Inteligência Epidemiológica',
                          breadcrumb: 'Nira',
                          documentTitle: 'Nira · Assistente IA',
                          permission: 'assistente.usar',
                          /* Shell, como a rota irmã acima. */
                          telaCheia: true,
                        }),
                      },
                    ],
                  },
                  {
                    path: '/alertas',
                    lazy: alertsPage,
                    handle: meta({
                      title: 'Alertas',
                      documentTitle: 'Alertas',
                      permission: 'alertas.ver',
                      description: 'Avisos gerados a partir dos indicadores acompanhados.',
                    }),
                  },
                  {
                    path: '/campanhas',
                    /* Meta no pai para a trilha não pular o meio do caminho —
                       ver `useRouteMeta`. */
                    handle: meta({
                      title: 'Campanhas',
                      breadcrumb: 'Campanhas',
                      permission: 'campanhas.ver',
                    }),
                    children: [
                      {
                        index: true,
                        lazy: campaignsPage,
                        handle: meta({
                          title: 'Campanhas',
                          documentTitle: 'Campanhas',
                          permission: 'campanhas.ver',
                          description:
                            'Ações de vacinação por município, período e local de atendimento.',
                        }),
                      },
                      {
                        // O detalhe da campanha já é o próprio card da lista;
                        // manter uma tela separada só produziria página vazia.
                        path: ':id',
                        element: <Navigate to="/campanhas" replace />,
                      },
                    ],
                  },
                  {
                    path: '/relatorios',
                    lazy: reportsPage,
                    handle: meta({
                      title: 'Relatórios',
                      documentTitle: 'Relatórios',
                      permission: 'relatorios.gerar',
                      description:
                        'Geração de relatórios de cobertura, predição, risco e comparativos.',
                    }),
                  },
                  {
                    path: '/dados/fontes',
                    lazy: dataSourcesPage,
                    handle: meta({
                      title: 'Fontes de Dados',
                      breadcrumb: 'Fontes',
                      documentTitle: 'Fontes de Dados',
                      permission: 'dados.ver',
                      description:
                        'Origem, status de atualização e volume de registros de cada base.',
                    }),
                  },
                  {
                    path: '/dados/qualidade',
                    lazy: dataQualityPage,
                    handle: meta({
                      title: 'Qualidade dos Dados',
                      breadcrumb: 'Qualidade',
                      documentTitle: 'Qualidade dos Dados',
                      permission: 'dados.ver',
                      description:
                        'Registros válidos, ausentes, duplicados, inconsistentes e rejeitados.',
                    }),
                  },
                  {
                    path: '/modelos',
                    /* Meta no pai para a trilha não pular o meio do caminho —
                       ver `useRouteMeta`. */
                    handle: meta({
                      title: 'Modelo Preditivo',
                      breadcrumb: 'Modelos',
                      permission: 'modelos.ver',
                    }),
                    children: [
                      {
                        index: true,
                        lazy: modelPage,
                        handle: meta({
                          title: 'Modelo Preditivo',
                          breadcrumb: 'Modelos',
                          documentTitle: 'Modelo Preditivo',
                          permission: 'modelos.ver',
                          description: 'Modelo ativo, versão, treinamento e metodologia.',
                        }),
                      },
                      {
                        path: 'experimentos',
                        children: [
                          {
                            index: true,
                            lazy: experimentsPage,
                            handle: meta({
                              title: 'Experimentos',
                              documentTitle: 'Experimentos',
                              permission: 'modelos.experimentos.ver',
                              description:
                                'Execuções registradas, datasets utilizados e resultados.',
                            }),
                          },
                          {
                            // O detalhe do experimento abre em modal na lista.
                            path: ':id',
                            element: <Navigate to="/modelos/experimentos" replace />,
                          },
                        ],
                      },
                    ],
                  },
                  {
                    path: '/admin/usuarios',
                    lazy: usersPage,
                    handle: meta({
                      title: 'Usuários',
                      documentTitle: 'Usuários',
                      permission: 'admin.usuarios',
                      description: 'Contas, perfis de acesso e situação de cada usuário.',
                    }),
                  },
                  {
                    path: '/admin/auditoria',
                    lazy: auditPage,
                    handle: meta({
                      title: 'Auditoria',
                      documentTitle: 'Auditoria',
                      permission: 'admin.auditoria',
                      description: 'Registro de ações realizadas na plataforma.',
                    }),
                  },
                  {
                    path: '/admin/sistema',
                    lazy: systemPage,
                    handle: meta({
                      title: 'Sistema',
                      documentTitle: 'Sistema',
                      permission: 'admin.sistema',
                      description:
                        'Situação da API, do banco, da IA, dos dados e da sincronização.',
                    }),
                  },
                  {
                    path: '/perfil',
                    lazy: profilePage,
                    handle: meta({
                      title: 'Perfil',
                      documentTitle: 'Perfil',
                      description: 'Dados pessoais, segurança, preferências e alertas.',
                    }),
                  },
                  {
                    path: '/configuracoes',
                    lazy: settingsPage,
                    handle: meta({
                      title: 'Configurações',
                      documentTitle: 'Configurações',
                      description: 'Aparência, densidade da interface, tela inicial e alertas.',
                    }),
                  },
                ],
              },
            ],
          },
        ],
      },

      {
        path: '*',
        element: <NotFoundPage />,
        handle: meta({ title: 'Página não encontrada', documentTitle: 'Página não encontrada' }),
      },
    ],
  },
])
