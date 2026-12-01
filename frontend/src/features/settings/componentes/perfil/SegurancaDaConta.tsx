import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Modal } from '@/components/ui/modal'
import {
  AvisoDeErro,
  Bloco,
  CampoDeSenha,
  TAMANHO_MIN_SENHA,
  mensagemDeErro,
} from '@/features/settings/componentes/perfil/campos'
import { meService } from '@/services'
import { useAuthStore } from '@/stores/authStore'

/**
 * Trocar a senha: pede a atual (uma sessão aberta não prova quem é a pessoa),
 * confere tamanho e repetição antes de mandar. Montado só enquanto aberto,
 * então cada abertura começa limpa.
 */
export function TrocarSenha({ onFechar }: { onFechar: () => void }) {
  const [erro, setErro] = useState<string | null>(null)
  const trocar = useMutation({
    mutationFn: (d: { atual: string; nova: string }) => meService.trocarSenha(d.atual, d.nova),
    onSuccess: () => {
      toast.success('Senha alterada.', { description: 'Use a nova da próxima vez que entrar.' })
      onFechar()
    },
    onError: (causa) => setErro(mensagemDeErro(causa, 'Não foi possível alterar a senha.')),
  })

  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErro(null)
    const fd = new FormData(e.currentTarget)
    const nova = String(fd.get('nova') ?? '')
    if (nova.length < TAMANHO_MIN_SENHA)
      return setErro(`A nova senha precisa de ao menos ${TAMANHO_MIN_SENHA} caracteres.`)
    if (nova !== String(fd.get('repetida') ?? ''))
      return setErro('As duas senhas novas não são iguais.')
    trocar.mutate({ atual: String(fd.get('atual') ?? ''), nova })
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onFechar()}
      title="Alterar senha"
      description="Pedimos a senha atual porque uma sessão aberta não prova quem você é."
      footer={
        <Button type="submit" form="form-senha" size="toque" disabled={trocar.isPending}>
          {trocar.isPending ? 'Alterando…' : 'Alterar senha'}
        </Button>
      }
    >
      <form id="form-senha" onSubmit={enviar} className="space-y-6">
        <AvisoDeErro>{erro}</AvisoDeErro>
        <Bloco titulo="Confirme que é você">
          <CampoDeSenha
            id="senha-atual"
            name="atual"
            label="Senha atual"
            autoComplete="current-password"
          />
        </Bloco>
        <Bloco titulo="Nova senha">
          <CampoDeSenha
            id="senha-nova"
            name="nova"
            label="Nova senha"
            autoComplete="new-password"
            minLength={TAMANHO_MIN_SENHA}
            placeholder={`Ao menos ${TAMANHO_MIN_SENHA} caracteres`}
          />
          <CampoDeSenha
            id="senha-repetida"
            name="repetida"
            label="Repita a nova senha"
            autoComplete="new-password"
          />
        </Bloco>
      </form>
    </Modal>
  )
}

/**
 * Trocar o e-mail em duas etapas: senha + endereço novo, depois o código que
 * chegou nele. O e-mail atual vale até a confirmação.
 */
