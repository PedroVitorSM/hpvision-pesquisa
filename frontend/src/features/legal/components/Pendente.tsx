import type { ReactNode } from 'react'

/**
 * Marca de campo a preencher — `Zg` do gabarito.
 *
 * Os documentos legais vêm com os espaços que dependem do operador (razão
 * social, CNPJ, prazo de retenção) visíveis, e não vazios: dá para saber o que
 * falta sem adivinhar.
 */
export function Pendente({ children }: { children: ReactNode }) {
  return (
    <mark className="bg-tint-warning text-tint-warning-fg rounded px-1.5 py-0.5 font-medium">
      [a preencher: {children}]
    </mark>
  )
}
