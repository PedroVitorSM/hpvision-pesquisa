import { Check, ChevronsUpDown } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { buscar } from '@/utils/busca'
import { cn } from '@/utils/cn'

/** A partir de quantas opções a busca aparece sozinha. */
const BUSCA_A_PARTIR_DE = 10

export interface Opcao {
  value: string
  label: string
}

interface SeletorComBuscaProps {
  id?: string
  value: string
  onChange: (valor: string) => void
  options: readonly Opcao[]
  placeholderDaBusca?: string
  /** O texto do gatilho enquanto nada foi escolhido. */
  placeholder?: string
  /** Força a busca ligada ou desligada; sem isto, liga com 10 opções ou mais. */
  busca?: boolean
  disabled?: boolean
  className?: string
  /** O nome acessível do gatilho quando não há <label htmlFor>. */
  'aria-label'?: string
  'aria-labelledby'?: string
}

/**
 * Lista suspensa com busca — `y` de `SeletorComBusca-BW4Bni0O.js`.
 *
 * A busca ignora acento e caixa (`buscar`) e some quando a lista é curta: com
 * poucas opções, um campo de texto só atrapalha.
 */
export function SeletorComBusca({
  id,
  value,
  onChange,
  options,
  placeholderDaBusca,
  placeholder,
  busca,
  disabled,
  className,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby,
}: SeletorComBuscaProps) {
  const comBusca = busca ?? options.length >= BUSCA_A_PARTIR_DE
  const [aberto, setAberto] = useState(false)
  const [termo, setTermo] = useState('')
  const rotulo = options.find((opcao) => opcao.value === value)?.label ?? ''
  const visiveis = useMemo(() => buscar(options, termo, (opcao) => opcao.label), [options, termo])

  return (
    <Popover
      open={aberto}
      onOpenChange={(valor) => {
        setAberto(valor)
        if (!valor) setTermo('')
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          size="sm"
          role="combobox"
          aria-expanded={aberto}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledby}
          disabled={disabled}
          className={cn(
            'h-11 w-full justify-between rounded-xl px-3 font-normal sm:h-9',
            className,
          )}
        >
          <span className={cn('truncate', !rotulo && 'text-foreground-muted')}>
            {rotulo || placeholder}
          </span>
          <ChevronsUpDown className="size-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="z-[90] flex max-h-[min(70vh,28rem)] min-w-0 flex-col overflow-hidden rounded-2xl p-0 data-[hpv-folha]:w-auto data-[hpv-folha]:max-w-xl md:w-(--radix-popover-trigger-width) md:min-w-[220px]"
        align="start"
      >
        <Command shouldFilter={false} className="flex min-h-0 flex-1 flex-col">
          {comBusca ? (
            <CommandInput
              autoFocus={false}
              placeholder={placeholderDaBusca}
              value={termo}
              onValueChange={setTermo}
              aoLimpar={() => setTermo('')}
            />
          ) : null}
          <CommandList className="p-1.5">
            {visiveis.length === 0 ? <CommandEmpty>Nada encontrado.</CommandEmpty> : null}
            {visiveis.map((opcao) => (
              <CommandItem
                key={opcao.value}
                value={opcao.value}
                onSelect={() => {
                  onChange(opcao.value)
                  setAberto(false)
                }}
                className={cn(
                  'text-body-sm flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 transition-colors',
                  value === opcao.value
                    ? 'bg-primary/10 text-primary font-semibold'
                    : 'text-foreground hover:bg-accent',
                )}
              >
                <Check
                  className={cn(
                    'size-4 shrink-0',
                    value === opcao.value ? 'text-primary opacity-100' : 'opacity-0',
                  )}
                />
                <span className="truncate">{opcao.label}</span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
