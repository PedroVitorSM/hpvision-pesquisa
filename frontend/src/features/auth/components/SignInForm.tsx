import { ActionLink } from '@/components/ui/link'
import type { FormEvent } from 'react'

import {
  AvisoDeAcesso,
  BOTAO_CONTORNO,
  BOTAO_PRINCIPAL,
  CabecalhoDoCartao,
  CampoDeAcesso,
  CampoDeSenha,
  Divisoria,
  GoogleIcon,
  LINK_DE_TEXTO,
  rotuloDeEnvio,
} from '@/components/ui/sign-in'

interface SignInFormProps {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onGoogle: () => void
  onRecuperar: () => void
  onCriarConta: () => void
  erro?: string | null
  enviando?: boolean
  rateLimitSeconds?: number
}

export function SignInForm({
  onSubmit,
  onGoogle,
  onRecuperar,
  onCriarConta,
  erro,
  enviando,
  rateLimitSeconds = 0,
}: SignInFormProps) {
  const bloqueado = rateLimitSeconds > 0

  return (
    <div className="flex flex-col gap-7">
      <CabecalhoDoCartao titulo="Entre na sua conta">
        Use o e-mail e a senha cadastrados.
      </CabecalhoDoCartao>

      {erro ? <AvisoDeAcesso tipo="erro">{erro}</AvisoDeAcesso> : null}

      <form className="grid gap-5" onSubmit={onSubmit} autoComplete="on">
        <CampoDeAcesso
          rotulo="E-mail"
          id="entrar-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="Digite o seu e-mail"
          disabled={bloqueado}
        />
        <CampoDeSenha
          rotulo="Senha"
          id="entrar-senha"
          name="password"
          required
          autoComplete="current-password"
          placeholder="Digite a sua senha"
          disabled={bloqueado}
          extra={
            <ActionLink type="button" onClick={onRecuperar} className={`${LINK_DE_TEXTO} text-xs`}>
              Esqueci a senha
            </ActionLink>
          }
        />

        <button type="submit" disabled={enviando || bloqueado} className={BOTAO_PRINCIPAL}>
          {rotuloDeEnvio(rateLimitSeconds, enviando, 'Entrando…', 'Entrar')}
        </button>
      </form>

      <Divisoria>ou</Divisoria>

      <button type="button" onClick={onGoogle} className={BOTAO_CONTORNO}>
        <GoogleIcon />
        Continuar com Google
      </button>

      <p className="text-foreground-secondary text-sm">
        Ainda não tem acesso?{' '}
        <ActionLink type="button" onClick={onCriarConta} className={LINK_DE_TEXTO}>
          Criar conta
        </ActionLink>
      </p>
    </div>
  )
}
