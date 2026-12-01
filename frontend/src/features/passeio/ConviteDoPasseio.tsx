import { motion } from 'motion/react'
import { useLocation } from 'react-router'

import { AvatarDaNira } from './AvatarDaNira'
import { iniciarPasseio, usePasseio } from './passeioStore'
import { VERSAO_DO_PASSEIO } from './roteiro'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'

/**
 * Convite da Nira para o passeio (decisão 021). Nunca começa sozinho: aparece uma vez, para
 * quem nunca viu esta versão, depois que as preferências do servidor chegaram (senão piscaria
 * para quem já viu). O aviso de cookies só existe nas telas de entrada, nunca aqui. "Agora não" conta como visto.
 */
export function useConviteVisivel(): boolean {
  const logado = useAuthStore((s) => s.user !== null)
  const prontas = useUIStore((s) => s.preferenciasProntas)
  const visto = useUIStore((s) => s.passeioVisto)
  const passeioAtivo = usePasseio((s) => s.ativo)
  const { pathname } = useLocation()
  const naNira = pathname === '/iris' || pathname.startsWith('/iris/')

  return logado && prontas && visto !== VERSAO_DO_PASSEIO && !passeioAtivo && !naNira
}

export function ConviteDoPasseio() {
  if (!useConviteVisivel()) return null

  /* z-[55]: acima do menu lateral (40) e da busca (50), abaixo do carregamento (60) e dos modais
     (70/80). Com um modal aberto o convite fica atrás do fundo escuro, como o resto da página
     (o Radix desliga o clique fora do modal). */
  return (
    <motion.section
      aria-label="Convite da Nira"
      className="bg-surface text-foreground border-border shadow-raised fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] left-4 z-[55] flex w-[min(22rem,calc(100vw-2rem))] gap-3.5 rounded-2xl border p-4 sm:right-auto lg:left-[104px]"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.6, ease: [0.23, 1, 0.32, 1] }}
    >
      <AvatarDaNira apontandoPara="centro" className="shrink-0" />
      <div className="min-w-0">
        <p className="font-display text-base leading-tight font-semibold">
          Quer um passeio de 2 minutos?
        </p>
        <p className="text-foreground-secondary mt-1 text-sm leading-snug">
          Eu te mostro onde fica cada coisa na plataforma.
        </p>
        <div className="mt-3 flex gap-2">
          <Button size="sm" onClick={() => iniciarPasseio()} className="active:scale-[0.97]">
            Começar
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => useUIStore.getState().marcarPasseioVisto(VERSAO_DO_PASSEIO)}
            className="active:scale-[0.97]"
          >
            Agora não
          </Button>
        </div>
      </div>
    </motion.section>
  )
}
