import { iniciaisDoNome } from '@/utils/iniciais'
import { Building2, Pencil, Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { ROLE_LABELS } from '@/constants/permissions'
import { aguardaAprovacao } from '@/features/users/hooks/useUsuarios'
import { cn } from '@/utils/cn'
import { formatDate } from '@/utils/format'

import type { User } from '@/types/auth'

const SITUACAO: Record<User['status'], { rotulo: string; classe: string }> = {
  ativo: { rotulo: 'Ativo', classe: 'bg-tint-good text-tint-good-fg' },
  pendente: { rotulo: 'Pendente', classe: 'bg-tint-warning text-tint-warning-fg' },
  inativo: { rotulo: 'Inativo', classe: 'bg-surface-alt text-foreground-secondary' },
  bloqueado: { rotulo: 'Bloqueado', classe: 'bg-tint-critical text-tint-critical-fg' },
}

export const ROTULO_DA_SITUACAO = Object.fromEntries(
  Object.entries(SITUACAO).map(([k, v]) => [k, v.rotulo]),
) as Record<User['status'], string>

function iniciais(nome: string) {
  return iniciaisDoNome(nome) || 'U'
}

/** Uma conta no diretório: quem é, de onde, com que cargo e situação, e as três ações. */
export function LinhaDaConta({
  conta,
  marcada,
  onMarcar,
  onEditar,
  onAlternar,
  onRemover,
}: {
  conta: User
  marcada: boolean
  onMarcar: () => void
  onEditar: () => void
  onAlternar: () => void
  onRemover: () => void
}) {
  const aguardando = aguardaAprovacao(conta)
  const s = aguardando
    ? { rotulo: 'Aguardando aprovação', classe: 'bg-tint-warning text-tint-warning-fg' }
    : SITUACAO[conta.status]
  const acao = conta.status === 'ativo' ? 'Desativar' : aguardando ? 'Aprovar' : 'Reativar'

  return (
    <li
      className={cn(
        'flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:items-center lg:gap-6',
        marcada && 'bg-accent',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {/* A área de toque é a caixa de 44 px em volta da caixinha. */}
        <span className="-m-2.5 flex size-11 shrink-0 items-center justify-center">
          <input
            type="checkbox"
            checked={marcada}
            onChange={onMarcar}
            aria-label={`Selecionar ${conta.name}`}
            className="custom-checkbox"
          />
        </span>
        <span className="border-border bg-surface-alt text-foreground-secondary flex size-10 shrink-0 items-center justify-center rounded-full border text-sm font-semibold select-none">
          {iniciais(conta.name)}
        </span>
        <div className="min-w-0">
          <p className="text-foreground truncate font-semibold">{conta.name}</p>
          <p className="text-foreground-muted truncate font-mono text-xs">{conta.email}</p>
        </div>
      </div>

      <div className="text-small text-foreground-secondary flex flex-wrap items-center gap-x-4 gap-y-2 lg:w-[26rem] lg:flex-none">
        <span className="border-border rounded-md border px-2 py-0.5 text-xs font-semibold">
          {ROLE_LABELS[conta.role]}
        </span>
        <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', s.classe)}>
          {s.rotulo}
        </span>
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Building2 className="text-foreground-muted size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{conta.institution || 'Instituição não informada'}</span>
        </span>
        <span className="text-foreground-muted text-xs">
          {conta.lastAccessAt ? `Último acesso ${formatDate(conta.lastAccessAt)}` : 'Nunca entrou'}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-1 lg:justify-end">
        <Button variant="ghost" size="toque" onClick={onEditar} className="text-xs">
          <Pencil className="size-3" aria-hidden="true" />
          Editar
        </Button>
        <Button variant="outline" size="toque" onClick={onAlternar} className="text-xs">
          {acao}
        </Button>
        <Button
          variant="ghost"
          size="toque"
          onClick={onRemover}
          aria-label={`Excluir ${conta.name}`}
          className="text-status-critical hover:bg-tint-critical hover:text-tint-critical-fg text-xs"
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
        </Button>
      </div>
    </li>
  )
}
