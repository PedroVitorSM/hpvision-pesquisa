import { useState } from 'react'
import { CalendarDays, KeyRound, Mail, Pencil, SlidersHorizontal, Trash2 } from 'lucide-react'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ROLE_LABELS } from '@/constants/permissions'
import { ROLE_EXPERIENCE } from '@/constants/roleExperience'
import { resolveAssistantMediaUrl } from '@/features/assistant/api/assistantBackend'
import { EditarPerfil } from '@/features/settings/componentes/perfil/EditarPerfil'
import { ExcluirConta, TrocarEmail, TrocarSenha } from '@/features/settings/componentes/perfil/SegurancaDaConta'
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  iniciais,
} from '@/features/settings/componentes/primitivos'
import type { meService } from '@/services'
import { cn } from '@/utils/cn'
import { formatInteger, formatRelativeTime } from '@/utils/format'

import type { User } from '@/types/auth'

export type ResumoDoPerfil = Awaited<ReturnType<typeof meService.resumo>>

type Janela = 'perfil' | 'senha' | 'email' | 'excluir' | null

/**
 * Quem é a pessoa: capa, foto, nome, contato, cargo e situação, a atividade
 * contada no servidor e as ações da conta. Os números só aparecem depois da
 * resposta (esqueleto antes).
 */
export function CartaoDaPessoa({
  user,
  resumo,
  carregando,
}: {
  user: User
  resumo: ResumoDoPerfil | undefined
  carregando: boolean
}) {
  const [janela, setJanela] = useState<Janela>(null)
  const urlCapa = resolveAssistantMediaUrl(user.logo)
  const numeros = [
    { rotulo: 'Perguntas ao Assistente', valor: resumo ? formatInteger(resumo.perguntas) : null },
    { rotulo: 'Alertas tratados', valor: resumo ? formatInteger(resumo.alertasTratados) : null },
    { rotulo: 'Navegadores liberados', valor: resumo ? formatInteger(resumo.dispositivos) : null },
    {
      rotulo: 'Último acesso',
      valor: resumo
        ? resumo.ultimoAcesso
          ? formatRelativeTime(resumo.ultimoAcesso)
          : 'Este é o primeiro'
        : null,
    },
  ]

  return (
    <section
      aria-label="Seu perfil"
      className="border-border/70 bg-surface shadow-card overflow-hidden rounded-2xl border"
    >
      <div className="bg-accent-solid-to h-24 sm:h-32">
        {urlCapa ? <img src={urlCapa} alt="" className="size-full object-cover" /> : null}
      </div>

      <div className="px-4 pb-4 sm:px-6 sm:pb-6">
        <div className="relative -mt-10 w-fit sm:-mt-12">
          <Avatar className="border-surface bg-accent size-20 border-4 sm:size-24">
            {user.avatar ? <AvatarImage src={user.avatar} alt="" /> : null}
            <AvatarFallback className="text-primary bg-transparent text-xl font-semibold">
              {iniciais(user.name)}
            </AvatarFallback>
          </Avatar>
          <span
            aria-hidden="true"
            className={cn(
              'border-surface absolute right-1 bottom-1 size-4 rounded-full border-2',
              user.status === 'ativo' ? 'bg-status-good' : 'bg-status-warning',
            )}
          />
        </div>

        <div className="mt-3 md:flex md:items-start md:justify-between md:gap-6">
          <div className="min-w-0">
            <h2 className="font-display text-foreground text-2xl leading-tight font-bold text-balance sm:text-3xl">
              {user.name}
            </h2>
            <p className="text-foreground-secondary mt-1 text-sm break-all">{user.email}</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span className="border-border text-foreground rounded-md border px-2 py-0.5 font-semibold">
                {ROLE_LABELS[user.role]}
              </span>
              <span className="text-foreground-muted">
                <span className="capitalize">{user.status}</span>
                {user.institution ? ` · ${user.institution}` : ''}
              </span>
            </p>
          </div>
          <Button
            size="toque"
            className="mt-4 w-full md:mt-0 md:w-auto"
            onClick={() => setJanela('perfil')}
          >
            <Pencil className="size-3.5" aria-hidden="true" />
            Editar perfil
          </Button>
        </div>

        <p className="text-foreground-secondary mt-4 max-w-2xl text-sm leading-relaxed">
          {ROLE_EXPERIENCE[user.role].summary}
        </p>

        <dl className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
          {numeros.map((n) => (
            <div key={n.rotulo} className="bg-surface-alt rounded-lg px-3 py-2.5">
              <dt className="text-foreground-muted text-xs leading-tight">{n.rotulo}</dt>
              <dd className="text-foreground mt-1 text-lg font-semibold tabular-nums">
                {n.valor ?? (carregando ? <Skeleton className="h-6 w-12" /> : 'Sem dado')}
              </dd>
            </div>
          ))}
        </dl>

        <div className="border-border mt-4 grid grid-cols-2 gap-2 border-t pt-4 sm:flex sm:flex-wrap sm:items-center">
          <Button size="toque" variant="outline" onClick={() => setJanela('senha')}>
            <KeyRound className="size-3.5" aria-hidden="true" />
            Alterar senha
          </Button>
          <Button size="toque" variant="outline" onClick={() => setJanela('email')}>
            <Mail className="size-3.5" aria-hidden="true" />
            Alterar e-mail
          </Button>
          <Button size="toque" variant="outline" onClick={() => setJanela('excluir')}>
            <Trash2 className="size-3.5" aria-hidden="true" />
            Excluir minha conta
          </Button>
          <Button asChild size="toque" variant="outline" className="col-span-2 sm:col-span-1">
            <Link to="/configuracoes">
              <SlidersHorizontal className="size-3.5" aria-hidden="true" />
              Configurações
            </Link>
          </Button>
          {resumo ? (
            <span className="text-foreground-muted col-span-2 inline-flex items-center gap-1.5 text-xs sm:ml-auto">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              No HPVISION desde {new Date(resumo.membroDesde).toLocaleDateString('pt-BR')}
            </span>
          ) : null}
        </div>
      </div>

      {janela === 'perfil' ? (
        <EditarPerfil
          user={user}
          onFechar={() => setJanela(null)}
          onTrocarEmail={() => setJanela('email')}
        />
      ) : null}
      {janela === 'senha' ? <TrocarSenha onFechar={() => setJanela(null)} /> : null}
      {janela === 'email' ? <TrocarEmail onFechar={() => setJanela(null)} /> : null}
      {janela === 'excluir' ? <ExcluirConta onFechar={() => setJanela(null)} /> : null}
    </section>
  )
}
