import { useDragControls } from 'motion/react'
import { useEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent, Ref } from 'react'
import type { HTMLMotionProps } from 'motion/react'

import { EASE, SHEET_CONTENT } from '@/components/motion/tokens'
import { cn } from '@/utils/cn'

/**
 * Pedra compartilhada dos flutuantes (dropdown, popover, dialog).
 *
 * No celular a camada sobe do rodapé como folha, com alça de arrasto; no
 * computador ela ancora onde foi chamada. A troca de FORMA é de árvore — por
 * isso mora aqui e não no CSS.
 */

/** Distância e velocidade mínimas para um arrasto fechar a folha. */
const DISTANCIA_FECHAR = 96
const VELOCIDADE_FECHAR = 520

interface EstadoArrasto {
  x: number
  y: number
  t: number
  rolagem: HTMLElement | null
  decidido: boolean
  arrastando: boolean
  ultimoY: number
  ultimoT: number
}

/**
 * Encontra o ancestral que rola, para não arrancar a folha de cima de uma
 * lista que a pessoa estava percorrendo.
 */
function ancestralRolavel(alvo: EventTarget | null): HTMLElement | null {
  let atual = alvo instanceof HTMLElement ? alvo : null
  while (atual && atual !== document.body) {
    const estilo = getComputedStyle(atual)
    if (/auto|scroll/.test(estilo.overflowY) && atual.scrollHeight > atual.clientHeight + 2) {
      return atual
    }
    atual = atual.parentElement
  }
  return null
}

interface ArrastoFolha {
  ref: Ref<HTMLDivElement | null>
  props: HTMLMotionProps<'div'> | Record<string, never>
  iniciarPelaAlca?: (event: ReactPointerEvent) => void
}

/**
 * Arrasto para fechar a folha.
 *
 * `ativo` só no celular — no computador não há folha, e portanto não há alça.
 * O gesto só começa depois de 10px e só quando o movimento é mais vertical
 * que horizontal: arrasto lateral dentro de uma lista é rolagem, não
 * fechamento.
 */
export function useArrastarFolha({
  ativo,
  fechar,
}: {
  ativo: boolean
  fechar: () => void
}): ArrastoFolha {
  const dragControls = useDragControls()
  const ref = useRef<HTMLDivElement>(null)
  const estado = useRef<EstadoArrasto | null>(null)

  const aoSubir = () => {
    const atual = estado.current
    estado.current = null
    if (!atual?.arrastando) return
    const delta = atual.ultimoY - atual.y
    const tempo = Math.max(atual.ultimoT - atual.t, 1)
    if (delta > DISTANCIA_FECHAR || (delta * 1000) / tempo > VELOCIDADE_FECHAR) fechar()
  }

  /*
   * No toque, o navegador começa a rolar a página assim que o dedo desce e cancela o
   * gesto (pointercancel) antes de o arrasto da folha começar. Para a folha seguir o
   * dedo em qualquer ponto dela, o movimento para baixo precisa ter a rolagem nativa
   * bloqueada desde o primeiro touchmove — a menos que haja uma lista rolando no topo.
   */
  useEffect(() => {
    if (!ativo) return
    let inicioX = 0
    let inicioY = 0
    let rolagem: HTMLElement | null = null
    let dentro = false

    const aoTocar = (evento: TouchEvent) => {
      const alvo = evento.target as Node | null
      dentro = Boolean(alvo && ref.current?.contains(alvo))
      if (!dentro) return
      inicioX = evento.touches[0]?.clientX ?? 0
      inicioY = evento.touches[0]?.clientY ?? 0
      rolagem = ancestralRolavel(evento.target)
    }
    const aoMover = (evento: TouchEvent) => {
      if (!dentro || !evento.cancelable) return
      const dx = (evento.touches[0]?.clientX ?? 0) - inicioX
      const dy = (evento.touches[0]?.clientY ?? 0) - inicioY
      const podeFechar = !rolagem || rolagem.scrollTop <= 0
      if (dy > 0 && Math.abs(dy) > Math.abs(dx) && podeFechar) evento.preventDefault()
    }

    document.addEventListener('touchstart', aoTocar, { passive: true })
    document.addEventListener('touchmove', aoMover, { passive: false })
    return () => {
      document.removeEventListener('touchstart', aoTocar)
      document.removeEventListener('touchmove', aoMover)
    }
  }, [ativo])

  if (!ativo) return { ref, props: {}, iniciarPelaAlca: undefined }

  const props: HTMLMotionProps<'div'> = {
    drag: 'y',
    dragListener: false,
    dragControls,
    dragConstraints: { top: 0, bottom: 0 },
    dragElastic: { top: 0, bottom: 1 },
    dragMomentum: false,
    style: { touchAction: 'auto' },
    onPointerDown: (event: ReactPointerEvent) => {
      estado.current = {
        x: event.clientX,
        y: event.clientY,
        t: event.timeStamp,
        rolagem: ancestralRolavel(event.target),
        decidido: false,
        arrastando: false,
        ultimoY: event.clientY,
        ultimoT: event.timeStamp,
      }
    },
    onPointerMove: (event: ReactPointerEvent) => {
      const atual = estado.current
      if (!atual) return
      atual.ultimoY = event.clientY
      atual.ultimoT = event.timeStamp
      if (atual.decidido) return

      const dy = event.clientY - atual.y
      const dx = event.clientX - atual.x
      if (Math.abs(dy) < 10 && Math.abs(dx) < 10) return

      atual.decidido = true
      if (dy <= 0 || Math.abs(dx) > Math.abs(dy)) return
      if (atual.rolagem && atual.rolagem.scrollTop > 0) return

      atual.arrastando = true
      dragControls.start(event)
    },
    onPointerUp: aoSubir,
    onPointerCancel: aoSubir,
    onDragEnd: (_event, info) => {
      estado.current = null
      if (info.offset.y > DISTANCIA_FECHAR || info.velocity.y > VELOCIDADE_FECHAR) fechar()
    },
  }

  const iniciarPelaAlca = (event: ReactPointerEvent) => {
    estado.current = {
      x: event.clientX,
      y: event.clientY,
      t: event.timeStamp,
      rolagem: null,
      decidido: true,
      arrastando: true,
      ultimoY: event.clientY,
      ultimoT: event.timeStamp,
    }
    dragControls.start(event)
  }

  return { ref, props, iniciarPelaAlca }
}

