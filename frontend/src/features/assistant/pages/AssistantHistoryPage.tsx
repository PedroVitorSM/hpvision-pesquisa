import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, MessageSquare, Plus, Radar, Search } from 'lucide-react'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { IrisLogo } from '@/components/ai/SparkIcon'
import { voltarUmaTela } from '@/components/layout/AbaDaIris'
import { NavLink } from '@/components/ui/link'
import { ConfirmarApagar, type AlvoDeApagar } from '@/features/assistant/components/ConfirmarApagar'
import { IrisMenuCompacto } from '@/features/assistant/components/IrisMenu'
import {
  BOTAO_DO_HISTORICO,
  GradeDeConversas,
  PaginacaoDoHistorico,
  VazioDoHistorico,
} from '@/features/assistant/components/ListaDoHistorico'
import { useHistoricoDaIris } from '@/features/assistant/hooks/useHistoricoDaIris'
import { assistantService } from '@/services'
import { queryKeys } from '@/services/queryKeys'
import { useAssistantStore } from '@/stores/assistantStore'

const TEXTOS = {
  historico: {
    titulo: 'Histórico da Nira',
    descricao: 'Todas as conversas com a Nira, das mais recentes às mais antigas.',
    vazio: 'Nenhuma conversa ainda',
    vazioDescricao: 'As perguntas que você fizer à Nira ficam guardadas aqui, para retomar depois.',
    comecar: 'Começar uma conversa',
  },
  pesquisas: {
    titulo: 'Pesquisas',
    descricao:
      'Conversas em pesquisa profunda: a Nira cruza cobertura, doses e risco antes de responder.',
    vazio: 'Nenhuma pesquisa ainda',
    vazioDescricao: 'Comece uma pesquisa profunda e ela fica guardada aqui.',
    comecar: 'Nova pesquisa',
  },
}

/**
 * Histórico e Pesquisas da Nira — a mesma tela de lista; em `pesquisas`, só as
 * conversas com pesquisa profunda e o botão de começar uma. Mesmo fundo e mesmo
 * menu da conversa.
 */
export function AssistantHistoryPage({ modo = 'historico' }: { modo?: 'historico' | 'pesquisas' }) {
  const navigate = useNavigate()
  const textos = TEXTOS[modo]
  const setPesquisaProfunda = useAssistantStore((s) => s.setPesquisaProfunda)
  const h = useHistoricoDaIris(modo)
  const queryClient = useQueryClient()
  const [apagar, setApagar] = useState<AlvoDeApagar | null>(null)

  const apagarConversa = async (alvo: AlvoDeApagar) => {
    await assistantService.apagarConversa(alvo.id)
    queryClient.removeQueries({ queryKey: queryKeys.conversation(alvo.id) })
    await queryClient.invalidateQueries({ queryKey: queryKeys.conversations() })
  }
  useRegisterPageContext({ kind: 'pagina', label: textos.titulo })

  const novaPesquisa = () => {
    setPesquisaProfunda(true)
    void navigate('/iris')
  }

  const comecar =
    modo === 'pesquisas' ? (
      <button type="button" onClick={novaPesquisa} className={BOTAO_DO_HISTORICO}>
        {textos.comecar}
      </button>
    ) : (
      <NavLink to="/iris" className={BOTAO_DO_HISTORICO}>
        {textos.comecar}
      </NavLink>
    )

  return (
    <div className="bg-background text-foreground relative flex h-dvh min-h-0 w-full flex-1 overflow-hidden lg:gap-3 lg:p-3">
      <div className="hidden lg:flex">
        <IrisMenuCompacto
          conversas={h.conversas}
          carregando={h.isPending}
          conversationId={undefined}
          podeComecarNova
          onNovaConversa={() => {
            if (modo === 'pesquisas') novaPesquisa()
            else {
              setPesquisaProfunda(false)
              void navigate('/iris')
            }
          }}
          onApagar={(id) => setApagar({ tipo: 'conversa', id })}
        />
      </div>

      <section
        aria-label={textos.titulo}
        className="border-border bg-background shadow-card hpv-scroll-hidden flex min-h-0 min-w-0 flex-1 flex-col space-y-5 overflow-y-auto p-4 sm:p-6 lg:rounded-2xl lg:border"
      >
        <header className="space-y-3">
          <div className="border-iris-borda/60 flex items-center justify-between gap-2 border-b pb-3 lg:hidden">
            <button
              type="button"
              onClick={() => voltarUmaTela(navigate, '/iris')}
              aria-label="Voltar para a tela anterior"
              className="flex min-h-11 items-center gap-2"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <IrisLogo size="sm" />
              <span className="text-body-sm text-iris-texto font-semibold">Nira</span>
            </button>
            <div className="flex items-center gap-1">
              <NavLink
                to="/iris"
                className="text-micro text-iris-texto-2 hover:text-iris-texto bg-iris-campo border-iris-borda inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 font-medium transition-colors"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                Conversar
              </NavLink>
            </div>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="space-y-1">
                <h1 className="text-h2 text-iris-texto flex items-center gap-2 font-semibold tracking-tight">
                  {modo === 'pesquisas' ? <Radar className="size-6" aria-hidden="true" /> : null}
                  {textos.titulo}
                </h1>
                <p className="text-body-sm text-iris-texto-3">{textos.descricao}</p>
              </div>
            </div>
            {modo === 'pesquisas' ? (
              <button
                type="button"
                onClick={novaPesquisa}
                className="bg-primary text-primary-foreground hover:bg-primary-hover text-body-sm inline-flex h-10 items-center gap-2 rounded-lg px-4 font-semibold transition-colors"
              >
                <Plus className="size-4" aria-hidden="true" />
                Nova pesquisa
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPesquisaProfunda(false)
                  void navigate('/iris')
                }}
                className="bg-primary text-primary-foreground hover:bg-primary-hover text-body-sm inline-flex h-10 items-center gap-2 rounded-lg px-4 font-semibold transition-colors"
              >
                <Plus className="size-4" aria-hidden="true" />
                Nova conversa
              </button>
            )}
          </div>
        </header>

        <div className="relative">
          <Search
            className="text-iris-texto-3 pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={h.busca}
            onChange={(e) => h.atualizarParametros({ busca: e.target.value, pagina: null })}
            placeholder="Buscar por assunto..."
            aria-label={`Buscar em ${textos.titulo}`}
            className="border-iris-borda bg-iris-campo/70 text-body-sm text-iris-texto placeholder:text-iris-texto-3 focus:border-iris-acento/60 h-11 w-full rounded-lg border pr-4 pl-10 focus:outline-none"
          />
        </div>

        {h.isPending ? (
          <ul
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
            aria-label="Carregando"
          >
            {Array.from({ length: 8 }, (_, idx) => (
              <li key={idx} className="bg-iris-fundo-2 h-[68px] animate-pulse rounded-xl" />
            ))}
          </ul>
        ) : h.isError ? (
          <VazioDoHistorico
            icone={MessageSquare}
            titulo="Não foi possível carregar as conversas"
            descricao="O servidor da Nira não respondeu. Tente de novo em instantes."
            acao={
              <button type="button" onClick={() => void h.refetch()} className={BOTAO_DO_HISTORICO}>
                Tentar novamente
              </button>
            }
          />
        ) : h.total === 0 ? (
          <VazioDoHistorico
            icone={modo === 'pesquisas' ? Radar : MessageSquare}
            titulo={textos.vazio}
            descricao={textos.vazioDescricao}
            acao={comecar}
          />
        ) : h.fatia.length === 0 ? (
          <VazioDoHistorico
            icone={Search}
            titulo="Nenhuma conversa com esse assunto"
            descricao={
              <>
                Nada em {h.total} {h.total === 1 ? 'conversa' : 'conversas'} corresponde a{' '}
                <b>“{h.busca.trim()}”</b>.
              </>
            }
            acao={
              <button
                type="button"
                className={BOTAO_DO_HISTORICO}
                onClick={() => h.atualizarParametros({ busca: null })}
              >
                Limpar busca
              </button>
            }
          />
        ) : (
          <>
            <GradeDeConversas
              itens={h.fatia}
              onApagar={(id) => setApagar({ tipo: 'conversa', id })}
            />
            {h.totalPaginas > 1 ? (
              <PaginacaoDoHistorico
                inicio={h.inicio}
                quantos={h.fatia.length}
                total={h.filtradas.length}
                totalSemFiltro={h.total}
                filtrando={Boolean(h.busca.trim())}
                paginaAtual={h.paginaAtual}
                totalPaginas={h.totalPaginas}
                paginasVisiveis={h.paginasVisiveis}
                irPara={(pagina) => h.atualizarParametros({ pagina: String(pagina) })}
              />
            ) : null}
          </>
        )}
      </section>

      <ConfirmarApagar
        alvo={apagar}
        onCancelar={() => setApagar(null)}
        onConfirmar={apagarConversa}
      />
    </div>
  )
}
