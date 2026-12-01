import { useQuery } from '@tanstack/react-query'
import { CalendarClock, Info } from 'lucide-react'

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { dataService } from '@/services'
import { queryKeys } from '@/services/queryKeys'

/**
 * O limite dos dados: até que mês a base está completa em todo o país. Vem da API (calculado dos
 * dados mensais), e a lista de meses que não vieram no extrato, quando houver, abre no (i).
 * Fica na barra de recorte de toda tela de análise: o número que a pessoa lê vale até aqui.
 */
export function AvisoDeCompletude() {
  const { data } = useQuery({
    queryKey: queryKeys.completude(),
    queryFn: dataService.completude,
    staleTime: 60 * 60_000,
  })
  if (!data) return null

  const ate = data.completoAte ?? data.ultimoMesCompleto
  const temBuraco = data.lacunas.length > 0
  return (
    <p className="text-foreground-secondary flex min-w-0 items-start gap-2 text-xs">
      <CalendarClock
        className="text-foreground-muted mt-0.5 size-3.5 shrink-0"
        aria-hidden="true"
      />
      <span>
        {ate ? (
          <>
            <span className="sm:hidden">
              Completo até <strong className="text-foreground">{ate.rotulo}</strong>
              {data.ultimoMesComDado && data.ultimoMesComDado.rotulo !== ate.rotulo
                ? ` (${data.ultimoMesComDado.rotulo} parcial)`
                : ''}
            </span>
            <span className="hidden sm:inline">
              Dados completos em todo o país até{' '}
              <strong className="text-foreground">{ate.rotulo}</strong>
              {data.ultimoMesComDado && data.ultimoMesComDado.rotulo !== ate.rotulo
                ? `; ${data.ultimoMesComDado.rotulo} ainda é parcial`
                : ''}
              .
            </span>
          </>
        ) : (
          'Sem série mensal completa na base.'
        )}{' '}
        <span className="hidden sm:inline">
          A aplicação lista de {data.anoInicial} a {data.anoFinal}.
        </span>
      </span>
      {temBuraco ? (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="Meses sem dado completo"
              className="text-foreground-muted hover:text-foreground inline-flex size-6 items-center justify-center rounded-full"
            >
              <Info className="size-3.5" aria-hidden="true" />
            </button>
          </PopoverTrigger>
          <PopoverContent
            side="bottom"
            align="start"
            className="w-[min(22rem,calc(100vw-2rem))] space-y-2"
          >
            <p className="text-sm font-semibold">Meses sem dado completo</p>
            <ul className="text-foreground-secondary space-y-1 text-xs">
              {data.lacunas.map((l) => (
                <li key={`${l.ano}-${l.mes}`}>
                  <strong className="text-foreground">{l.rotulo}</strong>: {l.motivo}
                </li>
              ))}
            </ul>
          </PopoverContent>
        </Popover>
      ) : null}
    </p>
  )
}
