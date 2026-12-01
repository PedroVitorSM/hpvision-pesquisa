import { Check, Monitor, Moon, Sun } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useThemeStore } from '@/stores/themeStore'
import type { ThemePreference } from '@/stores/themeStore'

/** Automático (o padrão, segue o aparelho), Claro e Escuro. */
export const OPCOES_DE_TEMA: { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: 'system', label: 'Automático', icon: Monitor },
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Escuro', icon: Moon },
]

/**
 * Seletor de tema do cabeçalho pós-login.
 *
 * O sistema nasce no Automático (`preference: 'system'`), que acompanha o tema
 * do aparelho; escolher Claro ou Escuro fixa o tema. O selecionado mostra só o
 * visto, sem contorno.
 */
export function ThemeSwitcher() {
  const preference = useThemeStore((state) => state.preference)
  const setPreference = useThemeStore((state) => state.setPreference)
  const IconeAtual = OPCOES_DE_TEMA.find((opcao) => opcao.value === preference)?.icon ?? Monitor

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Alterar tema"
          className="text-foreground-secondary rounded-full"
        >
          <IconeAtual className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {OPCOES_DE_TEMA.map((tema) => {
          const ativo = tema.value === preference
          const Icone = tema.icon
          return (
            <DropdownMenuItem
              key={tema.value}
              onSelect={() => setPreference(tema.value)}
              className="justify-between"
            >
              <span className="flex items-center gap-2">
                <Icone className="size-4" />
                {tema.label}
              </span>
              {ativo ? (
                <>
                  <Check className="text-primary size-4" aria-hidden="true" />
                  <span className="sr-only">(selecionado)</span>
                </>
              ) : null}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
