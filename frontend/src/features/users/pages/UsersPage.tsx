import { useEffect, useState } from 'react'
import {
  Check,
  Clock,
  Fingerprint,
  KeyRound,
  Lock,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router'

import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { FaixaDeResumo } from '@/components/layout/FaixaDeResumo'
import { LoadingSkeletons } from '@/components/layout/LoadingSkeletons'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { ROLE_LABELS } from '@/constants/permissions'
import { AcaoEmLote, ConfirmarExclusao } from '@/features/users/componentes/usuarios/AcoesDeConta'
import { DiretorioDeContas } from '@/features/users/componentes/usuarios/DiretorioDeContas'
import { FormularioDeConta } from '@/features/users/componentes/usuarios/FormularioDeConta'
import { useUsuarios } from '@/features/users/hooks/useUsuarios'
import { cn } from '@/utils/cn'

import type { Role, User } from '@/types/auth'

type Formulario = User | null | undefined
type AbaAtiva = 'contas' | 'perfis' | 'solicitacoes' | 'seguranca'

const MATRIZ_PERMISSOES: { modulo: string; admin: boolean; pesquisador: boolean; analista: boolean; visualizador: boolean }[] = [
  { modulo: 'Visualização da Dashboard e Mapa', admin: true, pesquisador: true, analista: true, visualizador: true },
  { modulo: 'Análise de Cobertura, Doses e Coortes', admin: true, pesquisador: true, analista: true, visualizador: true },
  { modulo: 'Acesso a Predições e Análise de Risco', admin: true, pesquisador: true, analista: true, visualizador: false },
  { modulo: 'Simulação de Cenários e Anomalias', admin: true, pesquisador: true, analista: false, visualizador: false },
  { modulo: 'Consulta a Alertas Epidemiológicos', admin: true, pesquisador: true, analista: true, visualizador: true },
  { modulo: 'Assistente Nira (Consultas e IA)', admin: true, pesquisador: true, analista: true, visualizador: true },
  { modulo: 'Geração e Exportação de Relatórios', admin: true, pesquisador: true, analista: true, visualizador: false },
  { modulo: 'Definição de Metas Municipais', admin: true, pesquisador: true, analista: false, visualizador: false },
  { modulo: 'Gestão de Usuários e Aprovações', admin: true, pesquisador: false, analista: false, visualizador: false },
  { modulo: 'Trilha de Auditoria e Logs', admin: true, pesquisador: false, analista: false, visualizador: false },
  { modulo: 'Diagnóstico e Estado do Sistema', admin: true, pesquisador: false, analista: false, visualizador: false },
]

export function UsersPage() {
  const u = useUsuarios()
  const [searchParams, setSearchParams] = useSearchParams()
  const [abaAtiva, setAbaAtiva] = useState<AbaAtiva>('contas')
  const [formulario, setFormulario] = useState<Formulario>(undefined)
  const [excluir, setExcluir] = useState<User | null>(null)

  useEffect(() => {
    if (searchParams.get('novo') === '1' || searchParams.get('adicionar') === '1') {
      setFormulario(null)
      const novasParams = new URLSearchParams(searchParams)
      novasParams.delete('novo')
      novasParams.delete('adicionar')
      setSearchParams(novasParams, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const contas = u.todos
  const ativas = contas.filter((c) => c.status === 'ativo').length
  const pendentes = contas.filter((c) => c.status === 'pendente')
  const admins = contas.filter((c) => c.role === 'administrador').length

  return (
    <div className="hpv-page">
      <PageHeader
        title="Gestão de Usuários e Acessos"
        description="Controle de contas institucionais, matriz de perfis de permissão, solicitações e políticas de segurança."
        actions={
          <div className="flex items-center gap-2">
            <Button size="toque" onClick={() => setFormulario(null)}>
              <UserPlus className="size-3.5" />
              Novo usuário
            </Button>
          </div>
        }
      />

      {u.isError ? (
        <ErrorState error={u.error} onRetry={() => void u.refetch()} />
      ) : u.isPending ? (
        <LoadingSkeletons kpis={4} tableRows={6} tableColumns={4} />
      ) : contas.length === 0 ? (
        <EmptyState
          title="Nenhum usuário cadastrado"
          description="Crie o primeiro acesso para liberar a plataforma para outros operadores."
          action={
            <Button size="toque" onClick={() => setFormulario(null)}>
              <UserPlus className="size-4" aria-hidden="true" />
              Novo usuário
            </Button>
          }
        />
      ) : (
        <>
          <FaixaDeResumo
            itens={[
              {
                rotulo: 'Contas cadastradas',
                valor: String(contas.length),
                nota: 'na base de dados',
                icone: Users,
              },
              {
                rotulo: 'Ativas e liberadas',
                valor: String(ativas),
                nota: 'com credenciais válidas',
                icone: UserCheck,
                tom: 'good',
              },
              {
                rotulo: 'Aguardando aprovação',
                valor: String(pendentes.length),
                nota: 'solicitações pendentes',
                icone: Clock,
                tom: pendentes.length > 0 ? 'warning' : undefined,
              },
              {
                rotulo: 'Administradores',
                valor: String(admins),
                nota: 'acesso completo ao sistema',
                icone: ShieldCheck,
              },
            ]}
          />

          {/* Banner de Cadastro Rápido de Pessoas com Biometria, Face ID ou PIN */}
          <div className="border-border/70 bg-surface shadow-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border p-4 sm:p-5">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="bg-primary/10 text-primary flex size-12 shrink-0 items-center justify-center rounded-2xl">
                <UserPlus className="size-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-foreground text-base font-bold">Adicionar Pessoas & Operadores</h3>
                  <span className="bg-primary/10 text-primary border border-primary/20 text-micro px-2 py-0.5 rounded-full font-semibold">
                    Biometria · Face ID · PIN
                  </span>
                </div>
                <p className="text-body-sm text-foreground-secondary mt-0.5">
                  Cadastre novos operadores com credenciais biométricas (Digital), Face ID ou PIN de 4 a 6 dígitos para acesso ágil em campo e na plataforma.
                </p>
              </div>
            </div>
            <Button
              size="toque"
              onClick={() => setFormulario(null)}
              className="w-full sm:w-auto font-semibold gap-2 shadow-xs shrink-0"
            >
              <Fingerprint className="size-4" />
              Adicionar pessoa
            </Button>
          </div>

          {/* Subpáginas / Navegação por Abas */}
          <div className="border-border flex flex-wrap items-center gap-2 border-b pb-2">
            <button
              type="button"
              onClick={() => setAbaAtiva('contas')}
              className={cn(
                'flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
                abaAtiva === 'contas'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-foreground-secondary hover:bg-surface-alt hover:text-foreground',
              )}
            >
              <Users className="size-4" />
              Diretório de Contas
              <span className="bg-primary-foreground/20 rounded-full px-2 py-0.5 text-xs tabular-nums">
                {contas.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setAbaAtiva('perfis')}
              className={cn(
                'flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
                abaAtiva === 'perfis'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-foreground-secondary hover:bg-surface-alt hover:text-foreground',
              )}
            >
              <Shield className="size-4" />
              Matriz de Perfis & Permissões
            </button>
            <button
              type="button"
              onClick={() => setAbaAtiva('solicitacoes')}
              className={cn(
                'flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
                abaAtiva === 'solicitacoes'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-foreground-secondary hover:bg-surface-alt hover:text-foreground',
              )}
            >
              <Clock className="size-4" />
              Fila de Aprovação
              {pendentes.length > 0 ? (
                <span className="bg-tint-warning text-tint-warning-fg rounded-full px-2 py-0.5 text-xs font-bold tabular-nums">
                  {pendentes.length}
                </span>
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => setAbaAtiva('seguranca')}
              className={cn(
                'flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
                abaAtiva === 'seguranca'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-foreground-secondary hover:bg-surface-alt hover:text-foreground',
              )}
            >
              <Lock className="size-4" />
              Segurança & Políticas
            </button>
          </div>

          {/* Subpágina 1: Diretório de Contas */}
          {abaAtiva === 'contas' && (
            <DiretorioDeContas u={u} onEditar={setFormulario} onRemover={setExcluir} />
          )}

          {/* Subpágina 2: Matriz de Perfis e Permissões */}
          {abaAtiva === 'perfis' && (
            <div className="space-y-6">
              <section className="border-border/70 bg-surface shadow-card overflow-hidden rounded-2xl border p-5 sm:p-6">
                <div className="mb-5 space-y-1">
                  <h3 className="text-foreground text-lg font-bold">Estrutura de Papéis da Plataforma</h3>
                  <p className="text-body-sm text-foreground-secondary">
                    O sistema opera sob o modelo RBAC (Role-Based Access Control) com 4 níveis hierárquicos bem delimitados.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {(['administrador', 'pesquisador', 'analista', 'visualizador'] as Role[]).map((r) => {
                    const totalDestePapel = contas.filter((c) => c.role === r).length
                    return (
                      <div key={r} className="border-border/60 bg-surface-alt flex flex-col justify-between rounded-xl border p-4">
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-small bg-primary/10 text-primary rounded-lg px-2.5 py-1 font-bold">
                              {ROLE_LABELS[r]}
                            </span>
                            <span className="text-micro text-foreground-muted font-medium">
                              {totalDestePapel} {totalDestePapel === 1 ? 'usuário' : 'usuários'}
                            </span>
                          </div>
                          <p className="text-small text-foreground-secondary mt-3 leading-relaxed">
                            {r === 'administrador' && 'Acesso irrestrito a todos os dados, configurações, gestão de contas e logs de auditoria.'}
                            {r === 'pesquisador' && 'Acesso completo a dados, predições, modelos, simulações e exportação de relatórios.'}
                            {r === 'analista' && 'Acesso a análises epidemiológicas, indicadores consolidados, alertas e relatórios em CSV.'}
                            {r === 'visualizador' && 'Acesso de leitura restrito aos painéis públicos e visão territorial de cobertura.'}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>

              <section className="border-border/70 bg-surface shadow-card overflow-hidden rounded-2xl border">
                <div className="border-border border-b p-4 sm:p-5">
                  <h3 className="text-foreground text-base font-bold">Matriz Detalhada de Acessos</h3>
                  <p className="text-small text-foreground-secondary mt-0.5">
                    Mapeamento módulo a módulo das capacidades de cada nível de acesso.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-surface-alt text-micro text-foreground-muted uppercase">
                      <tr>
                        <th className="px-5 py-3.5 font-semibold">Funcionalidade / Módulo</th>
                        <th className="px-4 py-3.5 text-center font-semibold">Administrador</th>
                        <th className="px-4 py-3.5 text-center font-semibold">Pesquisador</th>
                        <th className="px-4 py-3.5 text-center font-semibold">Analista</th>
                        <th className="px-4 py-3.5 text-center font-semibold">Visualizador</th>
                      </tr>
                    </thead>
                    <tbody className="divide-border divide-y">
                      {MATRIZ_PERMISSOES.map((item, idx) => (
                        <tr key={idx} className="hover:bg-surface-alt/50 transition-colors">
                          <td className="text-foreground px-5 py-3.5 font-medium">{item.modulo}</td>
                          <td className="px-4 py-3.5 text-center">
                            {item.admin ? (
                              <Check className="text-status-good mx-auto size-5" />
                            ) : (
                              <X className="text-foreground-muted mx-auto size-4 opacity-40" />
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            {item.pesquisador ? (
                              <Check className="text-status-good mx-auto size-5" />
                            ) : (
                              <X className="text-foreground-muted mx-auto size-4 opacity-40" />
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            {item.analista ? (
                              <Check className="text-status-good mx-auto size-5" />
                            ) : (
                              <X className="text-foreground-muted mx-auto size-4 opacity-40" />
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            {item.visualizador ? (
                              <Check className="text-status-good mx-auto size-5" />
                            ) : (
                              <X className="text-foreground-muted mx-auto size-4 opacity-40" />
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* Subpágina 3: Fila de Solicitações de Acesso */}
          {abaAtiva === 'solicitacoes' && (
            <section className="border-border/70 bg-surface shadow-card overflow-hidden rounded-2xl border">
              <div className="border-border border-b p-5">
                <h3 className="text-foreground text-lg font-bold">Solicitações de Acesso Pendentes</h3>
                <p className="text-body-sm text-foreground-secondary mt-1">
                  Profissionais de saúde e pesquisadores que criaram conta e aguardam liberação institucional.
                </p>
              </div>

              {pendentes.length === 0 ? (
                <div className="py-12 text-center">
                  <UserCheck className="text-status-good mx-auto size-12" />
                  <h4 className="text-foreground mt-3 font-semibold">Nenhuma solicitação pendente</h4>
                  <p className="text-small text-foreground-secondary mt-1">
                    Todas as contas criadas já foram verificadas e ativadas pela administração.
                  </p>
                </div>
              ) : (
                <ul className="divide-border divide-y">
                  {pendentes.map((conta) => (
                    <li key={conta.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="text-foreground font-semibold">{conta.name}</h4>
                          <span className="bg-tint-warning text-tint-warning-fg text-micro rounded-full px-2 py-0.5 font-bold uppercase">
                            Pendente
                          </span>
                        </div>
                        <p className="text-small text-foreground-secondary mt-1">{conta.email}</p>
                        <p className="text-micro text-foreground-muted mt-1.5 flex items-center gap-1.5">
                          <span>Instituição: <strong>{conta.institution ?? 'Não informada'}</strong></span>
                          <span>·</span>
                          <span>Perfil solicitado: <strong>{ROLE_LABELS[conta.role]}</strong></span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          className="bg-status-good text-white hover:bg-status-good/90"
                          onClick={() => u.alternar(conta)}
                        >
                          <Check className="size-3.5 mr-1" />
                          Aprovar acesso
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setExcluir(conta)}
                        >
                          <X className="size-3.5 mr-1" />
                          Rejeitar
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Subpágina 4: Segurança & Políticas */}
          {abaAtiva === 'seguranca' && (
            <div className="space-y-6">
              <section className="border-border/70 bg-surface shadow-card rounded-2xl border p-5 sm:p-6">
                <h3 className="text-foreground text-lg font-bold">Diretrizes de Segurança e Proteção de Dados</h3>
                <p className="text-body-sm text-foreground-secondary mt-1">
                  Parâmetros de autenticação e proteção em conformidade com as diretrizes do Ministério da Saúde e LGPD.
                </p>

                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="bg-surface-alt rounded-xl p-4">
                    <KeyRound className="text-primary size-5" />
                    <h4 className="text-foreground mt-2 font-semibold">Complexidade de Senha</h4>
                    <p className="text-small text-foreground-secondary mt-1">
                      Mínimo de 8 caracteres, exigindo letras maiúsculas, minúsculas, números e caracteres especiais.
                    </p>
                  </div>
                  <div className="bg-surface-alt rounded-xl p-4">
                    <ShieldAlert className="text-primary size-5" />
                    <h4 className="text-foreground mt-2 font-semibold">Verificação de Dispositivos</h4>
                    <p className="text-small text-foreground-secondary mt-1">
                      Envio de código de confirmação por e-mail para navegadores e dispositivos não reconhecidos.
                    </p>
                  </div>
                  <div className="bg-surface-alt rounded-xl p-4">
                    <Clock className="text-primary size-5" />
                    <h4 className="text-foreground mt-2 font-semibold">Expiração de Sessão</h4>
                    <p className="text-small text-foreground-secondary mt-1">
                      Tokens HTTP-only com renovação segura e encerramento automático em caso de bloqueio ou inativação.
                    </p>
                  </div>
                </div>

                <div className="border-border mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                  <p className="text-small text-foreground-secondary">
                    Todas as ações críticas (criação, edição e exclusão de contas) são registradas na auditoria.
                  </p>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/admin/auditoria">Ver trilha de auditoria</Link>
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/admin/sistema">Diagnóstico do sistema</Link>
                    </Button>
                  </div>
                </div>
              </section>
            </div>
          )}
        </>
      )}

      <AcaoEmLote quantidade={u.marcados.size} onAplicar={u.emLote} onLimpar={u.desmarcar} />

      <FormularioDeConta
        key={formulario === undefined ? 'fechado' : (formulario?.id ?? 'nova')}
        aberto={formulario !== undefined}
        conta={formulario ?? null}
        salvando={u.salvar.isPending}
        onSalvar={(dados) =>
          u.salvar.mutate(
            { conta: formulario ?? null, dados },
            { onSuccess: () => setFormulario(undefined) },
          )
        }
        onFechar={() => setFormulario(undefined)}
      />

      <ConfirmarExclusao
        conta={excluir}
        excluindo={u.remover.isPending}
        onConfirmar={(c) => u.remover.mutate(c.id, { onSuccess: () => setExcluir(null) })}
        onCancelar={() => setExcluir(null)}
      />
    </div>
  )
}

export default UsersPage
