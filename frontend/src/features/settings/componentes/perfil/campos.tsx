import { useState } from 'react'
import type { ReactNode } from 'react'
import { CircleAlert, Eye, EyeOff } from 'lucide-react'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ApiError } from '@/services/apiClient'

export const TAMANHO_MIN_SENHA = 8

/** A mensagem do servidor quando ele respondeu; a padrão quando a rede falhou. */
export const mensagemDeErro = (erro: unknown, padrao: string) =>
  erro instanceof ApiError && erro.status > 0 ? erro.message : padrao

export function AvisoDeErro({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p
      role="alert"
      className="bg-tint-critical text-tint-critical-fg flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm leading-snug"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}

export function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-foreground-muted mb-3 text-xs font-semibold tracking-wide uppercase">
        {titulo}
      </legend>
      {children}
    </fieldset>
  )
}

/** Campo de senha com o olho de mostrar/ocultar ocupando 44 px. */
export function CampoDeSenha({
  id,
  name,
  label,
  autoComplete,
  minLength,
  placeholder,
}: {
  id: string
  name: string
  label: string
  autoComplete?: string
  minLength?: number
  placeholder?: string
}) {
  const [visivel, setVisivel] = useState(false)
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          name={name}
          type={visivel ? 'text' : 'password'}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          placeholder={placeholder}
          className="pr-11"
        />
        <button
          type="button"
          onClick={() => setVisivel((v) => !v)}
          aria-label={visivel ? 'Ocultar senha' : 'Mostrar senha'}
          className="text-foreground-muted hover:text-foreground absolute inset-y-0 right-0 flex w-11 items-center justify-center"
        >
          {visivel ? (
            <EyeOff className="size-4" aria-hidden="true" />
          ) : (
            <Eye className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  )
}
