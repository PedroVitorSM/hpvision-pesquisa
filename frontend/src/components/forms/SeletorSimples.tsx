import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/utils/cn'

export interface OpcaoDoSeletor {
  value: string
  label: string
}

/**
 * Seletor estilizado no lugar do `<select>` nativo: a lista abre para baixo, no
 * tom dos flutuantes, e funciona com `value` controlado ou com `defaultValue`
 * dentro de um formulário (`name`). O Radix não aceita valor vazio, então as
 * opções precisam de um `value` não vazio.
 */
export function SeletorSimples({
  value,
  defaultValue,
  onChange,
  opcoes,
  ariaLabel,
  name,
  className,
}: {
  value?: string
  defaultValue?: string
  onChange?: (valor: string) => void
  opcoes: OpcaoDoSeletor[]
  ariaLabel?: string
  name?: string
  className?: string
}) {
  return (
    <Select value={value} defaultValue={defaultValue} onValueChange={onChange} name={name}>
      <SelectTrigger aria-label={ariaLabel} className={cn('h-10 w-full min-w-0', className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {opcoes.map((opcao) => (
          <SelectItem key={opcao.value} value={opcao.value}>
            {opcao.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
