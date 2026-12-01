import { Hint } from '@/components/ui/tooltip'
import { useMemo, useState } from 'react'
import { useLocation } from 'react-router'
import {
  ChevronRight,
  History,
  MessagesSquare,
  PanelLeftClose,
  Plus,
  Radar,
  Search,
  Trash2,
} from 'lucide-react'

import { IrisLogo } from '@/components/ai/SparkIcon'
import { NavLink } from '@/components/ui/link'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ROLE_LABELS } from '@/constants/permissions'
import { useAuthStore } from '@/stores/authStore'
import { cn } from '@/utils/cn'
import { iniciaisDoNome } from '@/utils/iniciais'
import { formatRelativeTime } from '@/utils/format'

import type { ConversationSummary } from '@/features/assistant/types'

const DIA = 86_400_000

/** Hoje, Ontem, Últimos 7 dias e Anteriores — como as seções do Kchat. */
function agruparPorDia(conversas: ConversationSummary[]) {
  const agora = new Date()
  const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime()
  const grupos = [
    { rotulo: 'Hoje', desde: hoje },
    { rotulo: 'Ontem', desde: hoje - DIA },
    { rotulo: 'Últimos 7 dias', desde: hoje - 7 * DIA },
    { rotulo: 'Anteriores', desde: -Infinity },
  ].map((g) => ({ ...g, itens: [] as ConversationSummary[] }))

  for (const conversa of conversas) {
    const quando = new Date(conversa.updatedAt).getTime()
    const grupo = Number.isNaN(quando) ? grupos[0] : grupos.find((g) => quando >= g.desde)
    grupo?.itens.push(conversa)
  }
  return grupos.filter((g) => g.itens.length > 0)
}

function iniciais(nome: string): string {
  return iniciaisDoNome(nome)
}

const ITEM =
  'text-body-sm flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 font-medium transition-colors'
const ITEM_ATIVO = 'bg-accent text-foreground'
const ITEM_PARADO = 'text-iris-texto-2 hover:bg-iris-painel hover:text-iris-texto'

interface IrisConversasProps {
  conversas: ConversationSummary[] | undefined
  carregando: boolean
  conversationId: string | undefined
  onEscolher?: () => void
  onNovaConversa?: () => void
  /** Apaga a conversa pelo menu; a confirmação fica com a página. */
  onApagar?: (id: string) => void
  className?: string
}

/**
 * A lista de conversas — a coluna "Message" do Kchat: busca em pílula, o dia
 * num selo no meio e cada conversa num cartão.
 */