export function TrocarEmail({ onFechar }: { onFechar: () => void }) {
  const refreshUser = useAuthStore((s) => s.refreshUser)
  const [emailNovo, setEmailNovo] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const pedir = useMutation({
    mutationFn: (d: { senha: string; email: string }) =>
      meService.pedirTrocaDeEmail(d.senha, d.email),
    onSuccess: (_r, d) => setEmailNovo(d.email),
    onError: (causa) => setErro(mensagemDeErro(causa, 'Não foi possível iniciar a troca.')),
  })
  const confirmar = useMutation({
    mutationFn: (codigo: string) => meService.confirmarTrocaDeEmail(emailNovo ?? '', codigo),
    onSuccess: (atualizado) => {
      refreshUser(atualizado)
      toast.success('E-mail alterado.', {
        description: `Seu acesso agora usa ${atualizado.email}.`,
      })
      onFechar()
    },
    onError: (causa) => setErro(mensagemDeErro(causa, 'Não foi possível confirmar o código.')),
  })

  const campo = (e: FormEvent<HTMLFormElement>, nome: string) =>
    String(new FormData(e.currentTarget).get(nome) ?? '').trim()

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onFechar()}
      title="Alterar e-mail"
      description={
        emailNovo
          ? 'Falta confirmar que o novo endereço é seu.'
          : 'O e-mail é a chave de entrada e de recuperação da conta.'
      }
      footer={
        emailNovo ? (
          <>
            <Button type="button" variant="ghost" size="toque" onClick={() => setEmailNovo(null)}>
              Usar outro endereço
            </Button>
            <Button
              type="submit"
              form="form-email-codigo"
              size="toque"
              disabled={confirmar.isPending}
            >
              {confirmar.isPending ? 'Confirmando…' : 'Confirmar troca'}
            </Button>
          </>
        ) : (
          <Button type="submit" form="form-email-pedido" size="toque" disabled={pedir.isPending}>
            {pedir.isPending ? 'Enviando…' : 'Enviar código'}
          </Button>
        )
      }
    >
      {emailNovo ? (
        <form
          id="form-email-codigo"
          onSubmit={(e) => {
            e.preventDefault()
            setErro(null)
            confirmar.mutate(campo(e, 'codigo'))
          }}
          className="space-y-5"
        >
          <AvisoDeErro>{erro}</AvisoDeErro>
          <div className="bg-surface-alt rounded-xl px-4 py-3.5">
            <p className="text-foreground-muted text-xs">Código enviado para</p>
            <p className="text-foreground mt-0.5 text-sm font-semibold break-all">{emailNovo}</p>
            <p className="text-foreground-muted mt-2 text-xs">
              Seu e-mail atual continua valendo até você confirmar.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email-codigo">Código de verificação</Label>
            <Input
              id="email-codigo"
              name="codigo"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              required
              autoFocus
              autoComplete="one-time-code"
              placeholder="000000"
              className="h-12 text-center font-mono text-2xl tracking-[0.4em] sm:h-12"
            />
          </div>
        </form>
      ) : (
        <form
          id="form-email-pedido"
          onSubmit={(e) => {
            e.preventDefault()
            setErro(null)
            pedir.mutate({
              senha: String(new FormData(e.currentTarget).get('senha') ?? ''),
              email: campo(e, 'email'),
            })
          }}
          className="space-y-6"
        >
          <AvisoDeErro>{erro}</AvisoDeErro>
          <Bloco titulo="Para onde">
            <div className="space-y-1.5">
              <Label htmlFor="email-novo">Novo e-mail</Label>
              <Input id="email-novo" name="email" type="email" required autoComplete="email" />
              <p className="text-foreground-muted text-xs">
                O código vai para este endereço: é ele que precisa ser provado.
              </p>
            </div>
          </Bloco>
          <Bloco titulo="Confirme que é você">
            <CampoDeSenha
              id="email-senha"
              name="senha"
              label="Sua senha atual"
              autoComplete="current-password"
            />
          </Bloco>
        </form>
      )}
    </Modal>
  )
}

/**
 * Excluir a própria conta: pede a senha e apaga a conta, as conversas, as preferências e os navegadores liberados.
 * O que a pessoa registrou para o município permanece, sem o nome. Ao terminar, encerra a sessão local.
 */
export function ExcluirConta({ onFechar }: { onFechar: () => void }) {
  const signOut = useAuthStore((s) => s.signOut)
  const [erro, setErro] = useState<string | null>(null)
  const excluir = useMutation({
    mutationFn: (senha: string) => meService.excluirConta(senha),
    onSuccess: () => {
      toast.success('Conta excluída.', { description: 'Seus dados foram apagados do servidor.' })
      onFechar()
      signOut()
    },
    onError: (causa) => setErro(mensagemDeErro(causa, 'Não foi possível excluir a conta.')),
  })

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onFechar()}
      title="Excluir minha conta"
      description="Isto apaga a sua conta, as suas conversas com a Nira, as preferências e os navegadores liberados. Não dá para desfazer."
      footer={
        <Button type="submit" form="form-excluir" size="toque" variant="destructive" disabled={excluir.isPending}>
          {excluir.isPending ? 'Excluindo…' : 'Excluir conta'}
        </Button>
      }
    >
      <form
        id="form-excluir"
        onSubmit={(e) => {
          e.preventDefault()
          setErro(null)
          excluir.mutate(String(new FormData(e.currentTarget).get('senha') ?? ''))
        }}
        className="space-y-6"
      >
        <AvisoDeErro>{erro}</AvisoDeErro>
        <p className="text-foreground-secondary text-sm">
          O que você registrou para o município (contatos, ações e metas) permanece, sem o seu nome.
        </p>
        <Bloco titulo="Confirme que é você">
          <CampoDeSenha id="excluir-senha" name="senha" label="Sua senha" autoComplete="current-password" />
        </Bloco>
      </form>
    </Modal>
  )
}
