import { PlugZap } from 'lucide-react'

import { NavLink } from '@/components/ui/link'

/**
 * A Nira sem motor: dito com todas as letras, no lugar da caixa de pergunta.
 * Nenhuma pergunta sai daqui enquanto o servidor não tiver quem responda.
 */
export function SemMotor({ detalhe }: { detalhe?: string | null }) {
  return (
    <section
      role="status"
      aria-label="Nira sem motor"
      className="border-iris-borda bg-iris-painel mx-auto w-full max-w-3xl rounded-2xl border p-5"
    >
      <div className="flex items-start gap-3">
        <span className="bg-tint-warning text-tint-warning-fg flex size-9 shrink-0 items-center justify-center rounded-lg">
          <PlugZap className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 space-y-1.5">
          <h2 className="text-iris-texto text-body-sm font-semibold">
            A Nira está sem motor nesta instalação
          </h2>
          <p className="text-iris-texto-2 text-small">
            Nenhum provedor de IA está ligado, então não há quem responda às perguntas agora. Nada é
            enviado a serviços externos. As conversas anteriores continuam disponíveis para leitura.
          </p>
          {detalhe ? (
            <p className="text-iris-texto-3 text-micro">Resposta do servidor: {detalhe}</p>
          ) : null}
          <p className="text-small pt-1">
            <NavLink
              to="/iris/historico"
              className="text-iris-texto font-semibold underline-offset-4 hover:underline"
            >
              Ver o histórico
            </NavLink>
          </p>
        </div>
      </div>
    </section>
  )
}
