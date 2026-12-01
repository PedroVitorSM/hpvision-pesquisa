import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { permissionsForRole } from '@/constants/permissions'
import type { Permission, Session, User } from '@/types/auth'

interface AuthState {
  user: User | null
  sessionReady: boolean
  sessionRevision: number
  /**
   * A sessão terminou porque o usuário pediu, e não porque expirou.
   *
   * Existe para o guarda saber para onde mandar: quem clicou em "Sair" vai
   * para a página pública; quem chegou sem sessão numa rota protegida vai para
   * o login, com o destino guardado. A saída explícita persiste para impedir
   * que uma resposta de rede atrasada reabra a conta na próxima recarga.
   */
  intentionalSignOut: boolean
  signIn: (session: Session) => void
  signOut: () => void
  /**
   * A sessão deixou de valer pelo lado do servidor (401).
   *
   * Diferente de `signOut`: não marca saída voluntária, então o guarda leva
   * ao login com o destino guardado — e não para a página pública.
   */
  sessionExpired: (usuarioEsperado?: string, revisaoEsperada?: number) => void
  /**
   * Substitui o usuário pelo que o servidor diz que ele é.
   *
   * Diferente de `updateProfile`, que carrega uma edição feita AQUI: este vem
   * de fora e vale mais que o estado persistido — inclusive para papel e
   * situação, que o dono da conta não decide.
   */
  refreshUser: (user: User) => void
  can: (permission: Permission) => boolean
}

/**
 * Sessão do usuário.
 *
 * As permissões NÃO são guardadas no estado nem persistidas: são derivadas do
 * papel a cada consulta. Isso evita dois problemas de uma vez — o estado
 * persistido não pode conceder acesso que o papel não dá, e não existe janela
 * entre a reidratação da sessão e o cálculo das permissões em que o usuário
 * apareceria sem nenhuma (o que mandaria toda navegação recarregada para o 403).
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      sessionReady: false,
      sessionRevision: 0,
      intentionalSignOut: false,

      signIn: (session) =>
        set((s) => ({
          user: session.user,
          intentionalSignOut: false,
          sessionReady: true,
          sessionRevision: s.sessionRevision + 1,
        })),

      signOut: () =>
        set((s) => ({
          user: null,
          intentionalSignOut: true,
          sessionReady: true,
          sessionRevision: s.sessionRevision + 1,
        })),

      sessionExpired: (usuarioEsperado, revisaoEsperada) =>
        set((state) => {
          /* Uma resposta atrasada da sessão anterior não pode apagar o login novo. */
          if (usuarioEsperado && state.user?.id !== usuarioEsperado) return state
          if (revisaoEsperada !== undefined && state.sessionRevision !== revisaoEsperada)
            return state
          return {
            user: null,
            intentionalSignOut: false,
            sessionReady: true,
            sessionRevision: state.sessionRevision + 1,
          }
        }),

      refreshUser: (user) => set({ user }),

      can: (permission) => {
        const user = get().user
        return user ? permissionsForRole(user.role).includes(permission) : false
      },
    }),
    {
      name: 'hpvision.auth',
      // v2: o token saiu do armazenamento do navegador (agora vai no cookie HttpOnly).
      version: 2,
      migrate: (persisted) =>
        ({ user: (persisted as { user?: User | null })?.user ?? null }) as AuthState,
      partialize: (state) => ({ user: state.user, intentionalSignOut: state.intentionalSignOut }),
    },
  ),
)
