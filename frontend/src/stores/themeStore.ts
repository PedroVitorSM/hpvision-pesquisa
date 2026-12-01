import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { animarTrocaDeTema } from '@/utils/transicaoDeTema'

export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

interface ThemeState {
  preference: ThemePreference
  /**
   * `animar: false` para quem RESTAURA um tema em vez de trocá-lo.
   *
   * Hoje é o `usePreferencias`, que aplica o tema salvo no servidor assim que o
   * perfil carrega. Isso chega depois do primeiro paint e pode divergir do que
   * o `localStorage` tinha — então é uma troca de verdade para o `applyTheme`,
   * e a página abria com um círculo varrendo a tela sem ninguém ter clicado em
   * nada. Restaurar não é gesto de usuário, e não deve parecer um.
   */
  setPreference: (preference: ThemePreference, opcoes?: { animar?: boolean }) => void
}

const STORAGE_KEY = 'hpvision.theme'

function prefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference === 'system') return prefersDark() ? 'dark' : 'light'
  return preference
}

/**
 * A primeira aplicação não anima.
 *
 * Ela acontece no boot (`initTheme`), antes do primeiro paint, e não é uma
 * troca: é a página nascendo no tema em que já deveria estar. Animar aqui daria
 * um círculo abrindo sobre uma tela que ninguém tinha visto ainda.
 */
let jaPintou = false

function temaNoDocumento(): ResolvedTheme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

function applyTheme(preference: ThemePreference, animarPedido = true): void {
  if (typeof document === 'undefined') return
  const resolved = resolveTheme(preference)

  /*
   * Anima só quando o tema RESOLVIDO muda de fato.
   *
   * Sair de `system` para `light` num sistema já claro é troca de preferência
   * sem troca de aparência — e `usePreferencias` reaplica o tema salvo a cada
   * carregamento do perfil. Sem esta conferência, abrir a aplicação piscaria um
   * círculo por uma mudança que não houve.
   */
  const anima = animarPedido && jaPintou && resolved !== temaNoDocumento()
  jaPintou = true

  animarTrocaDeTema(() => {
    document.documentElement.classList.toggle('dark', resolved === 'dark')
    document.documentElement.style.colorScheme = resolved
  }, anima)
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      preference: 'system',
      setPreference: (preference, opcoes) => {
        applyTheme(preference, opcoes?.animar ?? true)
        set({ preference })
      },
    }),
    {
      name: STORAGE_KEY,
      // v2: o padrão antigo era 'light' e ficava gravado em todo navegador.
      // A migração zera a escolha uma vez; quem escolheu de propósito escolhe de novo.
      version: 2,
      migrate: () => ({ preference: 'system' }) as ThemeState,
      onRehydrateStorage: () => (state) => {
        applyTheme(state?.preference ?? 'system')
      },
    },
  ),
)

/**
 * Aplica o tema antes do primeiro paint e mantém `system` sincronizado com o SO.
 * Chamado uma vez em main.tsx.
 */
export function initTheme(): () => void {
  applyTheme(useThemeStore.getState().preference)

  if (typeof window === 'undefined' || !window.matchMedia) return () => {}

  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const onChange = () => {
    const pref = useThemeStore.getState().preference
    if (pref === 'system') applyTheme(pref)
  }
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}
