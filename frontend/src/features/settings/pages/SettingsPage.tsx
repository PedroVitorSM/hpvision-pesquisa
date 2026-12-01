import { useRegisterPageContext } from '@/app/PageContextProvider'
import { PageHeader } from '@/components/layout/PageHeader'
import { ALL_NAV_ITEMS } from '@/constants/navigation'
import { ROLE_EXPERIENCE } from '@/constants/roleExperience'
import {
  AjusteDeAparencia,
  AjusteDeInterface,
} from '@/features/settings/componentes/configuracoes/AjustesDeExibicao'
import { AlertasDaRotina } from '@/features/settings/componentes/configuracoes/AlertasDaRotina'
import {
  AcessoECadencia,
  ParaQuemVale,
} from '@/features/settings/componentes/configuracoes/PerfilDoCargo'
import { PrivacidadeECookies } from '@/features/settings/componentes/configuracoes/PrivacidadeECookies'
import { useAuthStore } from '@/stores/authStore'
import { resolveTheme, useThemeStore } from '@/stores/themeStore'
import { useUIStore } from '@/stores/uiStore'

/**
 * Configurações: para quem vale, depois os ajustes em grupos. Uma coluna no
 * celular; em `lg`, exibição e alertas à esquerda, acesso e cadência à direita.
 */
export function SettingsPage() {
  const user = useAuthStore((s) => s.user)
  const can = useAuthStore((s) => s.can)
  const preference = useThemeStore((s) => s.preference)
  const density = useUIStore((s) => s.density)
  const experiencia = user ? ROLE_EXPERIENCE[user.role] : ROLE_EXPERIENCE.visualizador
  const paginasDisponiveis = ALL_NAV_ITEMS.filter((item) => can(item.permission))

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Configurações da interface',
    snapshot: { tema: resolveTheme(preference), densidade: density, papel: user?.role },
  })

  return (
    <div className="hpv-page">
      <PageHeader
        title="Configurações"
        description="Ajuste a experiência do HPVISION para sua rotina e seu cargo no sistema."
      />
      <ParaQuemVale user={user} experiencia={experiencia} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
        <div className="space-y-4">
          <AjusteDeAparencia />
          <AjusteDeInterface paginasDisponiveis={paginasDisponiveis} />
          <AlertasDaRotina user={user} experiencia={experiencia} />
        </div>
        <div className="space-y-4">
          <AcessoECadencia experiencia={experiencia} modulos={paginasDisponiveis.length} />
          <PrivacidadeECookies />
        </div>
      </div>
    </div>
  )
}

export default SettingsPage