/** Alça de arrasto no topo da folha. */
export function PopupAlca({
  className,
  onPointerDown,
}: {
  className?: string
  onPointerDown?: (event: ReactPointerEvent) => void
}) {
  return (
    <div
      aria-hidden="true"
      onPointerDown={onPointerDown}
      className={cn(
        'absolute inset-x-0 top-0 z-10 flex h-11 touch-none items-start justify-center pt-2',
        className,
      )}
    >
      <span className="bg-border-strong block h-1 w-9 rounded-full" />
    </div>
  )
}

/** Botão de fechar no canto superior esquerdo — padrão das folhas. */
export function PopupFechar({
  className,
  onFechar,
}: {
  className?: string
  onFechar?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onFechar}
      aria-label="Fechar"
      className={cn(
        'text-foreground-secondary hover:text-foreground focus-visible:ring-ring absolute top-4 left-2 z-20 flex size-11 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none',
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-4"
        aria-hidden="true"
      >
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </svg>
    </button>
  )
}

/**
 * Movimento da camada.
 *
 * Em folha, o gesto de subir do rodapé; no computador, um fade curto — a
 * âncora não se move, só a superfície aparece.
 */
export function movimentoDaCamada(emFolha: boolean): HTMLMotionProps<'div'> {
  if (emFolha) {
    return {
      initial: SHEET_CONTENT.initial,
      animate: SHEET_CONTENT.animate,
      exit: SHEET_CONTENT.exit,
      transition: SHEET_CONTENT.transition,
    }
  }
  return {
    initial: { opacity: 0, scale: 0.97 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.96 },
    transition: { duration: 0.18, ease: EASE },
  }
}

/**
 * Movimento do DIÁLOGO.
 *
 * No computador ele nasce centralizado (`top-50% left-50%`) e a posição é da
 * própria animação: `x/y: -50%` é o que centraliza, por isso não há classe de
 * translate na folha de estilo dele.
 */
export function movimentoDialogo(emFolha: boolean): HTMLMotionProps<'div'> {
  if (emFolha) {
    return {
      initial: SHEET_CONTENT.initial,
      animate: SHEET_CONTENT.animate,
      exit: SHEET_CONTENT.exit,
      transition: SHEET_CONTENT.transition,
    }
  }
  return {
    initial: { opacity: 0, scale: 0.96, x: '-50%', y: '-50%' },
    animate: { opacity: 1, scale: 1, x: '-50%', y: '-50%' },
    exit: { opacity: 0, scale: 0.97, x: '-50%', y: '-50%' },
    transition: { duration: 0.24, ease: EASE },
  }
}
