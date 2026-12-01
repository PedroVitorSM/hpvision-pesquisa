import { Slot } from 'radix-ui'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { cn } from '@/utils/cn'

/**
 * Botão da plataforma — cantos arredondados em pílula, alvo mínimo de 40px.
 *
 * As variantes saem do gabarito (`dist`): `default` é a primária, `outline` é a
 * secundária com borda. `size` cobre de `xs` (dentro de tabela) a `icon-lg`.
 */
const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors duration-150 active:scale-[0.98] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-4 cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        destructive:
          'bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/30',
        outline: 'border border-border-strong bg-surface text-foreground hover:bg-surface-alt',
        secondary: 'border border-border bg-surface-alt text-foreground hover:bg-surface-sunken',
        ghost:
          'text-foreground-secondary hover:bg-surface-alt hover:text-foreground active:bg-surface-sunken',
        link: 'text-primary underline-offset-4 hover:underline font-semibold',
      },
      size: {
        default: 'h-10 px-5 py-2 has-[>svg]:px-4',
        xs: 'h-7 gap-1 px-2.5 text-xs has-[>svg]:px-2 [&_svg:not([class*="size-"])]:size-3',
        sm: 'h-9 gap-1.5 px-4 has-[>svg]:px-3',
        lg: 'h-11 px-7 has-[>svg]:px-5',
        /* Mobile first: 44 px de alvo de toque no celular, compacto a partir de `sm`. */
        toque: 'h-11 gap-1.5 px-4 has-[>svg]:px-3 sm:h-9',
        'icone-toque': 'size-11 sm:size-9',
        icon: 'size-10',
        'icon-xs': 'size-7 [&_svg:not([class*="size-"])]:size-3',
        'icon-sm': 'size-8',
        'icon-lg': 'size-10',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export interface ButtonProps extends ComponentProps<'button'>, VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Slot : 'button'
  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
