import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { TriangleAlert, X } from 'lucide-react'
import { toast } from 'sonner'

import { SEVERITY_META } from '@/constants/risk'
import { DetalhesDoAlerta } from '@/features/alerts/componentes/DetalhesDoAlerta'
import { CONSULTA_DE_ALERTAS } from '@/features/alerts/hooks/useAlertas'
import { isAfterClear, useAlertsStore } from '@/stores/alertsStore'
import { useConviteVisivel } from '@/features/passeio/ConviteDoPasseio'
import { usePasseio } from '@/features/passeio/passeioStore'
import { useUIStore } from '@/stores/uiStore'

/**
 * Aviso lateral do alerta mais recente de alta prioridade (com quantos mais há).
 *
 * Era um cartão próprio, fixo no canto, que disputava o mesmo lugar dos avisos
 * do Sonner e voltava a cada visita (o "dispensado" morria com o componente).
 * Agora é um aviso do próprio Sonner: empilha com os outros sem sobrepor, tem
 * `id` do alerta (não duplica) e o que foi visto fica em `alertsStore`.
 *
 * Quem prefere silêncio desliga em Configurações (ou pelo botão "Silenciar" do próprio aviso): os
 * alertas continuam na central de alertas e no sino, só não saltam na tela.
 *
 * Só salta para alerta real, não lido, não resolvido, crítico ou elevado.
 */
export function AlertaToastLateral() {
  const navigate = useNavigate()
  const clearedAt = useAlertsStore((state) => state.clearedAt)
  const dispensados = useAlertsStore((state) => state.dispensados)
  const dispensar = useAlertsStore((state) => state.dispensar)
  const avisar = useUIStore((state) => state.avisosDeAlertaNaTela)
  /* Com o passeio da Nira ou o convite dela na tela, nenhum aviso salta por cima: ele espera,
     sem ser dado por visto, e aparece quando a tela fica livre (decisão 021). No primeiro login
     espera também as preferências do servidor: são elas que dizem se o convite vai aparecer. */
  const preferenciasProntas = useUIStore((state) => state.preferenciasProntas)
  const emPasseio = usePasseio((state) => state.ativo)
  const conviteNaTela = useConviteVisivel()
  const telaLivre = preferenciasProntas && !emPasseio && !conviteNaTela
  const { data } = useQuery(CONSULTA_DE_ALERTAS)

  const pendentes = (data ?? []).filter(
    (a) =>
      !a.read &&
      !a.resolved &&
      (a.severity === 'critico' || a.severity === 'elevado') &&
      !dispensados.includes(a.id) &&
      isAfterClear(a.createdAt, clearedAt),
  )
  const destaque = avisar && telaLivre ? pendentes[0] : undefined
  /* Fechar ou ver o aviso dá por vistos TODOS os pendentes de agora: sem isso
     cada um saltava em seguida ao outro. Só alerta que chegar depois avisa. */
  const idsPendentes = pendentes.map((a) => a.id).join(',')

  /* O aviso que estava na tela quando ela deixou de estar livre (o passeio começou) sai sem
     contar como visto — o Sonner chama o onDismiss até quando quem fecha é o código — e volta
     quando a tela se libera. */
  const naTela = useRef<string | null>(null)
  const recolhendo = useRef(false)
  useEffect(() => {
    recolhendo.current = !telaLivre
    if (!telaLivre && naTela.current) {
      toast.dismiss(naTela.current)
      naTela.current = null
    }
  }, [telaLivre])

  useEffect(() => {
    if (!destaque) return
    const id = `alerta-${destaque.id}`
    naTela.current = id
    const darPorVistos = () => {
      if (naTela.current === id) naTela.current = null
      if (!recolhendo.current) idsPendentes.split(',').forEach(dispensar)
    }
    const meta = SEVERITY_META[destaque.severity]
    const outros = idsPendentes.split(',').length - 1
    toast.custom(
      (idDoAviso) => (
        <div
          role="alert"
          className="hpv-aviso-de-alerta border-border bg-popover text-popover-foreground shadow-raised w-[min(26rem,calc(100vw-2rem))] max-w-full rounded-2xl border p-4"
        >
          <div className="flex items-start gap-3">
            <TriangleAlert
              className="text-status-serious mt-0.5 size-5 shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold break-words">
                {meta.label}: {destaque.title}
              </p>
              <DetalhesDoAlerta alerta={destaque} className="mt-2" />
              {outros > 0 ? (
                <p className="text-micro mt-2 font-medium">
                  E mais {outros} {outros === 1 ? 'alerta' : 'alertas'} de alta prioridade.
                </p>
              ) : null}
            </div>
            <button
              type="button"
              aria-label="Fechar aviso"
              onClick={() => {
                darPorVistos()
                toast.dismiss(idDoAviso)
              }}
              className="text-foreground-muted hover:text-foreground -mt-1 -mr-1 flex size-8 shrink-0 items-center justify-center rounded-full"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                darPorVistos()
                toast.dismiss(idDoAviso)
                useUIStore.getState().setAvisosDeAlertaNaTela(false)
                toast.success('Avisos silenciados', {
                  description:
                    'Os alertas continuam na central de alertas. Reative em Configurações.',
                })
              }}
              className="border-border text-foreground-secondary hover:bg-surface-alt min-h-10 rounded-full border px-4 text-sm font-medium sm:min-h-9"
            >
              Silenciar avisos
            </button>
            <button
              type="button"
              onClick={() => {
                darPorVistos()
                toast.dismiss(idDoAviso)
                void navigate('/alertas')
              }}
              className="bg-primary text-primary-foreground min-h-10 rounded-full px-4 text-sm font-semibold sm:min-h-9"
            >
              Ver alerta
            </button>
          </div>
        </div>
      ),
      { id, duration: 15_000, onDismiss: darPorVistos, onAutoClose: darPorVistos },
    )
  }, [destaque, idsPendentes, dispensar, navigate])

  return null
}
