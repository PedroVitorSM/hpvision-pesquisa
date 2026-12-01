import { Select as SelectPrimitive } from 'radix-ui'
import { motion, useReducedMotion } from 'motion/react'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react'

import { SeletorComBusca, type Opcao } from '@/components/forms/SeletorComBusca'
import {
  DIALOG_VARIANTS,
  SHEET_BOTTOM_CLASSES,
  SHEET_CONTENT,
  SHEET_OVERLAY,
} from '@/components/motion/tokens'
import { PopupAlca, PopupFechar, useArrastarFolha } from '@/components/ui/popup'
import { useCamadaEmFolha } from '@/hooks/useIsMobile'
import { useLayer } from '@/hooks/useLayerStack'
import { cn } from '@/utils/cn'

/**
 * Lista de escolha — padrão shadcn "new-york", gabarito `select-LdSX4Kgb.js`.
 *
 * No computador é a lista do Radix ancorada no gatilho. No celular, quando a
 * lista é simples (um gatilho e itens de texto), troca pelo `SeletorComBusca`,
 * que sobe como folha e tem busca; quando não é, a mesma lista do Radix vira
 * folha arrastável.
 */

const EstadoContext = createContext<{ mudar: (aberto: boolean) => void }>({ mudar: () => {} })

/** Texto puro de um nó React, para o rótulo da opção — `it`. */
function textoDe(no: ReactNode): string {
  if (no == null || typeof no === 'boolean') return ''
  if (typeof no === 'string' || typeof no === 'number') return String(no)
  if (Array.isArray(no)) return no.map(textoDe).join('')
  if (isValidElement<{ children?: ReactNode }>(no)) return textoDe(no.props.children)
  return ''
}

interface ListaSimples {
  gatilho: {
    id?: string
    className?: string
    disabled?: boolean
    placeholder?: string
    rotulo?: string
    rotuladoPor?: string
  }
  opcoes: Opcao[]
}

/** Reconhece o caso "gatilho + itens de texto" — `at`. */
function lerListaSimples(filhos: ReactNode): ListaSimples | null {
  let gatilho: ListaSimples['gatilho'] | null = null
  const opcoes: Opcao[] = []

  for (const filho of Children.toArray(filhos)) {
    if (!isValidElement(filho)) continue
    if (filho.type === SelectTrigger) {
      const props = filho.props as ComponentProps<typeof SelectTrigger>
      /* O texto de "nada escolhido" mora no `SelectValue` dentro do gatilho. */
      const valor = Children.toArray(props.children).find(
        (no) => isValidElement(no) && no.type === SelectValue,
      ) as { props: { placeholder?: ReactNode } } | undefined
      gatilho = {
        id: props.id,
        className: props.className,
        disabled: props.disabled,
        placeholder: textoDe(valor?.props.placeholder) || undefined,
        rotulo: props['aria-label'],
        rotuladoPor: props['aria-labelledby'],
      }
    }
    if (filho.type === SelectContent) {
      const conteudo = (filho.props as { children?: ReactNode }).children
      for (const item of Children.toArray(conteudo)) {
        if (!isValidElement(item)) continue
        if (item.type !== SelectItem) return null
        const props = item.props as ComponentProps<typeof SelectItem>
        opcoes.push({ value: props.value, label: textoDe(props.children) })
      }
    }
  }

  return !gatilho || opcoes.length === 0 ? null : { gatilho, opcoes }
}

function Select({
  open,
  onOpenChange,
  children,
  ...props
}: ComponentProps<typeof SelectPrimitive.Root>) {
  const emFolha = useCamadaEmFolha()
  const [interno, setInterno] = useState(false)
  const simples = emFolha ? lerListaSimples(children) : null
  const usaBusca = Boolean(simples && typeof props.value === 'string' && props.onValueChange)
  const aberto = open ?? interno
  const mudar = (valor: boolean) => {
    if (open === undefined) setInterno(valor)
    onOpenChange?.(valor)
  }
  // Sempre chama o hook, inclusive ao mudar a largura. A versão com busca
  // gerencia sua própria camada; esta só fica ativa para a lista do Radix.
  useLayer(aberto && !usaBusca, () => mudar(false))

  if (simples && typeof props.value === 'string' && props.onValueChange) {
    return (
      <SeletorComBusca
        id={simples.gatilho.id}
        value={props.value}
        onChange={props.onValueChange}
        options={simples.opcoes}
        placeholder={simples.gatilho.placeholder}
        placeholderDaBusca="Buscar…"
        disabled={simples.gatilho.disabled ?? props.disabled}
        className={simples.gatilho.className}
        aria-label={simples.gatilho.rotulo}
        aria-labelledby={simples.gatilho.rotuladoPor}
      />
    )
  }

  return (
    <EstadoContext.Provider value={{ mudar }}>
      <SelectPrimitive.Root data-slot="select" open={aberto} onOpenChange={mudar} {...props}>
        {children}
      </SelectPrimitive.Root>
    </EstadoContext.Provider>
  )
}

