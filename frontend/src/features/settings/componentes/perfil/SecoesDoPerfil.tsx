import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, MonitorSmartphone, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { toast } from 'sonner'

import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ROLE_LABELS, permissionsForRole } from '@/constants/permissions'
import { ROLE_EXPERIENCE } from '@/constants/roleExperience'
import { AlertasDaRotina } from '@/features/settings/componentes/configuracoes/AlertasDaRotina'
import type { ResumoDoPerfil } from '@/features/settings/componentes/perfil/CartaoDaPessoa'
import { meService } from '@/services'
import { queryKeys } from '@/services/queryKeys'
import { cn } from '@/utils/cn'
import { formatDate, formatInteger, formatRelativeTime } from '@/utils/format'

import type { Permission, User } from '@/types/auth'

const NOME_DA_PERMISSAO: Record<Permission, string> = {
  'dashboard.ver': 'Dashboard',
  'mapa.ver': 'Mapa epidemiológico',
  'cobertura.ver': 'Cobertura vacinal',
  'municipios.ver': 'Municípios',
  'comparacao.ver': 'Comparações',
  'predicoes.ver': 'Predições',
  'risco.ver': 'Risco',
  'assistente.usar': 'Assistente HPVISION',
  'alertas.ver': 'Alertas',
  'campanhas.ver': 'Campanhas',
  'relatorios.gerar': 'Relatórios',
  'dados.ver': 'Fontes e qualidade dos dados',
  'modelos.ver': 'Modelos',
  'modelos.experimentos.ver': 'Experimentos',
  'admin.usuarios': 'Usuários',
  'admin.auditoria': 'Auditoria',
  'admin.sistema': 'Sistema',
}

