import { Toaster as Sonner } from 'sonner'
import type { ToasterProps } from 'sonner'

import { resolveTheme, useThemeStore } from '@/stores/themeStore'

/**
 * Avisos efêmeros (Sonner).
 *
 * Canto inferior direito, com recuo para não cobrir a barra de navegação do
 * celular. `hpv-vidro` é a superfície do próprio `globals.css` — aqui não há
 * cor escrita, só a referência ao token.
 */
function Toaster({ ...props }: ToasterProps) {
  const preference = useThemeStore((state) => state.preference)
  const theme = resolveTheme(preference)

  return (
    <Sonner
      theme={theme}
      className="toaster group"
      position="bottom-right"
      closeButton
      /* Empilhados abertos, um abaixo do outro: sem a fresta do aviso de trás sobre o da frente. */
      expand
      visibleToasts={3}
      offset={{ bottom: '88px', right: '24px' }}
      mobileOffset={{ bottom: '160px', right: '16px' }}
      toastOptions={{ className: 'hpv-vidro' }}
      style={
        {
          /* Fundo opaco: transparente, o texto do aviso se misturava ao da tela por baixo. */
          '--normal-bg': 'var(--hpv-popup-bg)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'transparent',
          '--border-radius': 'var(--radius-lg)',
          '--success-bg': 'var(--hpv-popup-bg)',
          '--success-text': 'var(--color-status-good)',
          '--error-bg': 'var(--hpv-popup-bg)',
          '--warning-bg': 'var(--hpv-popup-bg)',
          '--warning-text': 'var(--popover-foreground)',
          '--info-bg': 'var(--hpv-popup-bg)',
          '--error-text': 'var(--color-status-critical)',
        } as Record<string, string>
      }
      {...props}
    />
  )
}

export { Toaster }
