import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/**
 * Junta classes resolvendo conflitos do Tailwind.
 *
 * O `tailwind-merge` precisa ser ensinado sobre a escala tipográfica do
 * HPVISION (item 8). Sem isso ele não distingue `text-display` (tamanho) de
 * `text-foreground` (cor): trata as duas como a mesma família e descarta a
 * primeira — o componente perde o tamanho sem nenhum aviso, e o bug só aparece
 * olhando a tela.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: ['display', 'h1', 'h2', 'h3', 'body', 'body-sm', 'small', 'micro'] }],
    },
  },
})

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
