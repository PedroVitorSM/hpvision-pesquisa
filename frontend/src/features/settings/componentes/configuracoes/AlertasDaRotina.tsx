import { BellRing } from 'lucide-react'
import { toast } from 'sonner'

import { ROLE_LABELS } from '@/constants/permissions'
import type { ROLE_EXPERIENCE } from '@/constants/roleExperience'
import { GrupoDeAjustes } from '@/features/settings/componentes/configuracoes/GrupoDeAjustes'
import { useUIStore } from '@/stores/uiStore'
import { cn } from '@/utils/cn'

import type { User } from '@/types/auth'

export type Experiencia = (typeof ROLE_EXPERIENCE)[keyof typeof ROLE_EXPERIENCE]

/** Os sinais que o cargo sugere acompanhar. A linha inteira é o alvo de toque da chave. */
export function AlertasDaRotina({
  user,
  experiencia,
}: {
  user: User | null
  experiencia: Experiencia
}) {
  const alertas = useUIStore((s) => s.alertas)
  const setAlerta = useUIStore((s) => s.setAlerta)
  const avisos = useUIStore((s) => s.avisosDeAlertaNaTela)
  const setAvisos = useUIStore((s) => s.setAvisosDeAlertaNaTela)

  return (
    <GrupoDeAjustes
      titulo="Alertas da minha rotina"
      Icone={BellRing}
      descricao={`O HPVISION sugere estes sinais com base no cargo de ${user ? ROLE_LABELS[user.role].toLowerCase() : 'visualizador'}. Eles chegam na central de alertas e no resumo do painel.`}
    >
      <ul className="divide-border -my-1 divide-y">
        <li>
          <button
            type="button"
            role="switch"
            aria-checked={avisos}
            onClick={() => {
              setAvisos(!avisos)
              toast.success(
                avisos
                  ? 'Avisos na tela silenciados. Os alertas seguem na central de alertas.'
                  : 'Avisos de alerta voltaram a aparecer na tela.',
              )
            }}
            className="focus-visible:ring-ring flex min-h-12 w-full items-center justify-between gap-4 rounded-md py-2 text-left focus-visible:ring-2 focus-visible:outline-none"
          >
            <span className="min-w-0">
              <span className="text-foreground block text-sm font-medium">
                Avisar na tela quando chegar alerta crítico
              </span>
              <span className="text-foreground-muted block text-xs">
                Desligado, os alertas aparecem só na central de alertas e no sino, sem saltar na tela.
              </span>
            </span>
            <span
              aria-hidden="true"
              className={cn(
                'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
                avisos ? 'bg-primary' : 'bg-surface-sunken border-border border',
              )}
            >
              <span
                className={cn(
                  'inline-block size-4.5 rounded-full transition-transform',
                  avisos ? 'bg-primary-foreground translate-x-5.5' : 'bg-foreground-muted translate-x-1',
                )}
              />
            </span>
          </button>
        </li>
        {experiencia.defaultNotifications.map((sinal, i) => {
          const ligado = alertas[sinal] ?? i < 2
          return (
            <li key={sinal}>
              <button
                type="button"
                role="switch"
                aria-checked={ligado}
                onClick={() => {
                  setAlerta(sinal, !ligado)
                  toast.success(
                    ligado ? `Alerta "${sinal}" desativado.` : `Alerta "${sinal}" ativado.`,
                  )
                }}
                className="focus-visible:ring-ring flex min-h-12 w-full items-center justify-between gap-4 rounded-md py-2 text-left focus-visible:ring-2 focus-visible:outline-none"
              >
                <span className="text-foreground text-sm font-medium">{sinal}</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
                    ligado ? 'bg-primary' : 'bg-surface-sunken border-border border',
                  )}
                >
                  <span
                    className={cn(
                      'inline-block size-4.5 rounded-full transition-transform',
                      ligado
                        ? 'bg-primary-foreground translate-x-5.5'
                        : 'bg-foreground-muted translate-x-1',
                    )}
                  />
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </GrupoDeAjustes>
  )
}
