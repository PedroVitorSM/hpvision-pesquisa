import { useState } from 'react'
import { MenuHamburguer } from '@/components/layout/MenuHamburguer'
import { BuscaDoTopo } from '@/components/layout/BuscaDoTopo'
import { BotaoDeFiltros } from '@/components/layout/GlobalFilters'
import { Logo } from '@/components/layout/Logo'
import { Notifications } from '@/components/layout/Notifications'
import { ThemeSwitcher } from '@/components/layout/ThemeSwitcher'
import { UserMenu } from '@/components/layout/UserMenu'
import { NavLink } from '@/components/ui/link'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useRouteMeta } from '@/app/routeMeta'
import { useMediaQuery } from '@/hooks/useIsMobile'
import { useAuthStore } from '@/stores/authStore'
import { useNovoUsuario } from '@/stores/novoUsuarioStore'
import { Search, UserPlus } from 'lucide-react'

/** Saudação das 24 horas, conforme a hora local, com o primeiro nome do cadastro. */
function saudacao(nome: string | undefined, agora = new Date()): string {
  const hora = agora.getHours()
  const cumprimento =
    hora < 5 ? 'Boa madrugada' : hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'
  return nome ? `${cumprimento}, ${nome}!` : `${cumprimento}!`
}

/**
 * Cabeçalho fixo do aplicativo — visual de central de inteligência clínica contemporânea.
 */
export function Header() {
  const { meta } = useRouteMeta()
  const emCelular = useMediaQuery('(max-width: 1023px)')
  const [buscaAberta, setBuscaAberta] = useState(false)
  const primeiroNome = useAuthStore((state) => state.user?.name)
    ?.trim()
    .split(/\s+/)[0]

  const can = useAuthStore((state) => state.can)
  const podeCriarUsuarios = can('admin.usuarios')
  const abrirNovoUsuario = useNovoUsuario((s) => s.abrir)

  return (
    <header
      data-print-hidden
      className="@container shrink-0 px-4 transition-colors sm:px-6 xl:px-8"
    >
      <div className="mx-auto flex min-h-16 w-full max-w-[1680px] items-center justify-between gap-2 md:min-h-[72px]">
        {emCelular ? (
          <div className="flex min-w-0 shrink items-center gap-2">
            <MenuHamburguer />
            <NavLink
              to="/dashboard"
              aria-label="HPVISION — ir para a Dashboard"
              className="min-w-0 shrink overflow-hidden"
            >
              <Logo simboloClassName="size-7" nomeClassName="text-body max-[430px]:hidden sm:text-h3" />
            </NavLink>
          </div>
        ) : (
          <div className="hidden min-w-0 leading-tight md:block">
            <p className="font-display text-foreground truncate text-2xl font-bold tracking-[-0.03em]">
              {meta?.title ?? 'HPVISION'}
            </p>
            <p className="text-small text-foreground-secondary mt-1 truncate">
              {saudacao(primeiroNome)}
            </p>
          </div>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-2">
          {/* Busca normal no topo: campo comum com a lista logo abaixo, sem atalho nem diálogo. */}
          <div data-passeio="busca" className="hidden w-52 sm:block lg:w-64 xl:w-80">
            <BuscaDoTopo />
          </div>
          <button
            type="button"
            onClick={() => setBuscaAberta((a) => !a)}
            aria-label={buscaAberta ? 'Fechar a busca' : 'Buscar no HPVISION'}
            aria-expanded={buscaAberta}
            data-passeio="busca"
            className="text-foreground-secondary bg-surface shadow-card flex size-9 items-center justify-center rounded-full sm:hidden"
          >
            <Search className="size-4" aria-hidden="true" />
          </button>

          {/* Filtros em qualquer tela; no celular o tema vai para o menu da conta (cabe em 360 px). */}
          <div className="[&>button]:text-foreground-secondary hover:[&>button]:text-foreground [&>button]:bg-surface [&>button]:shadow-card flex shrink-0 items-center gap-1.5 transition-colors sm:gap-2 [&>button]:size-9 [&>button]:rounded-full sm:[&>button]:size-10 lg:[&>button]:size-11">
            {podeCriarUsuarios ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={abrirNovoUsuario}
                    aria-label="Adicionar pessoas"
                    className="text-foreground-secondary hover:text-foreground bg-surface shadow-card hidden size-9 items-center justify-center rounded-full transition-transform hover:scale-105 active:scale-95 sm:flex sm:size-10 lg:size-11"
                  >
                    <UserPlus className="size-4 sm:size-4.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Adicionar pessoas</TooltipContent>
              </Tooltip>
            ) : null}
            <BotaoDeFiltros rotulo={false} className="border-0" data-passeio="filtros" />
            <Notifications />
            {emCelular ? null : <ThemeSwitcher />}
          </div>

          <UserMenu variante={emCelular ? 'icone' : 'monera'} />
        </div>
      </div>
      {/* No celular a busca é um ícone na barra e só ocupa uma linha quando aberta: mais tela para o conteúdo. */}
      {buscaAberta ? (
        <div className="pb-2 sm:hidden">
          <BuscaDoTopo />
        </div>
      ) : null}
    </header>
  )
}
