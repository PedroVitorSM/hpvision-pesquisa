import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { FormularioDeConta } from '@/features/users/componentes/usuarios/FormularioDeConta'
import { adminService } from '@/services'
import { ApiError } from '@/services/apiClient'
import { queryKeys } from '@/services/queryKeys'
import { useAuthStore } from '@/stores/authStore'
import { useNovoUsuario } from '@/stores/novoUsuarioStore'

/**
 * Popup de novo usuário, montado uma vez no layout. Qualquer tela (cabeçalho,
 * menu da conta, menu "+") abre por cima de onde a pessoa está; a rota de fundo
 * não muda, não recarrega e não perde a rolagem.
 */
export function NovoUsuarioGlobal() {
  const aberto = useNovoUsuario((s) => s.aberto)
  const fechar = useNovoUsuario((s) => s.fechar)
  const podeCriar = useAuthStore((s) => s.can('admin.usuarios'))
  const queryClient = useQueryClient()

  const criar = useMutation({
    mutationFn: (dados: Parameters<Parameters<typeof FormularioDeConta>[0]['onSalvar']>[0]) =>
      adminService.criarUsuario({
        email: dados.email.trim(),
        nome: dados.nome.trim(),
        papel: dados.papel,
        instituicao: dados.instituicao.trim() || undefined,
        senha: dados.senha,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.users() })
      toast.success('Usuário criado.')
      fechar()
    },
    onError: (e) =>
      toast.error(e instanceof ApiError && e.message ? e.message : 'Não foi possível salvar.'),
  })

  if (!podeCriar) return null
  return (
    <FormularioDeConta
      key={aberto ? 'aberto' : 'fechado'}
      aberto={aberto}
      conta={null}
      salvando={criar.isPending}
      onSalvar={(dados) => criar.mutate(dados)}
      onFechar={fechar}
    />
  )
}