function Painel({
  titulo,
  nota,
  children,
}: {
  titulo: string
  nota?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="border-border/70 bg-surface shadow-card rounded-2xl border p-4 sm:p-5">
      <h3 className="text-foreground font-semibold">{titulo}</h3>
      {nota ? <p className="text-small text-foreground-secondary mt-1">{nota}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  )
}

/** Lista termo/valor: empilhada no celular, duas colunas a partir de `sm`. */
function Ficha({ itens }: { itens: { termo: string; valor: ReactNode }[] }) {
  return (
    <dl className="divide-border divide-y text-sm">
      {itens.map((i) => (
        <div
          key={i.termo}
          className="py-2.5 first:pt-0 last:pb-0 sm:grid sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-3"
        >
          <dt className="text-foreground-muted text-xs sm:text-sm">{i.termo}</dt>
          <dd className="text-foreground mt-0.5 font-medium break-words tabular-nums sm:mt-0">
            {i.valor}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function NavegadoresLiberados() {
  const qc = useQueryClient()
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: queryKeys.dispositivos(),
    queryFn: () => meService.dispositivos(),
  })
  const revogar = useMutation({
    mutationFn: (id: string) => meService.revogarDispositivo(id),
    onSuccess: async () => {
      toast.success('Navegador revogado.', {
        description: 'A próxima entrada por ele vai pedir um código novo.',
      })
      await qc.invalidateQueries({ queryKey: queryKeys.dispositivos() })
      await qc.invalidateQueries({ queryKey: queryKeys.resumoDoPerfil() })
    },
    onError: () => toast.error('Não foi possível revogar este navegador.'),
  })

  return (
    <Painel
      titulo="Navegadores liberados"
      nota="Cada um destes confirmou um código enviado ao seu e-mail. Revogar faz o próximo acesso por ele pedir confirmação de novo: use se não reconhecer algum."
    >
      {isPending ? (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full rounded-lg" />
          <Skeleton className="h-16 w-full rounded-lg" />
        </div>
      ) : isError ? (
        <ErrorState compact error={error} onRetry={() => void refetch()} />
      ) : data.length === 0 ? (
        <EmptyState
          title="Nenhum navegador liberado"
          description="Ao entrar de um navegador novo, ele aparece aqui depois de confirmar o código."
        />
      ) : (
        <ul className="divide-border divide-y">
          {data.map((d) => (
            <li key={d.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <MonitorSmartphone
                className="text-foreground-muted size-5 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="text-foreground text-sm font-medium">{d.rotulo}</p>
                <p className="text-foreground-muted mt-0.5 text-xs">
                  Último uso {formatRelativeTime(d.ultimoUsoEm)}
                  {d.ip ? ` · ${d.ip}` : ''} · liberado em {formatDate(d.criadoEm)}
                </p>
              </div>
              <Button
                size="toque"
                variant="ghost"
                disabled={revogar.isPending}
                onClick={() => revogar.mutate(d.id)}
                aria-label={`Revogar ${d.rotulo}`}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Revogar</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Painel>
  )
}

const ABA = 'min-h-11 flex-none px-3 sm:min-h-0'

/** As cinco seções do perfil em abas roláveis: dados, trabalho, acessos, navegadores e alertas. */
export function SecoesDoPerfil({
  user,
  resumo,
}: {
  user: User
  resumo: ResumoDoPerfil | undefined
}) {
  const exp = ROLE_EXPERIENCE[user.role]

  return (
    <Tabs defaultValue="dados">
      <TabsList className="hpv-scroll-hidden h-auto w-full justify-start overflow-x-auto overscroll-x-contain">
        <TabsTrigger value="dados" className={ABA}>
          Dados pessoais
        </TabsTrigger>
        <TabsTrigger value="trabalho" className={ABA}>
          Meu trabalho
        </TabsTrigger>
        <TabsTrigger value="acessos" className={ABA}>
          Acessos
        </TabsTrigger>
        <TabsTrigger value="dispositivos" className={ABA}>
          Dispositivos
        </TabsTrigger>
        <TabsTrigger value="alertas" className={ABA}>
          Alertas
        </TabsTrigger>
      </TabsList>

      <TabsContent value="dados" className="mt-4 grid gap-4 lg:grid-cols-2">
        <Painel titulo="Vínculo" nota="Como seu acesso é identificado dentro da organização.">
          <Ficha
            itens={[
              { termo: 'Nome', valor: user.name },
              { termo: 'E-mail de acesso', valor: user.email },
              { termo: 'Instituição / unidade', valor: user.institution ?? 'Não informada' },
              { termo: 'Equipe', valor: exp.team },
              { termo: 'Cargo de acesso', valor: ROLE_LABELS[user.role] },
              {
                termo: 'Status da conta',
                valor: (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 capitalize',
                      user.status === 'ativo' ? 'text-tint-good-fg' : 'text-tint-warning-fg',
                    )}
                  >
                    <span
                      className={cn(
                        'size-1.5 rounded-full',
                        user.status === 'ativo' ? 'bg-status-good' : 'bg-status-warning',
                      )}
                    />
                    {user.status}
                  </span>
                ),
              },
            ]}
          />
        </Painel>
        <Painel titulo="Sua atividade" nota="Contado no servidor: nada aqui é estimado.">
          {resumo ? (
            <Ficha
              itens={[
                { termo: 'Conversas iniciadas', valor: formatInteger(resumo.conversas) },
                { termo: 'Perguntas feitas', valor: formatInteger(resumo.perguntas) },
                { termo: 'Alertas resolvidos', valor: formatInteger(resumo.alertasTratados) },
                {
                  termo: 'Membro desde',
                  valor: new Date(resumo.membroDesde).toLocaleDateString('pt-BR'),
                },
              ]}
            />
          ) : (
            <div className="space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-5 w-full" />
              ))}
            </div>
          )}
        </Painel>
      </TabsContent>

      <TabsContent value="trabalho" className="mt-4 grid gap-4 lg:grid-cols-2">
        <Painel titulo="Responsabilidades">
          <ul className="space-y-2.5">
            {exp.responsibilities.map((r) => (
              <li key={r} className="text-foreground-secondary flex items-start gap-2 text-sm">
                <Check className="text-status-good mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {r}
              </li>
            ))}
          </ul>
        </Painel>
        <Painel titulo="Indicadores prioritários">
          <ul className="flex flex-wrap gap-2">
            {exp.indicators.map((i) => (
              <li
                key={i}
                className="bg-surface-alt text-foreground-secondary rounded-full px-3 py-1.5 text-sm font-medium"
              >
                {i}
              </li>
            ))}
          </ul>
        </Painel>
      </TabsContent>

      <TabsContent value="acessos" className="mt-4">
        <Painel
          titulo={`Permissões de ${ROLE_LABELS[user.role]}`}
          nota="O menu e as telas disponíveis são distribuídos automaticamente pelo cargo. Você tem acesso a:"
        >
          <ul className="grid gap-x-4 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
            {permissionsForRole(user.role).map((p) => (
              <li key={p} className="text-foreground-secondary flex items-center gap-2 text-sm">
                <Check className="text-status-good size-3.5 shrink-0" aria-hidden="true" />
                {NOME_DA_PERMISSAO[p] ?? p}
              </li>
            ))}
          </ul>
        </Painel>
      </TabsContent>

      <TabsContent value="dispositivos" className="mt-4">
        <NavegadoresLiberados />
      </TabsContent>

      <TabsContent value="alertas" className="mt-4">
        <AlertasDaRotina user={user} experiencia={exp} />
      </TabsContent>
    </Tabs>
  )
}
