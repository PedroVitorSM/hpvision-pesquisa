import { CircleCheck } from 'lucide-react'

import { BOTAO_CONTORNO, CabecalhoDoCartao } from '@/components/ui/sign-in'

/** Fim do cadastro sem cargo livre: o e-mail está confirmado e a administração aprova. */
export function AguardandoAprovacao({
  aviso,
  onVoltar,
}: {
  aviso: string | null
  onVoltar: () => void
}) {
  return (
    <div className="flex flex-col gap-7">
      <span className="bg-tint-good text-tint-good-fg flex size-11 items-center justify-center rounded-full">
        <CircleCheck className="size-5" aria-hidden="true" />
      </span>
      <CabecalhoDoCartao titulo="Quase lá">
        {aviso ?? 'E-mail confirmado. A administração aprova o seu acesso.'}
      </CabecalhoDoCartao>
      <button type="button" onClick={onVoltar} className={BOTAO_CONTORNO}>
        Voltar para entrar
      </button>
    </div>
  )
}
