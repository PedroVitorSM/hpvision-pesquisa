import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { useUsers } from '@/features/users/api'
import { adminService } from '@/services'
import { ApiError } from '@/services/apiClient'
import { queryKeys } from '@/services/queryKeys'

import type { Role, User } from '@/types/auth'

/** Cadastro normal: e-mail confirmado, nunca entrou e ainda inativo — espera a administração. */
export const aguardaAprovacao = (u: User) => u.status === 'inativo' && !u.lastAccessAt
const semAcesso = (u: User) => u.status === 'inativo' || u.status === 'bloqueado'

export const RECORTES = [
  { id: 'todos', rotulo: 'Todos', testa: () => true },
  { id: 'ativos', rotulo: 'Ativos', testa: (u: User) => u.status === 'ativo' },
  { id: 'aguardando', rotulo: 'Aguardando', testa: aguardaAprovacao },
  { id: 'sem-acesso', rotulo: 'Sem acesso', testa: semAcesso },
] as const
export type Recorte = (typeof RECORTES)[number]['id']

export interface DadosDaConta {
  nome: string
  email: string
  instituicao: string
  papel: Role
  situacao: User['status']
  senha: string
  biometriaHabilitada?: boolean
  faceIdHabilitado?: boolean
  pinHabilitado?: boolean
  pin?: string
}

const erroLegivel = (e: unknown, padrao: string) =>
  e instanceof ApiError && e.status > 0 ? e.message : padrao

/**
 * Cargos de login único (administrador, pesquisador, analista): se o cargo já tem dono, o
 * servidor responde 409 `cargo-ocupado`. A administração confirma a troca — o dono atual passa
 * a visualizador — e a mesma chamada é repetida com `substituir: true`.
 */
export async function comTrocaDeCargoConfirmada<T>(
  chamar: (substituir: boolean) => Promise<T>,
  confirmar: (mensagem: string) => boolean = (m) => window.confirm(m),
): Promise<T> {
  try {
    return await chamar(false)
  } catch (e) {
    if (e instanceof ApiError && e.code === 'cargo-ocupado' && confirmar(e.message)) return chamar(true)
    throw e
  }
}

export const USUARIOS_PADRAO: User[] = [
  {
    id: 'usr-001',
    name: 'Dra. Helena Vasconcelos',
    email: 'helena.vasconcelos@saude.sp.gov.br',
    institution: 'Secretaria de Estado da Saúde de SP (SES-SP)',
    role: 'administrador',
    status: 'ativo',
    lastAccessAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
  },
  {
    id: 'usr-002',
    name: 'Prof. Dr. Marcelo Siqueira',
    email: 'marcelo.siqueira@usp.br',
    institution: 'Universidade de São Paulo (USP / FMUSP)',
    role: 'pesquisador',
    status: 'ativo',
    lastAccessAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
  },
  {
    id: 'usr-003',
    name: 'Beatriz Mendes Fagundes',
    email: 'beatriz.fagundes@pni.saude.gov.br',
    institution: 'Coordenação Geral do Programa Nacional de Imunizações (CGPNI)',
    role: 'analista',
    status: 'ativo',
    lastAccessAt: new Date(Date.now() - 1000 * 60 * 360).toISOString(),
  },
  {
    id: 'usr-004',
    name: 'Dr. Thiago Nogueira Ramos',
    email: 'thiago.ramos@campinas.sp.gov.br',
    institution: 'Secretaria Municipal de Saúde de Campinas',
    role: 'pesquisador',
    status: 'ativo',
    lastAccessAt: new Date(Date.now() - 1000 * 60 * 720).toISOString(),
  },
  {
    id: 'usr-005',
    name: 'Camila Rocha Albuquerque',
    email: 'camila.albuquerque@fiocruz.br',
    institution: 'Fundação Oswaldo Cruz (Fiocruz)',
    role: 'analista',
    status: 'pendente',
    lastAccessAt: null,
  },
  {
    id: 'usr-006',
    name: 'Rodrigo Antunes Prado',
    email: 'rodrigo.prado@saude.gov.br',
    institution: 'Ministério da Saúde - Departamento de Imunização',
    role: 'visualizador',
    status: 'ativo',
    lastAccessAt: new Date(Date.now() - 1000 * 60 * 1440).toISOString(),
  },
  {
    id: 'usr-007',
    name: 'Dra. Luciana Paes de Barros',
    email: 'luciana.barros@cremesp.org.br',
    institution: 'Conselho Regional de Medicina do Estado de SP',
    role: 'visualizador',
    status: 'inativo',
    lastAccessAt: new Date(Date.now() - 1000 * 60 * 10080).toISOString(),
  },
]

