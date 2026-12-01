import { useNavigate, useRouteError } from 'react-router'
import { isRouteErrorResponse } from 'react-router'
import { RotateCw, TriangleAlert } from 'lucide-react'

import { LogoMark } from '@/components/layout/LogoMark'
import { Button } from '@/components/ui/button'

/**
 * Falha de rota — `Fm` do gabarito.
 *
 * Diz o que aconteceu sem expor o stack na cara: o detalhe técnico existe,
 * mas em `<details>`, à espera de quem precisa dele. "Recarregar costuma
 * resolver" não é consolo — é o caso comum, sobretudo logo depois de uma
 * atualização, quando o navegador ainda guarda a versão anterior do bundle.
 */
export function RouteErrorPage() {
  const error = useRouteError()
  const navigate = useNavigate()

  const detalhes = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : String(error ?? 'Erro desconhecido')

  return (
    <div className="bg-background flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <LogoMark className="size-10 opacity-60" />
      <div className="max-w-md space-y-2">
        <p className="text-h2 text-foreground flex items-center justify-center gap-2 font-semibold">
          <TriangleAlert className="text-status-serious size-5" aria-hidden="true" />
          Não foi possível abrir esta tela
        </p>
        <p className="text-body-sm text-foreground-secondary text-pretty">
          Parte da aplicação não pôde ser carregada. Recarregar costuma resolver — sobretudo depois
          de uma atualização, quando o navegador ainda guarda a versão anterior.
        </p>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => window.location.reload()}>
          <RotateCw className="size-4" />
          Recarregar
        </Button>
        <Button variant="outline" onClick={() => void navigate('/dashboard')}>
          Ir para a Dashboard
        </Button>
      </div>

      <details className="max-w-lg text-left">
        <summary className="text-micro text-foreground-muted cursor-pointer">
          Detalhes técnicos
        </summary>
        <pre className="bg-surface-alt text-micro text-foreground-secondary mt-2 overflow-x-auto overscroll-x-contain rounded-xl p-3">
          {detalhes}
        </pre>
      </details>
    </div>
  )
}
