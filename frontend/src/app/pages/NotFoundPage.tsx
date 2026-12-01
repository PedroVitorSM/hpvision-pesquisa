import { FileQuestionMark } from 'lucide-react'

import { EmptyState } from '@/components/layout/EmptyState'
import { Button } from '@/components/ui/button'
import { Link } from '@/components/ui/link'

/**
 * Caminho que não existe — `Pm` do gabarito.
 *
 * Centralizada na tela inteira, sem o shell: quem digitou um endereço à mão
 * não está dentro de lugar nenhum, e apresentar a barra lateral a essa pessoa
 * seria fingir que ela chegou a algum destino.
 */
export function NotFoundPage() {
  return (
    <div className="bg-background flex min-h-dvh items-center justify-center p-6">
      <EmptyState
        className="max-w-md border-none"
        icon={FileQuestionMark}
        title="Página não encontrada"
        description="O endereço acessado não corresponde a nenhuma tela da plataforma."
        action={
          <Button asChild>
            <Link to="/dashboard">Voltar ao Dashboard</Link>
          </Button>
        }
      />
    </div>
  )
}
