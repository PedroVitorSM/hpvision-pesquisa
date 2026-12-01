import { useEffect } from 'react'

import { resolveTheme, useThemeStore } from '@/stores/themeStore'

const FAVICONS = {
  light: '/favicon-light.svg',
  dark: '/favicon-dark.svg',
} as const

function apply(href: string) {
  if (typeof document === 'undefined') return

  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.appendChild(link)
  }
  link.type = 'image/svg+xml'
  if (link.getAttribute('href') !== href) link.setAttribute('href', href)
}

/**
 * Mantém o favicon coerente com o tema em uso.
 *
 * A marca clara é azul sobre fundo claro e some numa aba escura; a escura é aço
 * claro e some numa aba clara. O `favicon.svg` do HTML já cobre o carregamento
 * inicial pelo `prefers-color-scheme`; daqui em diante quem manda é a
 * preferência escolhida pelo usuário, que pode ser diferente da do sistema.
 */
export function useFavicon(): void {
  const preference = useThemeStore((state) => state.preference)

  useEffect(() => {
    const update = () => apply(FAVICONS[resolveTheme(preference)])
    update()

    if (preference !== 'system' || typeof window === 'undefined' || !window.matchMedia) return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [preference])
}
