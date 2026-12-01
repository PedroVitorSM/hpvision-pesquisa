import { useNovoUsuario } from '@/stores/novoUsuarioStore'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Search, UserPlus, X } from 'lucide-react'
import { useLocation } from 'react-router'

import { PopupAlca, movimentoDaCamada, useArrastarFolha } from '@/components/ui/popup'
import { NavLink } from '@/components/ui/link'
import { DURATION, EASE, SHEET_OVERLAY } from '@/components/motion/tokens'
import { useLayer } from '@/hooks/useLayerStack'
import type { NavGroup } from '@/constants/navigation'
import { buscar } from '@/utils/busca'
import { cn } from '@/utils/cn'

interface ModulePopupProps {
  open: boolean
  onOpenChange: (aberto: boolean) => void
  /** Grupos já cortados para o que NÃO está na barra. */
  groups: NavGroup[]
  /** Todos os grupos do papel, para a busca varrer o módulo inteiro. */
  todosOsGrupos?: NavGroup[]
  trigger: ReactNode
  /** `inferior` sobe do rodapé (celular); `superior` abre sob o topo (desktop). */
  ancora?: 'inferior' | 'superior'
}

/**
 * Pop-up de "Mais módulos" — `kp` do gabarito.
 *
 * Vive num portal porque a barra que o dispara tem `overflow` recortado; fecha
 * sozinho ao navegar, ao Esc e ao clicar fora — as três formas de a pessoa
 * dizer "não era aqui".
 */
