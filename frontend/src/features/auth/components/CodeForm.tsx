import { ActionLink } from '@/components/ui/link'
import { KeyRound, MailCheck, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'

import {
  AvisoDeAcesso,
  BOTAO_PRINCIPAL,
  CabecalhoDoCartao,
  CaixaDeCampo,
  CampoDeAcesso,
  CampoDeSenha,
  ROTULO,
  rotuloDeEnvio,
} from '@/components/ui/sign-in'

interface CodeFormProps {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onCancelar: () => void
  codigoError?: string | null
  codigoEmail?: string
  /** O passo pede senha nova junto do código (recuperação). */
  codigoComSenha?: boolean
  codigoNotice?: string | null
  onReenviar?: () => void
  reenviando?: boolean
  esperaDeReenvio?: number
  isSubmitting?: boolean
  /** Só em desenvolvimento, sem envio de e-mail: o servidor devolve o código. */
  codigoDemonstracao?: string | null
  rateLimitSeconds?: number
}

/** O código de 6 dígitos — confirmar o e-mail, liberar o navegador ou trocar a senha. */
export function CodeForm({
  onSubmit,
  onCancelar,
  codigoError,
  codigoEmail,
  codigoComSenha,
  codigoNotice,
  onReenviar,
  reenviando,
  esperaDeReenvio = 0,
  isSubmitting,
  codigoDemonstracao,
  rateLimitSeconds = 0,
}: CodeFormProps) {
  const [codigo, setCodigo] = useState('')
  const bloqueado = rateLimitSeconds > 0

  return (
    <div className="flex flex-col gap-7">
      <CabecalhoDoCartao titulo={codigoComSenha ? 'Nova senha' : 'Confirme o código'}>
        Enviamos 6 dígitos
        {codigoEmail ? (
          <>
            {' '}
            para <strong className="text-foreground font-semibold">{codigoEmail}</strong>
          </>
        ) : null}
        . O código vale por 15 minutos.
      </CabecalhoDoCartao>

      {codigoError ? <AvisoDeAcesso tipo="erro">{codigoError}</AvisoDeAcesso> : null}
      {codigoNotice ? (
        <AvisoDeAcesso
          tipo="aviso"
          icone={<MailCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}
        >
          {codigoNotice}
        </AvisoDeAcesso>
      ) : null}

      {codigoDemonstracao ? (
        <div className="border-border bg-surface-alt flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm">
          <span className="flex items-center gap-2">
            <KeyRound className="text-foreground-secondary size-4 shrink-0" aria-hidden="true" />
            <span>
              Sem e-mail configurado — código:{' '}
              <code className="font-mono font-semibold">{codigoDemonstracao}</code>
            </span>
          </span>
          <ActionLink
            type="button"
            onClick={() => setCodigo(codigoDemonstracao)}
            className="text-foreground shrink-0 font-semibold underline-offset-4 hover:underline"
          >
            Usar
          </ActionLink>
        </div>
      ) : null}

      <form className="grid gap-5" onSubmit={onSubmit}>
        {codigoEmail ? null : (
          <CampoDeAcesso
            rotulo="E-mail"
            id="codigo-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="Digite o e-mail que recebeu o código"
            disabled={bloqueado}
          />
        )}

        <div>
          <label htmlFor="codigo-digitos" className={ROTULO}>
            Código
          </label>
          <CaixaDeCampo>
            <input
              id="codigo-digitos"
              name="codigo"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
              autoComplete="one-time-code"
              placeholder="000000"
              disabled={bloqueado}
              autoFocus={!!codigoEmail}
              className="placeholder:text-foreground-muted/40 text-foreground h-14 w-full rounded-lg bg-transparent px-3 text-center font-mono text-2xl font-semibold tracking-[0.5em] outline-none"
            />
          </CaixaDeCampo>
        </div>

        {codigoComSenha ? (
          <CampoDeSenha
            rotulo="Senha nova"
            id="codigo-senha"
            name="senha"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Digite a nova senha (mínimo de 8)"
            disabled={bloqueado}
          />
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting || bloqueado || codigo.length < 6}
          className={BOTAO_PRINCIPAL}
        >
          {rotuloDeEnvio(
            rateLimitSeconds,
            isSubmitting,
            'Conferindo…',
            codigoComSenha ? 'Trocar a senha' : 'Confirmar',
          )}
        </button>
      </form>

      <div className="border-border flex items-center justify-between gap-3 border-t pt-5 text-sm">
        <button
          type="button"
          onClick={onCancelar}
          className="text-foreground-secondary hover:text-foreground"
        >
          Usar outra conta
        </button>
        {onReenviar ? (
          <ActionLink
            type="button"
            onClick={onReenviar}
            disabled={reenviando || esperaDeReenvio > 0 || bloqueado}
            className="text-foreground inline-flex items-center gap-1.5 font-semibold hover:underline disabled:no-underline disabled:opacity-55"
          >
            <RefreshCw
              className={reenviando ? 'size-3.5 animate-spin' : 'size-3.5'}
              aria-hidden="true"
            />
            {esperaDeReenvio > 0 ? `Reenviar em ${esperaDeReenvio}s` : 'Reenviar código'}
          </ActionLink>
        ) : null}
      </div>
    </div>
  )
}
