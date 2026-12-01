import { useAuthStore } from '@/stores/authStore'
import type { User } from '@/types/auth'

let pending: Promise<void> | null = null

/** A sessão vem do cookie HttpOnly; localStorage é apenas um cache visual. */
export function restoreSession(): Promise<void> {
  if (useAuthStore.getState().intentionalSignOut) {
    useAuthStore.setState({ sessionReady: true })
    return Promise.resolve()
  }
  if (pending) return pending
  const revision = useAuthStore.getState().sessionRevision
  pending = (async () => {
    try {
      const consultar = () =>
        fetch('/api/me', {
          credentials: 'include',
          cache: 'no-store',
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(10000),
        })
      let response = await consultar()
      /*
       * Recarregar a página não pode deslogar por um piscar. Um 401/403 logo na
       * subida pode vir de um processo antigo no meio de um deploy ou de uma rede
       * que ainda não estabilizou; confirma uma segunda vez antes de encerrar.
       */
      if ((response.status === 401 || response.status === 403) && useAuthStore.getState().user) {
        await new Promise((resolve) => setTimeout(resolve, 1200))
        if (useAuthStore.getState().sessionRevision !== revision) return
        response = await consultar()
      }
      if (useAuthStore.getState().sessionRevision !== revision) return
      if (response.ok) {
        const { user } = (await response.json()) as { user: User }
        if (useAuthStore.getState().sessionRevision !== revision) return
        if (user?.id && user.status === 'ativo') useAuthStore.getState().signIn({ user })
        else useAuthStore.getState().sessionExpired(undefined, revision)
      } else if (response.status === 401 || response.status === 403) {
        useAuthStore.getState().sessionExpired(undefined, revision)
      }
    } catch {
      // Falha de rede não invalida o usuário que já estava salvo.
    } finally {
      useAuthStore.setState({ sessionReady: true })
      pending = null
    }
  })()
  return pending
}
