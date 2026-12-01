import { useState, type ComponentProps, type ReactNode } from 'react'
import { Eye, EyeOff, Info, LoaderCircle, TriangleAlert } from 'lucide-react'

import { cn } from '@/utils/cn'

/**
 * Peças dos formulários de acesso (entrar, criar conta, recuperar, código).
 *
 * Campos altos e sem moldura de vidro: borda do token de campo, foco com anel
 * do token `ring`. A moldura da página está em `features/auth/components`.
 */

/** Marca do Google: as quatro cores são da marca deles, não do tema. */
export function GoogleIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="size-4"
      viewBox="0 0 48 48"
      aria-hidden="true"
    >
      <path
        fill="#FFC107"
        d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s12-5.373 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-2.641-.21-5.236-.611-7.743z"
      />
      <path
        fill="#FF3D00"
        d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l6.19 5.238C42.022 35.026 44 30.038 44 24c0-2.641-.21-5.236-.611-7.743z"
      />
    </svg>
  )
}

/** A caixa do campo: borda de campo, anel no foco. Quem monta o próprio input usa esta. */
export function CaixaDeCampo({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'border-input bg-surface focus-within:border-ring focus-within:ring-ring/25 rounded-lg border transition-[border-color,box-shadow] focus-within:ring-[3px]',
        className,
      )}
    >
      {children}
    </div>
  )
}

const CAMPO =
  'placeholder:text-foreground-muted h-11 w-full rounded-lg bg-transparent px-3.5 text-sm text-foreground outline-none disabled:opacity-60'

export const ROTULO = 'text-foreground mb-1.5 block text-sm font-medium'

export const BOTAO_PRINCIPAL =
  'bg-primary text-primary-foreground hover:bg-primary-hover focus-visible:ring-ring focus-visible:ring-offset-background flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-55'
export const BOTAO_CONTORNO =
  'border-border bg-surface text-foreground hover:bg-surface-alt focus-visible:ring-ring flex h-11 w-full items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none'
export const LINK_DE_TEXTO =
  'text-foreground font-semibold underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none'

export function CampoDeAcesso({
  rotulo,
  id,
  className,
  ...props
}: ComponentProps<'input'> & { rotulo: string; id: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className={ROTULO}>
        {rotulo}
      </label>
      <CaixaDeCampo>
        <input id={id} className={CAMPO} {...props} />
      </CaixaDeCampo>
    </div>
  )
}

/** Senha com o olho de mostrar/ocultar. `extra` vai à direita do rótulo (ex.: "Esqueci a senha"). */
export function CampoDeSenha({
  rotulo,
  id,
  className,
  extra,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & { rotulo: string; id: string; extra?: ReactNode }) {
  const [visivel, setVisivel] = useState(false)
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className={ROTULO}>
          {rotulo}
        </label>
        {extra}
      </div>
      <CaixaDeCampo>
        <div className="relative">
          <input
            id={id}
            type={visivel ? 'text' : 'password'}
            className={cn(CAMPO, 'pr-11')}
            {...props}
          />
          <button
            type="button"
            onClick={() => setVisivel((atual) => !atual)}
            aria-label={visivel ? 'Ocultar senha' : 'Mostrar senha'}
            className="text-foreground-muted hover:text-foreground focus-visible:text-foreground absolute inset-y-0 right-0 flex w-11 items-center justify-center transition-colors focus-visible:outline-none"
          >
            {visivel ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </CaixaDeCampo>
    </div>
  )
}

/** O conteúdo do botão de envio: espera do limite, "enviando…" ou o rótulo. */
export function rotuloDeEnvio(
  bloqueio: number,
  enviando: boolean | undefined,
  ocupado: string,
  rotulo: string,
) {
  if (bloqueio > 0) return `Aguarde ${bloqueio}s`
  if (!enviando) return rotulo
  return (
    <>
      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
      {ocupado}
    </>
  )
}

export function Divisoria({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('text-foreground-muted flex items-center gap-3 text-xs', className)}>
      <span className="bg-border h-px flex-1" />
      {children}
      <span className="bg-border h-px flex-1" />
    </div>
  )
}

/** Título e uma linha de apoio, alinhados à esquerda como o resto do formulário. */
export function CabecalhoDoCartao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <h1 className="font-display text-foreground text-[1.75rem] leading-tight">{titulo}</h1>
      <p className="text-foreground-secondary text-sm text-pretty">{children}</p>
    </div>
  )
}

/** Erro (`alert`) ou aviso. O aviso não é `status` para não competir com o do código. */
export function AvisoDeAcesso({
  tipo,
  children,
  icone,
}: {
  tipo: 'erro' | 'aviso'
  children: ReactNode
  icone?: ReactNode
}) {
  const erro = tipo === 'erro'
  return (
    <p
      role={erro ? 'alert' : undefined}
      aria-live={erro ? undefined : 'polite'}
      className={cn(
        'flex items-start gap-2.5 rounded-lg px-3 py-2.5 text-sm',
        erro ? 'bg-tint-critical text-tint-critical-fg' : 'bg-tint-info text-tint-info-fg',
      )}
    >
      {icone ??
        (erro ? (
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        ) : (
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        ))}
      <span>{children}</span>
    </p>
  )
}
