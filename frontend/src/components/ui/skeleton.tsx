import type { ComponentProps } from 'react'

import { cn } from '@/utils/cn'

/** Bloco que pulsa enquanto o dado não chegou. */
function Skeleton({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="skeleton"
      className={cn('bg-accent block animate-pulse rounded-md', className)}
      {...props}
    />
  )
}

export { Skeleton }
