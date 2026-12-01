import { CheckCheck, RotateCcw, Trash2, TriangleAlert } from 'lucide-react'

import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import { Aviso } from '@/features/alerts/componentes/caixa/Aviso'
import { FILTROS, useAlertas, useMarcarTodosLidos } from '@/features/alerts/hooks/useAlertas'
import { ChaveDeAvisos } from '@/components/layout/ChaveDeAvisos'
import { cn } from '@/utils/cn'

/** Alertas: os quatro recortes com contagem, a caixa de avisos e o limpar/restaurar local. */
export function AlertsPage() {
  const a = useAlertas()
  const lerTodos = useMarcarTodosLidos()
  const naoLidos = a.contagem('nao-lidos')

  const restaurar = (
    <Button
      variant="outline"
      size="toque"
      onClick={() => {
        a.restaurar()
        toast.success('Alertas restaurados.')
      }}
    >
      <RotateCcw className="size-4" aria-hidden="true" />
      Restaurar alertas
    </Button>
  )

  return (
    <div className="hpv-page">
      <PageHeader
        title="Alertas"
        description="Avisos gerados por regras sobre os dados reais da base (cobertura abaixo de 70% e lacuna acima de 20 mil pessoas), com o valor, a fonte e a data de cada um. Nada aqui é sorteado."
        actions={
          <>
            <ChaveDeAvisos />
            {naoLidos > 0 ? (
              <Button
                variant="outline"
                size="toque"
                disabled={lerTodos.isPending}
                onClick={() => lerTodos.mutate()}
              >
                <CheckCheck className="size-4" aria-hidden="true" />
                Marcar todos como lidos
              </Button>
            ) : null}
            {a.foramLimpos ? (
              restaurar
            ) : a.vigentes.length > 0 ? (
              <Button
                variant="outline"
                size="toque"
                onClick={() => {
                  a.limpar()
                  toast.success('Alertas ocultados. Use "Restaurar" para voltar a vê-los.')
                }}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Limpar alertas
              </Button>
            ) : null}
          </>
        }
      />

      {a.isError ? (
        <ErrorState error={a.error} onRetry={() => void a.refetch()} />
      ) : (
        <>
          <div
            role="group"
            aria-label="Recorte dos alertas"
            className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
          >
            {FILTROS.map((f) => {
              const ativo = a.filtro === f.value
              return (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => a.setFiltro(f.value)}
                  aria-pressed={ativo}
                  className={cn(
                    'focus-visible:ring-ring flex min-h-11 items-center justify-between gap-3 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none sm:justify-start',
                    ativo
                      ? 'border-foreground bg-foreground text-background'
                      : 'border-border bg-surface text-foreground hover:bg-surface-alt',
                  )}
                >
                  {f.label}
                  <span
                    className={cn(
                      'text-xs tabular-nums',
                      ativo ? 'opacity-80' : 'text-foreground-muted',
                    )}
                  >
                    {a.isPending ? '…' : a.contagem(f.value)}
                  </span>
                </button>
              )
            })}
          </div>

          {a.isPending ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-32 w-full rounded-xl" />
              ))}
            </div>
          ) : a.foramLimpos ? (
            <EmptyState
              icon={TriangleAlert}
              title="Alertas limpos"
              description="Você marcou como vistos os avisos existentes. Novos alertas continuam aparecendo normalmente."
              action={restaurar}
            />
          ) : a.filtrados.length === 0 ? (
            <EmptyState
              icon={TriangleAlert}
              title={a.vigentes.length === 0 ? 'Nenhum alerta registrado' : 'Nada neste recorte'}
              description={
                a.vigentes.length === 0
                  ? 'Alertas são abertos pela administração quando um indicador exige atenção. Assim que houver um, ele aparece aqui.'
                  : 'Nenhum aviso corresponde ao filtro selecionado.'
              }
              action={
                a.vigentes.length === 0 ? undefined : (
                  <Button variant="outline" size="toque" onClick={() => a.setFiltro('todos')}>
                    Limpar filtro
                  </Button>
                )
              }
            />
          ) : (
            <ul className="hpv-lista-longa grid gap-3 xl:grid-cols-2">
              {a.filtrados.map((alerta) => (
                <li key={alerta.id}>
                  <Aviso alerta={alerta} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
