import { useQuery } from '@tanstack/react-query'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { PageHeader } from '@/components/layout/PageHeader'
import { CartaoDaPessoa } from '@/features/settings/componentes/perfil/CartaoDaPessoa'
import { SecoesDoPerfil } from '@/features/settings/componentes/perfil/SecoesDoPerfil'
import { meService } from '@/services'
import { queryKeys } from '@/services/queryKeys'
import { useAuthStore } from '@/stores/authStore'

/** Perfil: o cartão da pessoa (com edição, senha e e-mail) e as seções em abas. A atividade vem contada do servidor. */
export function ProfilePage() {
  const user = useAuthStore((s) => s.user)
  const { data: resumo, isPending } = useQuery({
    queryKey: queryKeys.resumoDoPerfil(),
    queryFn: () => meService.resumo(),
    staleTime: 60_000,
  })

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Perfil do usuário',
    snapshot: user ? { nome: user.name, perfil: user.role } : undefined,
  })

  if (!user) return null

  return (
    <div className="hpv-page">
      <PageHeader
        title="Perfil"
        description="Seu espaço de trabalho, dados de acesso e contexto dentro do HPVISION."
      />
      <CartaoDaPessoa user={user} resumo={resumo} carregando={isPending} />
      <SecoesDoPerfil user={user} resumo={resumo} />
    </div>
  )
}
