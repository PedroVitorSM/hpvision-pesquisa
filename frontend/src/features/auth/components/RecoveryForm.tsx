import { ArrowLeft } from 'lucide-react'
import type { FormEvent } from 'react'

import {
  AvisoDeAcesso,
  BOTAO_PRINCIPAL,
  CabecalhoDoCartao,
  CampoDeAcesso,
  rotuloDeEnvio,
} from '@/components/ui/sign-in'

interface RecoveryFormProps {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onVoltar: () => void
  erro?: string | null
  enviando?: boolean
  rateLimitSeconds?: number
}

/** Esqueci a senha — o e-mail recebe um código, e a senha nova vai junto dele. */
export function RecoveryForm({
  onSubmit,
  onVoltar,
  erro,
  enviando,
  rateLimitSeconds = 0,
}: RecoveryFormProps) {
  const bloqueado = rateLimitSeconds > 0

  return (
    <div className="flex flex-col gap-7">
      <button
        type="button"
        onClick={onVoltar}
        className="text-foreground-secondary hover:text-foreground inline-flex w-fit items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Voltar para entrar
      </button>

      <CabecalhoDoCartao titulo="Esqueci a senha">
        Enviamos um código para o seu e-mail. Com ele você escolhe uma senha nova.
      </CabecalhoDoCartao>

      {erro ? <AvisoDeAcesso tipo="erro">{erro}</AvisoDeAcesso> : null}

      <form className="grid gap-5" onSubmit={onSubmit} autoComplete="on">
        <CampoDeAcesso
          rotulo="E-mail da conta"
          id="recuperar-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="Digite o seu e-mail"
          disabled={bloqueado}
          autoFocus
        />
        <button type="submit" disabled={enviando || bloqueado} className={BOTAO_PRINCIPAL}>
          {rotuloDeEnvio(rateLimitSeconds, enviando, 'Enviando…', 'Enviar código')}
        </button>
      </form>
    </div>
  )
}
