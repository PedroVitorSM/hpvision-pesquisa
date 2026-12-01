import { ActionLink } from '@/components/ui/link'
import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'

import {
  AvisoDeAcesso,
  BOTAO_CONTORNO,
  BOTAO_PRINCIPAL,
  CabecalhoDoCartao,
  CampoDeAcesso,
  CampoDeSenha,
  Divisoria,
  GoogleIcon,
  LINK_DE_TEXTO,
  ROTULO,
  rotuloDeEnvio,
} from '@/components/ui/sign-in'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ROLE_LABELS } from '@/constants/permissions'
import { authService } from '@/services'
import { queryKeys } from '@/services/queryKeys'
import type { Role } from '@/types/auth'

/** O que cada cargo enxerga, numa linha. */
const O_QUE_O_CARGO_FAZ: Record<Role, string> = {
  administrador: 'Toda a plataforma: contas, sistema e configurações.',
  pesquisador: 'Dados, modelos e experimentos.',
  analista: 'Painel, risco e relatórios.',
  visualizador: 'Consulta dos painéis e indicadores.',
}

/** As etapas do cadastro, para a pessoa saber o que vem depois deste formulário. */
const ETAPAS = ['Dados', 'Código do e-mail', 'Acesso liberado'] as const

interface SignUpFormProps {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onGoogle: () => void
  onEntrar: () => void
  erro?: string | null
  enviando?: boolean
  rateLimitSeconds?: number
}

/**
 * Criar conta — nome, e-mail, senha e o cargo.
 *
 * O seletor só lista cargo sem titular, e cada cargo some quando alguém o
 * confirma. Com os quatro ocupados não há o que escolher: o cadastro vira o
 * normal, como visualizador aguardando a aprovação da administração.
 */
export function SignUpForm({
  onSubmit,
  onGoogle,
  onEntrar,
  erro,
  enviando,
  rateLimitSeconds = 0,
}: SignUpFormProps) {
  const bloqueado = rateLimitSeconds > 0
  /* isError na mão: sem isso, um 500 nestá consulta deixava o cadastro travado
     em lista vazia, sem explicar nada — a pessoa não sabia se "sem cargo" era
     fila, bug ou servidor fora. */
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: queryKeys.papeis(),
    queryFn: () => authService.papeis(),
    retry: 2,
  })
  const [escolhido, setEscolhido] = useState('')

  const livres = (data?.papeis ?? []).filter((p) => p.disponivel).map((p) => p.papel)
  const normal = data?.modo === 'normal'
  /* Se o cargo escolhido acabou de ser ocupado (lista recarregada), ele sai. */
  const papel = livres.includes(escolhido as Role) ? (escolhido as Role) : ''
  const faltaCargo = !normal && !papel

  return (
    <div className="flex flex-col gap-7">
      <ol
        className="text-foreground-muted flex items-center gap-2 text-xs"
        aria-label="Etapas do cadastro"
      >
        {ETAPAS.map((etapa, i) => (
          <li
            key={etapa}
            className="flex items-center gap-2"
            aria-current={i === 0 ? 'step' : undefined}
          >
            {i > 0 ? <span className="bg-border h-px w-4" aria-hidden="true" /> : null}
            <span className={i === 0 ? 'text-foreground font-semibold' : undefined}>
              {i + 1}. {etapa}
            </span>
          </li>
        ))}
      </ol>

      <CabecalhoDoCartao titulo="Crie sua conta">
        Confirmamos o e-mail com um código de 6 dígitos.
      </CabecalhoDoCartao>

      {erro ? <AvisoDeAcesso tipo="erro">{erro}</AvisoDeAcesso> : null}

      <form className="grid gap-5" onSubmit={onSubmit} autoComplete="on">
        <CampoDeAcesso
          rotulo="Nome completo"
          id="cadastro-nome"
          name="name"
          required
          autoComplete="name"
          placeholder="Digite o seu nome completo"
          disabled={bloqueado}
        />
        <CampoDeAcesso
          rotulo="E-mail"
          id="cadastro-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="Digite o seu e-mail"
          disabled={bloqueado}
        />
        <CampoDeSenha
          rotulo="Senha"
          id="cadastro-senha"
          name="password"
          required
          minLength={8}
          autoComplete="new-password"
          placeholder="Digite a sua senha (mínimo de 8)"
          disabled={bloqueado}
        />

        {normal ? (
          <AvisoDeAcesso tipo="aviso">
            Você entra como Visualizador. A administração aprova o acesso depois que o e-mail for
            confirmado.
          </AvisoDeAcesso>
        ) : (
          <div>
            <label htmlFor="cadastro-cargo" className={ROTULO}>
              Cargo
            </label>
            <Select value={papel} onValueChange={setEscolhido} disabled={bloqueado || isPending}>
              <SelectTrigger
                id="cadastro-cargo"
                className="border-input bg-surface! focus-visible:border-ring h-11 w-full rounded-lg px-3.5"
              >
                <SelectValue placeholder={isPending ? 'Carregando cargos…' : 'Escolha o cargo'} />
              </SelectTrigger>
              <SelectContent>
                {livres.map((p) => (
                  <SelectItem key={p} value={p}>
                    {ROLE_LABELS[p]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <input type="hidden" name="papel" value={papel} />
            {isError ? (
              <p className="mt-1.5 text-sm text-rose-600">
                Não deu para carregar os cargos agora:{' '}
                <button type="button" onClick={() => void refetch()} className="underline">
                  tentar de novo
                </button>
                .
              </p>
            ) : null}
            <p className="text-foreground-muted mt-1.5 min-h-4 text-xs">
              {papel
                ? O_QUE_O_CARGO_FAZ[papel]
                : 'Cada cargo tem um titular; o que já tem não aparece.'}
            </p>
          </div>
        )}

        <button
          type="submit"
          disabled={enviando || bloqueado || faltaCargo}
          className={BOTAO_PRINCIPAL}
        >
          {rotuloDeEnvio(rateLimitSeconds, enviando, 'Criando conta…', 'Criar conta')}
        </button>
      </form>

      <Divisoria>ou</Divisoria>

      <button type="button" onClick={onGoogle} className={BOTAO_CONTORNO}>
        <GoogleIcon />
        Continuar com Google
      </button>

      <p className="text-foreground-secondary text-sm">
        Já tem conta?{' '}
        <ActionLink type="button" onClick={onEntrar} className={LINK_DE_TEXTO}>
          Entrar
        </ActionLink>
      </p>
    </div>
  )
}
