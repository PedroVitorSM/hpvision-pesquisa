import { ShieldCheck, Workflow } from 'lucide-react'

import { ROLE_LABELS } from '@/constants/permissions'
import type { Experiencia } from '@/features/settings/componentes/configuracoes/AlertasDaRotina'
import { GrupoDeAjustes } from '@/features/settings/componentes/configuracoes/GrupoDeAjustes'

import type { User } from '@/types/auth'

/** Para quem a configuração vale: nome, cargo e o que o cargo define (escopo, foco, alertas sugeridos). */
export function ParaQuemVale({
  user,
  experiencia,
}: {
  user: User | null
  experiencia: Experiencia
}) {
  return (
    <section
      aria-label="Configuração ativa"
      className="bg-primary text-primary-foreground rounded-xl p-4 sm:p-5"
    >
      <p className="text-xs opacity-75">Configuração ativa para</p>
      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="font-display text-xl font-bold">{user ? user.name : 'seu acesso'}</p>
        {user ? (
          <span className="rounded-full border border-current/30 px-2.5 py-0.5 text-xs font-semibold">
            {ROLE_LABELS[user.role]}
          </span>
        ) : null}
      </div>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs opacity-75">Escopo</dt>
          <dd className="mt-0.5 font-medium">{experiencia.scope}</dd>
        </div>
        <div>
          <dt className="text-xs opacity-75">Foco recomendado</dt>
          <dd className="mt-0.5 font-medium">{experiencia.focus}</dd>
        </div>
        <div>
          <dt className="text-xs opacity-75">Alertas sugeridos</dt>
          <dd className="mt-0.5 font-medium">
            {experiencia.defaultNotifications.length} sinais para acompanhar
          </dd>
        </div>
      </dl>
    </section>
  )
}

/** O acesso que o cargo dá (quantos módulos) e o ritmo de trabalho sugerido. */
export function AcessoECadencia({
  experiencia,
  modulos,
}: {
  experiencia: Experiencia
  modulos: number
}) {
  return (
    <>
      <GrupoDeAjustes
        titulo="Acesso e privacidade"
        Icone={ShieldCheck}
        descricao="Seu papel controla os módulos que aparecem no menu e os dados que você pode consultar."
      >
        <p className="bg-surface-alt text-foreground flex items-center justify-between rounded-lg px-3 py-2.5 text-sm">
          Permissões derivadas do cargo
          <span className="text-foreground-secondary text-xs tabular-nums">{modulos} módulos</span>
        </p>
      </GrupoDeAjustes>
      <GrupoDeAjustes titulo="Como você trabalha" Icone={Workflow} descricao={experiencia.summary}>
        <p className="border-primary/20 bg-primary/8 rounded-lg border px-3 py-2.5">
          <span className="text-primary block text-xs font-semibold">Cadência sugerida</span>
          <span className="text-foreground mt-0.5 block text-sm font-medium">
            {experiencia.cadence}
          </span>
        </p>
      </GrupoDeAjustes>
    </>
  )
}
