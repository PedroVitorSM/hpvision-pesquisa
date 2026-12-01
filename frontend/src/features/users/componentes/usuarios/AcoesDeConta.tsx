import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'

import type { User } from '@/types/auth'

/** Fica presa ao pé da tela enquanto houver contas marcadas. */
export function AcaoEmLote({
  quantidade,
  onAplicar,
  onLimpar,
}: {
  quantidade: number
  onAplicar: (nova: User['status']) => void
  onLimpar: () => void
}) {
  if (quantidade === 0) return null
  return (
    <div
      role="region"
      aria-label="Ações para a seleção"
      className="sticky bottom-4 z-20 flex justify-center px-2"
    >
      <div className="border-border/70 bg-surface shadow-card shadow-raised flex flex-wrap items-center gap-2 rounded-2xl border px-4 py-3">
        <span className="text-foreground mr-2 text-sm font-semibold" aria-live="polite">
          {quantidade} {quantidade === 1 ? 'conta selecionada' : 'contas selecionadas'}
        </span>
        <Button size="toque" variant="outline" onClick={() => onAplicar('ativo')}>
          Reativar
        </Button>
        <Button size="toque" variant="outline" onClick={() => onAplicar('inativo')}>
          Desativar selecionadas
        </Button>
        <Button size="toque" variant="ghost" onClick={onLimpar}>
          Limpar seleção
        </Button>
      </div>
    </div>
  )
}

/** Excluir é definitivo; o texto lembra que desativar preserva histórico e auditoria. */
export function ConfirmarExclusao({
  conta,
  excluindo,
  onConfirmar,
  onCancelar,
}: {
  conta: User | null
  excluindo: boolean
  onConfirmar: (c: User) => void
  onCancelar: () => void
}) {
  return (
    <Modal
      open={conta !== null}
      onOpenChange={(open) => !open && onCancelar()}
      title="Apagar este acesso?"
      description={
        conta
          ? `${conta.name} (${conta.email}) será removido permanentemente da plataforma, incluindo logs operacionais vinculados. Esta ação não poderá ser desfeita.`
          : undefined
      }
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button variant="outline" onClick={onCancelar}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            disabled={excluindo}
            onClick={() => conta && onConfirmar(conta)}
          >
            {excluindo ? 'Apagando…' : 'Apagar'}
          </Button>
        </div>
      }
    >
      <p className="bg-tint-warning text-tint-warning-fg rounded-lg p-3.5 text-xs leading-relaxed">
        Para suspender o acesso sem perder o histórico e a auditoria, prefira <b>Desativar</b>.
      </p>
    </Modal>
  )
}
