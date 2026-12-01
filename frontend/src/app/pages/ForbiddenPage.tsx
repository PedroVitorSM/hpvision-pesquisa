import { ShieldOff } from 'lucide-react'

import { EmptyState } from '@/components/layout/EmptyState'
import { Button } from '@/components/ui/button'
import { Link } from '@/components/ui/link'

/**
 * Aviso de área sem permissão — `Mm` do gabarito.
 *
 * Servido tanto pela rota `/403` quanto pelo guarda de permissão: o texto é o
 * mesmo porque a situação é a mesma. A saída indicada é o dashboard, que é a
 * única tela que todo papel abre.
 */
export function ForbiddenPage() {
  return (
    <EmptyState
      icon={ShieldOff}
      title="Acesso restrito"
      description="Você não possui permissão para visualizar esta área. Se precisar de acesso, procure o administrador da plataforma."
      action={
        <Button asChild variant="outline">
          <Link to="/dashboard">Voltar</Link>
        </Button>
      }
    />
  )
}