function SelectValue({ ...props }: ComponentProps<typeof SelectPrimitive.Value>) {
  return <SelectPrimitive.Value data-slot="select-value" {...props} />
}

function SelectTrigger({
  className,
  size = 'default',
  children,
  ...props
}: ComponentProps<typeof SelectPrimitive.Trigger> & { size?: 'sm' | 'default' }) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-size={size}
      className={cn(
        "border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 data-[placeholder]:text-muted-foreground [&_svg:not([class*='text-'])]:text-muted-foreground bg-surface flex w-fit min-w-0 items-center justify-between gap-2 rounded-lg border px-3 text-sm whitespace-nowrap transition-[background-color,border-color,color,box-shadow] outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50 data-[size=default]:h-10 data-[size=sm]:h-9 *:data-[slot=select-value]:min-w-0 *:data-[slot=select-value]:flex-1 *:data-[slot=select-value]:truncate *:data-[slot=select-value]:text-left [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDown className="size-4 opacity-50" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  )
}

function SelectContent({
  className,
  children,
  position = 'popper',
  align = 'start',
  sideOffset = 6,
  ...props
}: ComponentProps<typeof SelectPrimitive.Content>) {
  const emFolha = useCamadaEmFolha()
  const { mudar } = useContext(EstadoContext)
  const arrasto = useArrastarFolha({ ativo: emFolha, fechar: () => mudar(false) })
  const reduzir = useReducedMotion()
  const movimento = emFolha ? (reduzir ? SHEET_OVERLAY : SHEET_CONTENT) : DIALOG_VARIANTS

  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        data-slot="select-content"
        position={position}
        align={align}
        sideOffset={sideOffset}
        collisionPadding={12}
        side="bottom"
        avoidCollisions={false}
        asChild
        {...props}
      >
        <motion.div
          ref={arrasto.ref}
          {...arrasto.props}
          data-hpv-folha={emFolha ? '' : undefined}
          {...movimento}
          className={cn(
            'hpv-popup text-popover-foreground relative h-auto overflow-x-hidden overflow-y-auto',
            emFolha
              ? cn(SHEET_BOTTOM_CLASSES, 'z-[90] max-h-[60dvh]!')
              : 'z-[90] max-h-(--radix-select-content-available-height) w-(--radix-select-trigger-width) max-w-[calc(100vw-1.5rem)] min-w-(--radix-select-trigger-width) origin-(--radix-select-content-transform-origin)',
            !emFolha &&
              position === 'popper' &&
              'data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1',
            className,
          )}
        >
          {emFolha ? <PopupAlca onPointerDown={arrasto.iniciarPelaAlca} /> : null}
          {emFolha ? <PopupFechar className="top-3.5" onFechar={() => mudar(false)} /> : null}
          {emFolha ? <div className="h-11 shrink-0" aria-hidden="true" /> : null}
          {emFolha ? null : <SelectScrollUpButton />}
          <SelectPrimitive.Viewport
            className={cn(
              'p-1.5',
              position === 'popper' &&
                'w-full min-w-[var(--radix-select-trigger-width)] scroll-my-1',
            )}
          >
            {children}
          </SelectPrimitive.Viewport>
          {emFolha ? null : <SelectScrollDownButton />}
        </motion.div>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  )
}

function SelectItem({
  className,
  children,
  ...props
}: ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "focus:bg-accent focus:text-accent-foreground [&_svg:not([class*='text-'])]:text-muted-foreground relative flex w-full cursor-default items-center gap-2 rounded-lg py-2 pr-8 pl-2.5 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2",
        className,
      )}
      {...props}
    >
      <span
        data-slot="select-item-indicator"
        className="absolute right-2 flex size-3.5 items-center justify-center"
      >
        <SelectPrimitive.ItemIndicator>
          <Check className="size-4" />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  )
}

function SelectScrollUpButton({
  className,
  ...props
}: ComponentProps<typeof SelectPrimitive.ScrollUpButton>) {
  return (
    <SelectPrimitive.ScrollUpButton
      data-slot="select-scroll-up-button"
      className={cn('flex cursor-default items-center justify-center py-1', className)}
      {...props}
    >
      <ChevronUp className="size-4" />
    </SelectPrimitive.ScrollUpButton>
  )
}

function SelectScrollDownButton({
  className,
  ...props
}: ComponentProps<typeof SelectPrimitive.ScrollDownButton>) {
  return (
    <SelectPrimitive.ScrollDownButton
      data-slot="select-scroll-down-button"
      className={cn('flex cursor-default items-center justify-center py-1', className)}
      {...props}
    >
      <ChevronDown className="size-4" />
    </SelectPrimitive.ScrollDownButton>
  )
}

export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue }
