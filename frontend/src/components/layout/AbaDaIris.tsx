import { Hint } from '@/components/ui/tooltip'
import { SparkIcon } from '@/components/ai/SparkIcon'
import { ChevronRight } from 'lucide-react'
import { useNavigate } from 'react-router'
import type { NavigateFunction } from 'react-router'

import { useAuthStore } from '@/stores/authStore'
import { cn } from '@/utils/cn'
import { animarTransicaoLateral } from '@/utils/transicaoDeTema'

const CHAVE_ORIGEM = 'hpvision.iris.origem'

/** Guarda a última tela fora da Nira — é para ela que a seta de voltar leva. */
export function lembrarOrigemDaIris(caminho: string): void {
  try {
    sessionStorage.setItem(CHAVE_ORIGEM, caminho)
  } catch {
    /* Sem armazenamento: a volta cai no painel. */
  }
}

/**
 * Volta uma tela no histórico do navegador, a anterior de verdade. Sem histórico
 * (aba aberta direto nesta tela), cai no `alternativa`.
 */
/** Última tela fora da Nira; sem registro, o painel. */
export function origemDaIris(): string {
  try {
    return sessionStorage.getItem(CHAVE_ORIGEM) || '/dashboard'
  } catch {
    return '/dashboard'
  }
}

export function voltarUmaTela(navigate: NavigateFunction, alternativa: string): void {
  const indice = (window.history.state as { idx?: number } | null)?.idx ?? 0
  if (indice > 0) void navigate(-1)
  else void navigate(alternativa)
}

/**
 * Botão da Nira:
 * - No desktop (>= 1024px): aba elegante na borda direita (top-1/2 right-0).
 * - No mobile (< 1024px): botão flutuante ergonômico na lateral inferior direita
 *   (bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-3.5), nunca obstruindo
 *   o centro da tela nem interferindo na rolagem de dados e tabelas.
 */
export function AbaDaIris() {
  const podeUsar = useAuthStore((state) => state.can('assistente.usar'))
  const navigate = useNavigate()
  if (!podeUsar) return null

  return (
    <>
      {/* Versão Desktop: Aba lateral na borda direita */}
      <div>
        <Hint content="Abrir a Nira (Assistente de Inteligência)">
          <button
            type="button"
            onClick={() => animarTransicaoLateral(navigate, '/iris', 'entrar')}
            aria-label="Abrir a Nira"
            data-print-hidden
            data-passeio="nira"
            className={cn(
              'group fixed top-1/2 right-0 z-40 flex h-14 w-9 -translate-y-1/2 items-center justify-center',
              'border-border bg-surface shadow-raised rounded-l-2xl border border-r-0',
              'text-foreground-secondary hover:text-foreground hover:border-primary/60 hover:w-20',
              'focus-visible:ring-ring transition-all duration-300 outline-none focus-visible:w-20 focus-visible:ring-2',
              'overflow-hidden motion-reduce:transition-none',
            )}
          >
            <span
              aria-hidden="true"
              className="bg-primary/10 absolute inset-0 rounded-l-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            />
            <div className="relative z-10 flex items-center justify-center">
              <SparkIcon className="text-primary size-4.5 shrink-0 transition-transform duration-300 group-hover:scale-110" />
              <span className="text-primary max-w-0 overflow-hidden text-xs font-semibold whitespace-nowrap opacity-0 transition-all duration-200 group-hover:ml-1.5 group-hover:max-w-10 group-hover:opacity-100 group-focus-visible:ml-1.5 group-focus-visible:max-w-10 group-focus-visible:opacity-100">
                Nira
              </span>
            </div>
          </button>
        </Hint>
      </div>
    </>
  )
}

/**
 * Dentro da Nira, no computador: aba na borda direita que leva de volta à tela de
 * onde se veio. Mesma construção da aba que abre a Nira — ícone centrado em
 * repouso e o rótulo só aparece no foco ou no hover, sem ocupar espaço antes.
 * No celular o voltar é o botão do cabeçalho da conversa.
 */
export function AbaDeVoltaDaIris() {
  const navigate = useNavigate()

  return (
    <div>
      <Hint content="Voltar à tela anterior">
        <button
          type="button"
          onClick={() => animarTransicaoLateral(navigate, origemDaIris(), 'sair')}
          aria-label="Voltar para a tela anterior"
          data-print-hidden
          className={cn(
            'group fixed top-1/2 right-0 z-40 flex h-14 w-9 -translate-y-1/2 items-center justify-center',
            'border-border bg-surface shadow-raised rounded-l-2xl border border-r-0',
            'text-foreground-secondary hover:text-foreground hover:border-primary/60 hover:w-24',
            'focus-visible:ring-ring transition-all duration-300 outline-none focus-visible:w-24 focus-visible:ring-2',
            'overflow-hidden motion-reduce:transition-none',
          )}
        >
          <span className="relative z-10 flex items-center justify-center">
            <ChevronRight
              className="size-4.5 shrink-0 rotate-180 transition-transform duration-200 group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
            <span className="max-w-0 overflow-hidden text-xs font-semibold whitespace-nowrap opacity-0 transition-all duration-200 group-hover:ml-1.5 group-hover:max-w-12 group-hover:opacity-100 group-focus-visible:ml-1.5 group-focus-visible:max-w-12 group-focus-visible:opacity-100">
              Voltar
            </span>
          </span>
        </button>
      </Hint>
    </div>
  )
}