export function ModulePopup({
  open,
  onOpenChange,
  groups,
  todosOsGrupos,
  trigger,
  ancora = 'inferior',
}: ModulePopupProps) {
  const { pathname } = useLocation()
  const conteiner = useRef<HTMLDivElement | null>(null)
  const superior = ancora === 'superior'
  const arrasto = useArrastarFolha({ ativo: !superior, fechar: () => onOpenChange(false) })
  const [termo, setTermo] = useState('')
  const busca = termo.trim()

  const grupos = busca
    ? [
        {
          label: '',
          items: buscar(
            (todosOsGrupos ?? groups).flatMap((grupo) => grupo.items),
            termo,
            (item) => `${item.label} ${item.curto ?? ''}`,
          ),
        },
      ]
    : groups

  useLayer(open, () => onOpenChange(false), 'module_popup')

  useEffect(() => {
    onOpenChange(false)
  }, [pathname, onOpenChange])

  useEffect(() => {
    if (!open) return

    const aoApontar = (evento: PointerEvent) => {
      const alvo = evento.target as Element | null
      if (!alvo) return
      if (conteiner.current?.contains(alvo)) return
      if (alvo.closest?.('[aria-haspopup="menu"]')) return
      onOpenChange(false)
    }

    document.addEventListener('pointerdown', aoApontar)
    return () => {
      document.removeEventListener('pointerdown', aoApontar)
    }
  }, [open, onOpenChange])

  if (typeof document === 'undefined') return trigger

  return (
    <>
      {trigger}
      {createPortal(
        <AnimatePresence>
          {open ? (
            <>
              {!superior ? (
                <motion.div
                  key="module-popup-backdrop"
                  {...SHEET_OVERLAY}
                  onClick={() => onOpenChange(false)}
                  className="fixed inset-0 z-[75] bg-black/40"
                  aria-hidden="true"
                />
              ) : null}
              <motion.div
                key="module-popup-content"
                ref={(elemento) => {
                  conteiner.current = elemento
                  const refArrasto = arrasto.ref as RefObject<HTMLDivElement | null> | null
                  if (refArrasto) refArrasto.current = elemento
                }}
                {...arrasto.props}
                role="menu"
                aria-label="Mais módulos"
                {...(superior
                  ? {
                      initial: { opacity: 0, y: -16, scale: 0.96 },
                      animate: { opacity: 1, y: 0, scale: 1 },
                      exit: { opacity: 0, y: -12, scale: 0.97 },
                      transition: { duration: DURATION.base, ease: EASE },
                    }
                  : movimentoDaCamada(true))}
                className={cn(
                  'hpv-popup fixed z-[80]',
                  'hpv-scroll-hidden overflow-y-auto p-4 sm:p-5',
                  superior
                    ? [
                        'top-[8.5rem] max-h-[min(70dvh,560px)]',
                        'left-3 sm:left-6 lg:left-3',
                        'w-[min(calc(100vw-1.5rem),920px)] sm:w-[min(calc(100vw-3rem),920px)]',
                      ]
                    : [
                        /* Folha de verdade: encostada na base, sobe de baixo para cima. */
                        'inset-x-0 top-auto bottom-0',
                        'mx-auto w-full max-w-xl',
                        'shadow-raised max-h-[85dvh] rounded-t-3xl rounded-b-none border border-b-0 pb-[max(1.25rem,env(safe-area-inset-bottom))]',
                      ],
                )}
              >
                {superior ? null : (
                  <PopupAlca onPointerDown={arrasto.iniciarPelaAlca} className="pt-0 pb-2" />
                )}

                {superior ? null : (
                  <div className="border-border mb-3 flex items-center gap-2 border-b px-2 pb-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenChange(false)}
                      aria-label="Fechar"
                      className="text-foreground-secondary hover:text-foreground focus-visible:ring-ring -ml-2 flex size-11 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
                    >
                      <X className="size-5" aria-hidden="true" />
                    </button>
                    <Search className="text-foreground-muted size-4 shrink-0" aria-hidden="true" />
                    <input
                      value={termo}
                      onChange={(evento) => setTermo(evento.target.value)}
                      placeholder="Buscar módulo..."
                      aria-label="Buscar módulo"
                      className="text-body-sm placeholder:text-foreground-muted min-w-0 flex-1 bg-transparent py-1 outline-none"
                    />
                  </div>
                )}

                {/* Acesso rápido destacado: Adicionar pessoas com Biometria, Face ID ou PIN */}
                {!busca ? (
                  <div className="border-border/70 bg-surface-alt/70 mb-3 flex items-center justify-between gap-3 rounded-2xl border p-3 shadow-2xs">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-xl">
                        <UserPlus className="size-4.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-body-sm text-foreground truncate font-semibold">
                          Adicionar pessoas
                        </p>
                        <p className="text-micro text-foreground-muted flex items-center gap-1 truncate">
                          <span>Biometria</span> · <span>Face ID</span> · <span>PIN</span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onOpenChange(false)
                        useNovoUsuario.getState().abrir()
                      }}
                      className="bg-primary text-primary-foreground hover:bg-primary/90 flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold shadow-2xs transition-all duration-200 active:scale-95"
                    >
                      <UserPlus className="size-3.5" />
                      Novo
                    </button>
                  </div>
                ) : null}

                {grupos.length === 1 && grupos[0]?.items.length === 0 ? (
                  <p className="text-small text-foreground-muted px-3 py-6 text-center">
                    Nenhum módulo com esse nome.
                  </p>
                ) : null}

                {grupos.map((grupo) => (
                  <section key={grupo.label} className="mb-3 last:mb-0">
                    {grupo.label ? (
                      <h3 className="text-micro text-foreground-muted mb-1 px-3 font-semibold tracking-[0.16em] uppercase">
                        {grupo.label}
                      </h3>
                    ) : null}
                    <ul className="flex flex-col gap-0.5">
                      {grupo.items.map((item, itemIdx) => {
                        const ativo = pathname === item.to || pathname.startsWith(`${item.to}/`)
                        return (
                          <motion.li
                            key={item.to}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.18, delay: Math.min(itemIdx * 0.02, 0.25) }}
                          >
                            <NavLink
                              to={item.to}
                              role="menuitem"
                              onClick={() => onOpenChange(false)}
                              aria-current={ativo ? 'page' : undefined}
                              className={cn(
                                'group flex min-h-12 items-center gap-3 rounded-xl px-3.5 py-3',
                                'transition-all duration-150 hover:translate-x-1 active:scale-[0.99]',
                                ativo
                                  ? 'bg-primary/10 text-primary ring-primary/20 font-semibold ring-1'
                                  : 'text-foreground-secondary hover:bg-accent hover:text-foreground',
                              )}
                            >
                              <item.icon
                                className="size-5 shrink-0 transition-transform duration-200 group-hover:scale-110"
                                aria-hidden="true"
                              />
                              <span className="text-body-sm min-w-0 flex-1 truncate">
                                {item.label}
                              </span>
                              {ativo ? (
                                <span
                                  aria-hidden="true"
                                  className="bg-primary size-2 shrink-0 rounded-full"
                                />
                              ) : null}
                            </NavLink>
                          </motion.li>
                        )
                      })}
                    </ul>
                  </section>
                ))}
              </motion.div>
            </>
          ) : null}
        </AnimatePresence>,
        document.body,
      )}
    </>
  )
}
