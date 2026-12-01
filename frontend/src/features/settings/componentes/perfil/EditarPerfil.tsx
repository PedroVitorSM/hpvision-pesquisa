import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { ArrowRight, Lock } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Modal } from '@/components/ui/modal'
import { AvisoDeErro, mensagemDeErro } from '@/features/settings/componentes/perfil/campos'
import { MidiaDoPerfil } from '@/features/settings/componentes/perfil/MidiaDoPerfil'
import { meService } from '@/services'
import { useAuthStore } from '@/stores/authStore'

import type { User } from '@/types/auth'

/** Nome, instituição, foto e capa. O e-mail tem fluxo próprio, com código: daqui só se pula para ele. */
export function EditarPerfil({
  user,
  onFechar,
  onTrocarEmail,
}: {
  user: User
  onFechar: () => void
  onTrocarEmail: () => void
}) {
  const refreshUser = useAuthStore((s) => s.refreshUser)
  const [nome, setNome] = useState(user.name)
  const [erro, setErro] = useState<string | null>(null)

  const salvar = useMutation({
    mutationFn: (d: { nome: string; instituicao: string }) => meService.salvarPerfil(d),
    onSuccess: (u) => {
      refreshUser(u)
      toast.success('Perfil atualizado.')
      onFechar()
    },
    onError: (causa) => setErro(mensagemDeErro(causa, 'Não foi possível salvar o perfil.')),
  })

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onFechar()}
      title="Editar perfil"
      description="O cartão abaixo é o que as outras pessoas veem."
      footer={
        <Button type="submit" form="form-editar-perfil" size="toque" disabled={salvar.isPending}>
          {salvar.isPending ? 'Salvando…' : 'Salvar alterações'}
        </Button>
      }
    >
      <div className="space-y-5">
        <AvisoDeErro>{erro}</AvisoDeErro>
        <MidiaDoPerfil nome={nome} />
        <form
          id="form-editar-perfil"
          onSubmit={(e) => {
            e.preventDefault()
            setErro(null)
            salvar.mutate({
              nome,
              instituicao: String(new FormData(e.currentTarget).get('instituicao') ?? ''),
            })
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="perfil-nome">Nome completo</Label>
            <Input
              id="perfil-nome"
              name="nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
              minLength={2}
              maxLength={120}
              autoComplete="name"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="perfil-instituicao">Instituição / unidade</Label>
            <Input
              id="perfil-instituicao"
              name="instituicao"
              defaultValue={user.institution ?? ''}
              maxLength={160}
              placeholder="Secretaria, universidade ou unidade de saúde"
              autoComplete="organization"
            />
            <p className="text-foreground-muted text-xs">Deixe vazio para remover.</p>
          </div>
          <div className="bg-surface-alt flex items-center gap-3 rounded-xl py-1 pr-1 pl-3.5">
            <Lock className="text-foreground-muted size-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-foreground-muted text-xs">E-mail de acesso</p>
              <p className="text-foreground truncate text-sm">{user.email}</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="toque"
              onClick={onTrocarEmail}
              className="text-primary"
            >
              Alterar
              <ArrowRight className="size-3" aria-hidden="true" />
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