export function IrisConversas({
  conversas,
  carregando,
  conversationId,
  onEscolher,
  onNovaConversa,
  onApagar,
  className,
}: IrisConversasProps) {
  const [busca, setBusca] = useState('')

  const grupos = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    const lista = conversas ?? []
    return agruparPorDia(termo ? lista.filter((c) => c.title.toLowerCase().includes(termo)) : lista)
  }, [conversas, busca])

  return (
    <div className={cn('flex min-h-0 flex-1 flex-col', className)}>
      <div className="mx-3 flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            className="text-iris-texto-3 pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar conversa"
            aria-label="Buscar conversa"
            className="border-iris-borda bg-iris-campo/70 text-body-sm text-iris-texto placeholder:text-iris-texto-3 focus:border-iris-acento/60 h-10 w-full rounded-lg border pr-4 pl-10 focus:outline-none"
          />
        </div>
        {onNovaConversa ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => {
                  onNovaConversa()
                  onEscolher?.()
                }}
                aria-label="Nova conversa"
                className="border-iris-borda bg-iris-painel text-iris-texto hover:bg-accent flex size-10 shrink-0 items-center justify-center rounded-lg border transition-colors"
              >
                <Plus className="size-4" aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Nova conversa</TooltipContent>
          </Tooltip>
        ) : null}
      </div>

      <div className="hpv-scroll-hidden mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
        {carregando ? (
          <div className="space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="bg-iris-campo h-16 animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : grupos.length === 0 ? (
          <p className="text-micro text-iris-texto-3 px-3 py-4 text-center">
            {busca.trim()
              ? 'Nenhuma conversa encontrada para esse termo.'
              : 'Nenhuma conversa ainda. Faça sua primeira pergunta à Nira.'}
          </p>
        ) : (
          grupos.map((grupo) => (
            <div key={grupo.rotulo} className="space-y-2">
              <p className="flex justify-center">
                <span className="border-iris-borda bg-iris-campo/80 text-iris-texto-2 rounded-md border px-2.5 py-0.5 text-[11px] font-medium">
                  {grupo.rotulo}
                </span>
              </p>
              <ul className="space-y-2">
                {grupo.itens.map((item) => {
                  const ativa = item.id === conversationId
                  return (
                    <li key={item.id} className="group relative">
                      <NavLink
                        to={`/iris/${item.id}`}
                        onClick={onEscolher}
                        aria-current={ativa ? 'page' : undefined}
                        className={cn(
                          'flex items-start gap-3 rounded-2xl border p-3 transition-colors',
                          ativa
                            ? 'border-iris-borda-forte bg-iris-campo'
                            : 'border-iris-borda bg-iris-campo/40 hover:bg-iris-campo/80',
                          'pr-10',
                        )}
                      >
                        <IrisLogo size="md" className="shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="text-body-sm text-iris-texto truncate font-semibold">
                              {item.title}
                            </span>
                            <span className="text-iris-texto-3 shrink-0 text-[10px]">
                              {formatRelativeTime(item.updatedAt)}
                            </span>
                          </span>
                          <span className="text-iris-texto-3 text-micro mt-0.5 block truncate">
                            {item.pesquisaProfunda ? 'Pesquisa profunda' : 'Conversa'}
                          </span>
                        </span>
                      </NavLink>
                      {onApagar ? (
                        <Hint content="Apagar conversa">
                          <button
                            type="button"
                            onClick={() => onApagar(item.id)}
                            aria-label={`Apagar a conversa ${item.title}`}
                            className="text-iris-texto-3 hover:text-tint-critical-fg absolute top-1.5 right-1 flex size-10 items-center justify-center rounded-md opacity-100 transition-opacity focus-visible:opacity-100 sm:top-3 sm:right-2 sm:size-7 sm:opacity-0 sm:group-hover:opacity-100"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </button>
                        </Hint>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

interface IrisMenuProps {
  conversas: ConversationSummary[] | undefined
  carregando: boolean
  conversationId: string | undefined
  podeComecarNova: boolean
  onNovaConversa: () => void
  /** No celular o menu é uma camada; escolher algo a fecha. */
  onEscolher?: () => void
  /** O botão do canto que fecha o menu. */
  onFechar?: () => void
  /** Apaga uma conversa pelo menu; a confirmação fica com a página. */
  onApagar?: (id: string) => void
  /** Nas páginas que já são uma lista (Histórico, Pesquisas), o menu não a repete. */
  semLista?: boolean
}

/**
 * Menu da Nira — a coluna da esquerda do Kchat.
 *
 * Nome e o botão de fechar no topo, "Nova conversa" em pílula, Conversas,
 * Histórico e Pesquisas, as conversas por dia e, no pé, a conta do sistema (que
 * abre o perfil). A volta à tela anterior é a seta da borda direita.
 */
export function IrisMenu({
  conversas,
  carregando,
  conversationId,
  podeComecarNova,
  onNovaConversa,
  onEscolher,
  onFechar,
  onApagar,
  semLista = false,
}: IrisMenuProps) {
  const { pathname } = useLocation()
  const usuario = useAuthStore((state) => state.user)
  const naConversa =
    pathname === '/iris' ||
    (pathname.startsWith('/iris/') &&
      pathname !== '/iris/historico' &&
      pathname !== '/iris/pesquisas')

  const itens = [
    { para: '/iris', rotulo: 'Conversas', Icone: MessagesSquare, ativo: naConversa },
    {
      para: '/iris/historico',
      rotulo: 'Histórico',
      Icone: History,
      ativo: pathname === '/iris/historico',
    },
    {
      para: '/iris/pesquisas',
      rotulo: 'Pesquisas',
      Icone: Radar,
      ativo: pathname === '/iris/pesquisas',
    },
  ]

  return (
    <nav aria-label="Menu da Nira" className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2.5 px-4 py-4">
        <NavLink
          to="/iris"
          onClick={onEscolher}
          aria-label="Nira · Inteligência Epidemiológica"
          className="group flex items-center gap-2.5 outline-none"
        >
          <IrisLogo
            size="md"
            className="shrink-0 transition-transform duration-300 group-hover:scale-115 group-hover:rotate-6"
          />
          <span className="text-iris-texto text-body group-hover:text-primary font-semibold transition-colors">
            Nira
          </span>
        </NavLink>
        <div className="flex-1" />
        {onFechar ? (
          <Hint content="Fechar o menu">
            <button
              type="button"
              onClick={onFechar}
              aria-label="Fechar o menu"
              className="text-iris-texto-2 hover:bg-iris-campo hover:text-iris-texto flex size-9 items-center justify-center rounded-lg transition-colors"
            >
              <PanelLeftClose className="size-[18px]" aria-hidden="true" />
            </button>
          </Hint>
        ) : null}
      </div>

      <div className="px-3">
        <button
          type="button"
          onClick={() => {
            onNovaConversa()
            onEscolher?.()
          }}
          disabled={!podeComecarNova}
          className="border-iris-borda bg-iris-painel text-iris-texto hover:bg-iris-painel/70 text-body-sm flex h-10 w-full items-center gap-2.5 rounded-lg border px-3 font-medium transition-colors disabled:opacity-45"
        >
          <Plus className="text-iris-texto-2 size-4" aria-hidden="true" />
          Nova conversa
        </button>
      </div>

      <p className="text-iris-texto-3 text-micro mt-6 px-5 pb-2 font-semibold tracking-[0.1em] uppercase">
        Menu principal
      </p>
      <ul className="space-y-1 px-3">
        {itens.map(({ para, rotulo, Icone, ativo }) => (
          <li key={para}>
            <NavLink
              to={para}
              onClick={onEscolher}
              aria-current={ativo ? 'page' : undefined}
              className={cn(ITEM, ativo ? ITEM_ATIVO : ITEM_PARADO)}
            >
              <Icone
                className={cn('size-4 shrink-0', ativo && 'text-iris-acento')}
                aria-hidden="true"
              />
              {rotulo}
            </NavLink>
          </li>
        ))}
      </ul>

      {semLista ? (
        <div className="flex-1" />
      ) : (
        <IrisConversas
          className="mt-5"
          conversas={conversas}
          carregando={carregando}
          conversationId={conversationId}
          onEscolher={onEscolher}
          onApagar={onApagar}
        />
      )}

      {usuario ? (
        <NavLink
          to="/perfil"
          aria-label={`Abrir o perfil de ${usuario.name}`}
          className="border-iris-borda hover:bg-iris-campo/70 mx-3 mb-3 flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 transition-colors"
        >
          {usuario.avatar ? (
            <img
              src={usuario.avatar}
              alt=""
              className="size-9 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="bg-iris-campo text-iris-acento-claro text-micro flex size-9 shrink-0 items-center justify-center rounded-full font-semibold"
            >
              {iniciais(usuario.name)}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="text-iris-texto text-body-sm block truncate font-semibold">
              {usuario.name}
            </span>
            <span className="text-iris-texto-3 text-micro block truncate">
              {ROLE_LABELS[usuario.role]}
            </span>
          </span>
          <ChevronRight className="text-iris-texto-3 size-4 shrink-0" aria-hidden="true" />
        </NavLink>
      ) : null}
    </nav>
  )
}

/**
 * Menu da Nira no computador — o mesmo desenho do menu principal: a logo num
 * círculo e uma pílula só com ícones (nome na dica). "Conversas" abre a lista
 * numa camada flutuante ao lado; o usuário fica no pé e abre o perfil.
 */
export function IrisMenuCompacto({
  conversas,
  carregando,
  conversationId,
  podeComecarNova,
  onNovaConversa,
  onApagar,
}: Omit<IrisMenuProps, 'onEscolher' | 'onFechar'>) {
  const { pathname } = useLocation()
  const usuario = useAuthStore((state) => state.user)
  const [listaAberta, setListaAberta] = useState(false)
  const naConversa =
    pathname === '/iris' ||
    (pathname.startsWith('/iris/') &&
      pathname !== '/iris/historico' &&
      pathname !== '/iris/pesquisas')

  const botao = (ativo: boolean) =>
    cn(
      'flex size-11 shrink-0 items-center justify-center rounded-full',
      'transition-[background-color,color,transform] duration-200 hover:scale-105 active:scale-95 disabled:opacity-45 disabled:hover:scale-100',
      ativo
        ? 'bg-foreground text-background'
        : 'text-foreground-secondary hover:bg-accent hover:text-foreground',
    )

  const comDica = (rotulo: string, filho: React.ReactNode) => (
    <Tooltip>
      <TooltipTrigger asChild>{filho}</TooltipTrigger>
      <TooltipContent side="right">{rotulo}</TooltipContent>
    </Tooltip>
  )

  const link = (para: string, rotulo: string, Icone: typeof History, ativo: boolean) =>
    comDica(
      rotulo,
      <NavLink
        to={para}
        aria-label={rotulo}
        aria-current={ativo ? 'page' : undefined}
        className={botao(ativo)}
      >
        <Icone className="size-[18px]" aria-hidden="true" />
      </NavLink>,
    )

  return (
    <div className="flex w-[72px] shrink-0 flex-col gap-3">
      <Hint content="Nira · Inteligência Epidemiológica" side="right">
        <button
          type="button"
          onClick={() => setListaAberta((atual) => !atual)}
          aria-label={listaAberta ? 'Fechar conversas da Nira' : 'Abrir conversas da Nira'}
          className="group bg-float border-border shadow-card focus-visible:ring-ring hover:border-primary/60 relative flex size-[72px] shrink-0 items-center justify-center rounded-full border transition-all duration-300 outline-none hover:scale-108 hover:shadow-lg focus-visible:ring-2 active:scale-95"
        >
          <span
            aria-hidden="true"
            className="bg-primary/20 pointer-events-none absolute inset-0 animate-pulse rounded-full opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />
          <IrisLogo
            size="lg"
            className="border-0 bg-transparent p-0 transition-transform duration-300 group-hover:scale-108"
          />
        </button>
      </Hint>

      <nav
        aria-label="Menu da Nira"
        className="bg-float border-border shadow-card flex min-h-0 flex-1 flex-col items-center gap-2 overflow-hidden rounded-[2.25rem] border px-3 py-3"
      >
        {comDica(
          'Nova conversa',
          <button
            type="button"
            onClick={onNovaConversa}
            disabled={!podeComecarNova}
            aria-label="Nova conversa"
            className={cn(botao(false), 'group')}
          >
            <Plus
              className="size-[18px] transition-transform duration-200 group-hover:scale-120 group-hover:rotate-90"
              aria-hidden="true"
            />
          </button>,
        )}

        <Popover open={listaAberta} onOpenChange={setListaAberta}>
          <PopoverTrigger asChild>
            <Hint content="Conversas" side="right">
              <button
                type="button"
                aria-label="Conversas"
                className={cn(botao(listaAberta || naConversa), 'group')}
              >
                <MessagesSquare
                  className="size-[18px] transition-transform duration-200 group-hover:scale-115"
                  aria-hidden="true"
                />
              </button>
            </Hint>
          </PopoverTrigger>
          <PopoverContent
            side="right"
            align="start"
            sideOffset={18}
            ancorado
            className="flex h-[28rem] w-80 flex-col p-0 pt-3"
          >
            <IrisConversas
              conversas={conversas}
              carregando={carregando}
              conversationId={conversationId}
              onEscolher={() => setListaAberta(false)}
              onNovaConversa={onNovaConversa}
              onApagar={onApagar}
            />
          </PopoverContent>
        </Popover>

        {link('/iris/historico', 'Histórico', History, pathname === '/iris/historico')}
        {link('/iris/pesquisas', 'Pesquisas', Radar, pathname === '/iris/pesquisas')}

        <div className="flex-1" />

        {usuario
          ? comDica(
              usuario.name,
              <NavLink
                to="/perfil"
                aria-label={`Abrir o perfil de ${usuario.name}`}
                className="flex size-11 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-105"
              >
                {usuario.avatar ? (
                  <img src={usuario.avatar} alt="" className="size-9 rounded-full object-cover" />
                ) : (
                  <span
                    aria-hidden="true"
                    className="bg-accent text-foreground text-micro flex size-9 items-center justify-center rounded-full font-semibold"
                  >
                    {iniciais(usuario.name)}
                  </span>
                )}
              </NavLink>,
            )
          : null}
      </nav>
    </div>
  )
}
