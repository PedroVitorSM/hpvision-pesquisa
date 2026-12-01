import {
  Check,
  Compass,
  ChevronDown,
  ChevronsUpDown,
  LogOut,
  SlidersHorizontal,
  UserPlus,
  UserRound,
} from 'lucide-react'
import { useState } from 'react'

import { Link } from '@/components/ui/link'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { OPCOES_DE_TEMA } from '@/components/layout/ThemeSwitcher'
import { ROLE_LABELS } from '@/constants/permissions'
import { iniciarPasseio } from '@/features/passeio/passeioStore'
import { authService } from '@/services'
import { useNovoUsuario } from '@/stores/novoUsuarioStore'
import { useAuthStore } from '@/stores/authStore'
import { useThemeStore } from '@/stores/themeStore'
import { cn } from '@/utils/cn'
import { iniciaisDoNome } from '@/utils/iniciais'

/** Iniciais do nome — `Cp` do gabarito. */
function iniciais(nome: string): string {
  return iniciaisDoNome(nome)
}

interface UserMenuProps {
  /** `cartao`: o pé do menu lateral; `monera`: o pill elegante no cabeçalho; `icone`: avatar redondo. */
  variante?: 'icone' | 'cartao' | 'monera'
  /** No menu recolhido, o cartão encolhe para o avatar. */
  collapsed?: boolean
}

/**
 * Menu da conta — `wp` do gabarito.
 * Suporta o estilo Monera (pill no topo direito), além de cartão e ícone.
 */
export function UserMenu({ variante = 'icone', collapsed = false }: UserMenuProps) {
  const user = useAuthStore((state) => state.user)
  const signOut = useAuthStore((state) => state.signOut)
  const tema = useThemeStore((state) => state.preference)
  const setTema = useThemeStore((state) => state.setPreference)
  const [saindo, setSaindo] = useState(false)

  if (!user) return null

  const avatar = (classe: string) =>
    user.avatar ? (
      <img src={user.avatar} alt="" className={cn('rounded-full object-cover', classe)} />
    ) : (
      <span
        aria-hidden="true"
        className={cn(
          'bg-primary/10 text-primary border-primary/20 text-micro flex items-center justify-center rounded-full border font-semibold',
          classe,
        )}
      >
        {iniciais(user.name)}
      </span>
    )

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {variante === 'monera' ? (
          <button
            type="button"
            aria-label={`Conta de ${user.name}`}
            data-passeio="conta"
            className="border-border bg-surface hover:bg-surface-alt group flex items-center gap-2.5 rounded-full border p-1 pr-3 text-left shadow-2xs transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
          >
            {avatar('size-7 shrink-0 text-xs')}
            <span className="text-foreground hidden max-w-[150px] truncate text-[13px] font-medium xl:inline-block">
              {user.name}
            </span>
            <ChevronDown
              className="text-foreground-muted size-3.5 shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-180"
              aria-hidden="true"
            />
          </button>
        ) : variante === 'cartao' ? (
          <button
            type="button"
            aria-label={`Conta de ${user.name}`}
            data-passeio="conta"
            className={cn(
              'hover:bg-surface group flex w-full items-center gap-2.5 rounded-xl text-left transition-all duration-200 hover:scale-[1.01] active:scale-[0.99]',
              collapsed ? 'justify-center p-1.5' : 'p-2',
            )}
          >
            {avatar('size-9 shrink-0')}
            {collapsed ? null : (
              <>
                <span className="min-w-0 flex-1">
                  <span className="text-body-sm text-foreground block truncate font-semibold">
                    {user.name}
                  </span>
                  <span className="text-micro text-foreground-secondary block truncate">
                    {ROLE_LABELS[user.role]}
                  </span>
                </span>
                <ChevronsUpDown
                  className="text-foreground-muted size-4 shrink-0 transition-transform duration-200 group-data-[state=open]:scale-110"
                  aria-hidden="true"
                />
              </>
            )}
          </button>
        ) : (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Conta de ${user.name}`}
            data-passeio="conta"
            className="size-11 rounded-full p-1 transition-transform duration-200 hover:scale-105 active:scale-95 md:size-9"
          >
            {avatar('size-full')}
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={variante === 'cartao' ? 'start' : 'end'}
        side={variante === 'cartao' ? 'top' : 'bottom'}
        className="border-border bg-surface text-foreground shadow-raised animate-in fade-in-50 zoom-in-95 w-64 rounded-2xl border p-1.5 duration-150"
      >
        <DropdownMenuLabel className="space-y-0.5 px-3 py-2">
          <p className="text-body-sm text-foreground font-semibold">{user.name}</p>
          <p className="text-micro text-foreground-muted font-normal">{user.email}</p>
          <p className="text-micro text-primary font-medium">{ROLE_LABELS[user.role]}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-border/60 my-1" />
        <DropdownMenuItem
          onSelect={() => useNovoUsuario.getState().abrir()}
          className="hover:bg-primary/10 text-primary cursor-pointer rounded-xl font-medium transition-colors"
        >
          <UserPlus className="size-4" />
          Adicionar pessoas
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => iniciarPasseio()}
          className="hover:bg-surface-sunken hover:text-foreground cursor-pointer rounded-xl"
        >
          <Compass className="size-4" />
          Passeio pela plataforma
        </DropdownMenuItem>
        <DropdownMenuItem
          asChild
          className="hover:bg-surface-sunken hover:text-foreground cursor-pointer rounded-xl"
        >
          <Link to="/perfil">
            <UserRound className="size-4" />
            Perfil
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          asChild
          className="hover:bg-surface-sunken hover:text-foreground cursor-pointer rounded-xl"
        >
          <Link to="/configuracoes">
            <SlidersHorizontal className="size-4" />
            Configurações
          </Link>
        </DropdownMenuItem>
        {/* No celular o tema mora aqui: o cabeçalho de 360 px não comporta mais um botão. */}
        {variante === 'icone' ? (
          <>
            <DropdownMenuSeparator className="bg-border/60 my-1" />
            <DropdownMenuLabel className="text-micro text-foreground-muted px-3 py-1 font-medium">
              Tema
            </DropdownMenuLabel>
            {OPCOES_DE_TEMA.map(({ value, label, icon: Icone }) => (
              <DropdownMenuItem
                key={value}
                onSelect={() => setTema(value)}
                className="hover:bg-surface-sunken hover:text-foreground cursor-pointer justify-between rounded-xl"
              >
                <span className="flex items-center gap-2">
                  <Icone className="size-4" />
                  {label}
                </span>
                {tema === value ? (
                  <>
                    <Check className="text-primary size-4" aria-hidden="true" />
                    <span className="sr-only">(selecionado)</span>
                  </>
                ) : null}
              </DropdownMenuItem>
            ))}
          </>
        ) : null}
        <DropdownMenuSeparator className="bg-border/60 my-1" />
        <DropdownMenuItem
          className="text-destructive hover:bg-destructive/10 hover:text-destructive cursor-pointer rounded-xl"
          disabled={saindo}
          onSelect={(event) => {
            event.preventDefault()
            setSaindo(true)
            // A navegação para a landing interrompia o pedido antes de apagar o cookie.
            const revisao = useAuthStore.getState().sessionRevision
            void authService.signOut(user.email).finally(() => {
              if (useAuthStore.getState().sessionRevision === revisao) signOut()
              setSaindo(false)
            })
          }}
        >
          <LogOut className="size-4" />
          {saindo ? 'Saindo…' : 'Sair'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