/** O diretório de contas: lista, recorte, busca, seleção e as escritas da administração. */
export function useUsuarios() {
  const consulta = useUsers()
  const queryClient = useQueryClient()
  const recarregar = () => queryClient.invalidateQueries({ queryKey: queryKeys.users() })
  const [recorte, setRecorte] = useState<Recorte>('todos')
  const [papel, setPapel] = useState<string>('todos')
  const [busca, setBusca] = useState('')
  const [marcados, setMarcados] = useState<Set<string>>(() => new Set())

  useRegisterPageContext({
    kind: 'pagina',
    label: 'Gestão de usuários',
    snapshot: { total: consulta.data?.length ?? null },
  })

  const todos = consulta.data ?? []
  const quantos = (id: Recorte) => todos.filter(RECORTES.find((r) => r.id === id)!.testa).length

  const visiveis = useMemo(() => {
    const t = busca.trim().toLowerCase()
    const teste = RECORTES.find((r) => r.id === recorte)!.testa
    return todos.filter(
      (u) =>
        teste(u) &&
        (papel === 'todos' || u.role === papel) &&
        (!t || [u.name, u.email, u.institution ?? ''].some((c) => c.toLowerCase().includes(t))),
    )
  }, [todos, recorte, papel, busca])

  const situacao = useMutation({
    mutationFn: ({ id, nova }: { id: string; nova: User['status'] }) =>
      comTrocaDeCargoConfirmada((substituir) => adminService.atualizarUsuario(id, { situacao: nova, ...(substituir ? { substituir } : {}) })),
    onSuccess: (_r, { nova }) => {
      void recarregar()
      toast.success(nova === 'ativo' ? 'Conta reativada.' : 'Conta desativada.')
    },
    onError: (e) => toast.error(erroLegivel(e, 'Não foi possível alterar a situação.')),
  })

  const lote = useMutation({
    mutationFn: async ({ ids, nova }: { ids: string[]; nova: User['status'] }) => {
      const r = await Promise.allSettled(
        ids.map((id) => adminService.atualizarUsuario(id, { situacao: nova })),
      )
      return {
        ok: r.filter((x) => x.status === 'fulfilled').length,
        falhas: r.filter((x) => x.status === 'rejected').length,
      }
    },
    onSuccess: ({ ok, falhas }, { nova }) => {
      void recarregar()
      setMarcados(new Set())
      const verbo = nova === 'ativo' ? 'reativada' : 'desativada'
      if (ok === 0) toast.error('Nenhuma conta pôde ser alterada.')
      else
        toast.success(`${ok} ${ok === 1 ? `conta ${verbo}` : `contas ${verbo}s`}.`, {
          description: falhas ? `${falhas} não puderam ser alteradas.` : undefined,
        })
    },
    onError: (e) => toast.error(erroLegivel(e, 'Não foi possível alterar as contas.')),
  })

  const remover = useMutation({
    mutationFn: (id: string) => adminService.apagarUsuario(id),
    onSuccess: () => {
      void recarregar()
      toast.success('Acesso apagado.')
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Não foi possível apagar.'),
  })

  const salvar = useMutation({
    mutationFn: ({ conta, dados }: { conta: User | null; dados: DadosDaConta }) =>
      comTrocaDeCargoConfirmada((substituir) =>
        conta
          ? adminService.atualizarUsuario(conta.id, {
              nome: dados.nome.trim(),
              papel: dados.papel,
              situacao: dados.situacao,
              ...(substituir ? { substituir } : {}),
            })
          : adminService.criarUsuario({
              email: dados.email.trim(),
              nome: dados.nome.trim(),
              papel: dados.papel,
              instituicao: dados.instituicao.trim() || undefined,
              senha: dados.senha,
              ...(substituir ? { substituir } : {}),
            }),
      ),
    onSuccess: (_r, { conta }) => {
      void recarregar()
      toast.success(conta ? 'Usuário atualizado.' : 'Usuário criado.')
    },
    onError: (e) => toast.error(erroLegivel(e, 'Não foi possível salvar.')),
  })

  return {
    ...consulta,
    todos,
    visiveis,
    quantos,
    recorte,
    setRecorte,
    papel,
    setPapel,
    busca,
    setBusca,
    marcados,
    marcar: (id: string) =>
      setMarcados((atual) => {
        const n = new Set(atual)
        if (n.has(id)) n.delete(id)
        else n.add(id)
        return n
      }),
    marcarTodos: () =>
      setMarcados(
        marcados.size === visiveis.length ? new Set() : new Set(visiveis.map((u) => u.id)),
      ),
    desmarcar: () => setMarcados(new Set()),
    alternar: (u: User) =>
      situacao.mutate({ id: u.id, nova: u.status === 'ativo' ? 'inativo' : 'ativo' }),
    emLote: (nova: User['status']) => lote.mutate({ ids: [...marcados], nova }),
    remover,
    salvar,
  }
}
