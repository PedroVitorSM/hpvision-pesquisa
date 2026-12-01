import { Check, ChevronDown, ChevronUp, ChevronsUpDown, LoaderCircle } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useMunicipalitySelection } from '@/features/municipalities/api'
import { buscar } from '@/utils/busca'
import { cn } from '@/utils/cn'

/** Quantos itens a lista desenha por vez; rolar até perto do fim traz mais. */
const LOTE = 120

function SetaDeRolagem({ direcao }: { direcao: 'cima' | 'baixo' }) {
  const Icone = direcao === 'cima' ? ChevronUp : ChevronDown
  return (
    <div
      aria-hidden="true"
      className="flex shrink-0 cursor-default items-center justify-center py-1"
    >
      <Icone className="size-4" />
    </div>
  )
}

interface MunicipalitySelectProps {
  id?: string
  value: string | null
  onChange: (id: string | null) => void
  placeholder?: string
  /** Restringe a lista a uma UF. */
  uf?: string | null
  className?: string
}

/**
 * Seletor de município — `C` de `MunicipalitySelect-D9tV0Gjq.js`.
 *
 * A lista inteira (5.570 nomes) vem uma vez e é filtrada aqui, sem acento e
 * sem caixa. Para não montar milhares de itens de uma vez, desenha em lotes de
 * 120 conforme a rolagem chega perto do fim; as setas no topo e no pé avisam
 * que há mais acima ou abaixo.
 */
export function MunicipalitySelect({
  id,
  value,
  onChange,
  placeholder = 'Todos os municípios',
  uf = null,
  className,
}: MunicipalitySelectProps) {
  const [aberto, setAberto] = useState(false)
  const [termo, setTermo] = useState('')
  const [rotulo, setRotulo] = useState<string | null>(null)
  const { data, isFetching } = useMunicipalitySelection('', uf)
  const visiveis = useMemo(
    () => buscar(data ?? [], termo, (municipio) => `${municipio.name} ${municipio.uf}`),
    [data, termo],
  )
  const buscando = termo.trim().length > 0
  const [limite, setLimite] = useState(LOTE)
  const lista = useRef<HTMLDivElement | null>(null)
  const observador = useRef<ResizeObserver | null>(null)
  const [setas, setSetas] = useState({ acima: false, abaixo: false })

  const medirSetas = useCallback(() => {
    const no = lista.current
    if (!no) return
    const { scrollTop, scrollHeight, clientHeight } = no
    const acima = scrollTop > 1
    const abaixo = scrollTop + clientHeight < scrollHeight - 1
    setSetas((atual) =>
      atual.acima === acima && atual.abaixo === abaixo ? atual : { acima, abaixo },
    )
  }, [])

  const carregarMais = useCallback(() => {
    const no = lista.current
    if (!no) return
    const { scrollTop, scrollHeight, clientHeight } = no
    if (scrollTop + clientHeight * 2 < scrollHeight) return
    setLimite((atual) => (atual >= visiveis.length ? atual : atual + LOTE))
  }, [visiveis.length])

  useEffect(() => {
    setLimite(LOTE)
  }, [termo, uf])

  const ligarLista = useCallback(
    (no: HTMLDivElement | null) => {
      observador.current?.disconnect()
      observador.current = null
      lista.current = no
      if (!no) return
      const novo = new ResizeObserver(() => medirSetas())
      novo.observe(no)
      if (no.firstElementChild) novo.observe(no.firstElementChild)
      observador.current = novo
      medirSetas()
    },
    [medirSetas],
  )

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          size="sm"
          role="combobox"
          aria-expanded={aberto}
          className={cn(
            'h-11 w-full justify-between rounded-xl px-3 font-normal sm:h-9',
            className,
          )}
        >
          <span className="truncate">
            {value ? (rotulo ?? 'Município selecionado') : placeholder}
          </span>
          <ChevronsUpDown className="size-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="z-[90] flex max-h-[min(70vh,26rem)] w-(--radix-popover-trigger-width) max-w-[calc(100vw-1.5rem)] min-w-0 flex-col overflow-hidden rounded-xl p-0"
        align="start"
      >
        <Command shouldFilter={false} className="flex min-h-0 flex-1 flex-col">
          <CommandInput
            autoFocus={false}
            placeholder="Buscar município..."
            value={termo}
            onValueChange={setTermo}
            aoLimpar={() => setTermo('')}
          />
          {setas.acima && <SetaDeRolagem direcao="cima" />}
          <CommandList
            ref={ligarLista}
            onScroll={() => {
              medirSetas()
              carregarMais()
            }}
          >
            {isFetching ? (
              <div className="text-small text-foreground-secondary flex items-center gap-2 px-3 py-4">
                <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                Buscando...
              </div>
            ) : (
              <CommandEmpty>
                {termo.trim().length < 2
                  ? 'Digite ao menos dois caracteres.'
                  : 'Nenhum município encontrado.'}
              </CommandEmpty>
            )}
            {buscando ? null : (
              <CommandItem
                value="todos"
                onSelect={() => {
                  onChange(null)
                  setRotulo(null)
                  setAberto(false)
                }}
              >
                <Check className={cn('size-4', value === null ? 'opacity-100' : 'opacity-0')} />
                {placeholder}
              </CommandItem>
            )}
            {visiveis.slice(0, limite).map((municipio) => (
              <CommandItem
                key={municipio.id}
                value={municipio.id}
                onSelect={() => {
                  onChange(municipio.id)
                  setRotulo(`${municipio.name} — ${municipio.uf}`)
                  setAberto(false)
                }}
              >
                <Check
                  className={cn('size-4', value === municipio.id ? 'opacity-100' : 'opacity-0')}
                />
                {municipio.name} — {municipio.uf}
              </CommandItem>
            ))}
          </CommandList>
          {setas.abaixo && <SetaDeRolagem direcao="baixo" />}
        </Command>
      </PopoverContent>
    </Popover>
  )
}
