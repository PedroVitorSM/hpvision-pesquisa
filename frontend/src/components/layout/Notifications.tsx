import { useQuery } from '@tanstack/react-query'
import { CheckCheck, TriangleAlert, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { Button } from '@/components/ui/button'
import { Link } from '@/components/ui/link'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { SEVERITY_META } from '@/constants/risk'
import { DetalhesDoAlerta } from '@/features/alerts/componentes/DetalhesDoAlerta'
import { CONSULTA_DE_ALERTAS, useMarcarTodosLidos } from '@/features/alerts/hooks/useAlertas'
import { ChaveDeAvisos } from '@/components/layout/ChaveDeAvisos'
import { isAfterClear, useAlertsStore } from '@/stores/alertsStore'
import { useUIStore } from '@/stores/uiStore'
import { formatRelativeTime } from '@/utils/format'

/**
 * Painel de notificações do cabeçalho — `mp` do gabarito.
 *
 * Lê a mesma consulta da página de Alertas (ao vivo, a cada minuto), só os não
 * resolvidos. Cada item diz o que é, onde, o valor, a fonte e a data do dado.
 * A contagem de não lidas é filtrada pelo marco da última limpeza: limpar aqui
 * zera o painel, e um alerta novo — gerado depois da limpeza — volta sozinho.
 */
export function Notifications() {
  const aberto = useUIStore((state) => state.notificationsOpen)
  const setAberto = useUIStore((state) => state.setNotificationsOpen)
  const clearedAt = useAlertsStore((state) => state.clearedAt)
  const limpar = useAlertsStore((state) => state.clear)

  const { data, isPending, isError, error, refetch } = useQuery(CONSULTA_DE_ALERTAS)
  const lerTodos = useMarcarTodosLidos()

  const visiveis = (data ?? []).filter(
    (alerta) => !alerta.resolved && isAfterClear(alerta.createdAt, clearedAt),
  )
  const naoLidas = visiveis.filter((alerta) => !alerta.read).length

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={naoLidas > 0 ? `Alertas (${naoLidas} não lidos)` : 'Alertas'}
          className="text-foreground-secondary relative rounded-full"
        >
          <TriangleAlert className="size-4" />
          {naoLidas > 0 ? (
            <span
              aria-hidden="true"
              className="bg-status-critical ring-surface absolute top-2 right-2 size-2 rounded-full ring-2"
            />
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(380px,calc(100vw-1.5rem))] px-0 pt-0 md:p-0">
        <div className="border-border space-y-2 border-b px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-body-sm text-foreground font-semibold">Alertas</p>
            {naoLidas > 0 ? (
              <span className="bg-accent text-micro text-foreground rounded-full px-2 py-0.5 font-medium whitespace-nowrap">
                {naoLidas} não {naoLidas === 1 ? 'lido' : 'lidos'}
              </span>
            ) : null}
          </div>
          {visiveis.length > 0 ? (
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 gap-1.5 px-2"
                disabled={naoLidas === 0 || lerTodos.isPending}
                onClick={() => lerTodos.mutate()}
                aria-label="Marcar todos os alertas como lidos"
              >
                <CheckCheck className="size-3.5" aria-hidden="true" />
                Marcar lidos
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 gap-1.5 px-2"
                onClick={() => {
                  limpar()
                  toast.success('Alertas ocultados. Novos alertas continuam aparecendo.')
                }}
                aria-label="Limpar alertas"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                Limpar
              </Button>
            </div>
          ) : null}
        </div>

        <div className="hpv-scroll-hidden max-h-[58dvh] overflow-y-auto px-2 py-1.5 md:max-h-[420px]">
          {isPending ? (
            <ul className="space-y-3 p-2">
              {[0, 1, 2].map((index) => (
                <li key={index} className="space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/2" />
                </li>
              ))}
            </ul>
          ) : isError ? (
            <div className="p-2">
              <ErrorState compact error={error} onRetry={() => void refetch()} />
            </div>
          ) : visiveis.length ? (
            <ul className="space-y-1.5">
              {visiveis.map((alerta) => (
                <li key={alerta.id}>
                  <Link
                    to="/alertas"
                    onClick={() => setAberto(false)}
                    className="border-border/70 bg-surface shadow-card-alt hover:bg-surface-raised hover:border-border-strong block rounded-2xl border px-3 py-2.5 transition-colors"
                  >
                    <p className="text-micro text-foreground-secondary flex items-center justify-between gap-2">
                      <span className="font-semibold">{SEVERITY_META[alerta.severity].label}</span>
                      <span className="text-foreground-muted">
                        {formatRelativeTime(alerta.createdAt)}
                      </span>
                    </p>
                    <p className="text-body-sm text-foreground mt-1 flex items-start gap-2 font-medium">
                      {alerta.read ? null : (
                        <span
                          className="bg-primary mt-1.5 size-1.5 shrink-0 rounded-full"
                          aria-hidden="true"
                        />
                      )}
                      <span>{alerta.title}</span>
                      {alerta.read ? null : <span className="sr-only">(não lida)</span>}
                    </p>
                    <DetalhesDoAlerta alerta={alerta} resumido className="mt-1.5" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-2">
              <EmptyState
                compact
                icon={TriangleAlert}
                title="Nenhum alerta"
                description="Você será avisado quando um indicador acompanhado mudar."
              />
            </div>
          )}
        </div>

        <div className="border-border space-y-2 border-t p-2">
          <ChaveDeAvisos compacta className="w-full" />
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="w-full"
            onClick={() => setAberto(false)}
          >
            <Link to="/alertas">Ver todas</Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
