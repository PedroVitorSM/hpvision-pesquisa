import { Hint } from '@/components/ui/tooltip'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { motion } from 'motion/react'
import { PanelLeftOpen } from 'lucide-react'

import { useRegisterPageContext } from '@/app/PageContextProvider'
import { DURATION, EASE } from '@/components/motion/tokens'
import { BoasVindas } from '@/features/assistant/components/BoasVindas'
import { Compositor } from '@/features/assistant/components/Compositor'
import { ConfirmarApagar, type AlvoDeApagar } from '@/features/assistant/components/ConfirmarApagar'
import { BalaoDeMensagem } from '@/features/assistant/components/IrisMensagem'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { IrisMenu, IrisMenuCompacto } from '@/features/assistant/components/IrisMenu'
import { SemMotor } from '@/features/assistant/components/SemMotor'
import { ROTULO_DA_PAGINA, useConversaDaIris } from '@/features/assistant/hooks/useConversaDaIris'
import { useMediaQuery } from '@/hooks/useIsMobile'
import { useAssistantStore } from '@/stores/assistantStore'
import { cn } from '@/utils/cn'

const COLUNA =
  'border-border bg-background shadow-card flex min-h-0 flex-col overflow-hidden lg:rounded-2xl lg:border'
const BOTAO_DO_TOPO =
  'border-border text-foreground-secondary hover:text-foreground hover:bg-surface-alt flex size-11 lg:size-9 shrink-0 items-center justify-center rounded-lg border transition-colors'

/**
 * A Nira: só a conversa, em tela cheia. O menu da esquerda (conversas, histórico,
 * apagar) abre deslizando a partir da borda e fecha pelo mesmo caminho, sem
 * recarregar a conversa. No celular ele cresce até tomar a tela; no computador
 * empurra a conversa. Sem modelo de IA, a caixa de pergunta dá lugar ao aviso.
 */
export function AssistantPage() {
  const { conversationId } = useParams<{ conversationId?: string }>()
  const navigate = useNavigate()
  useRegisterPageContext({ kind: 'pagina', label: ROTULO_DA_PAGINA })

  const draft = useAssistantStore((s) => s.draft)
  const setDraft = useAssistantStore((s) => s.setDraft)
  const anexos = useAssistantStore((s) => s.anexos)
  const limparAnexos = useAssistantStore((s) => s.limparAnexos)
  const pesquisaProfunda = useAssistantStore((s) => s.pesquisaProfunda)
  const setPesquisaProfunda = useAssistantStore((s) => s.setPesquisaProfunda)
  const menuAberto = useAssistantStore((s) => s.menuAberto)
  const setMenuAberto = useAssistantStore((s) => s.setMenuAberto)

  const iris = useConversaDaIris(conversationId)
  const telaGrande = useMediaQuery('(min-width: 64rem)')
  const [menuNoCelular, setMenuNoCelular] = useState(false)
  const [apagar, setApagar] = useState<AlvoDeApagar | null>(null)
  const [texto, setTexto] = useState(draft || '')
  const campoRef = useRef<HTMLTextAreaElement | null>(null)
  const fimDoChatRef = useRef<HTMLDivElement | null>(null)

  /* Veio de "Analisar com Nira": a pergunta já sai sozinha, sem o usuário clicar em enviar. */
  useEffect(() => {
    if (!draft) return
    setDraft('')
    if (iris.motor === 'sem-motor') setTexto(draft)
    else enviarTexto(draft.trim())
  }, [draft, setDraft])

  useEffect(() => {
    fimDoChatRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [iris.messages.length, iris.isStreaming])

  const semMotor = iris.motor === 'sem-motor'
  const semMensagens = iris.messages.length === 0
  const titulo =
    iris.conversaAberta?.title ?? (semMensagens ? 'Nova conversa' : 'Conversa com a Nira')
  const menuVisivel = telaGrande ? menuAberto : menuNoCelular

  const alternarMenu = (aberto: boolean) =>
    telaGrande ? setMenuAberto(aberto) : setMenuNoCelular(aberto)

  const iniciarNovaConversa = () => {
    iris.reiniciar()
    setTexto('')
    limparAnexos()
    /* Conversa nova começa normal; pesquisa profunda é pelo "Nova pesquisa" ou pelo botão. */
    setPesquisaProfunda(false)
    if (conversationId) void navigate('/iris')
  }

  const enviarTexto = (pergunta: string) => {
    if ((!pergunta && anexos.length === 0) || iris.isStreaming || semMotor) return
    setTexto('')
    const anexosAtuais = [...anexos]
    limparAnexos()
    void (async () => {
      await iris.send({
        question: pergunta,
        context: iris.contextoDaPergunta,
        anexos: anexosAtuais,
        pesquisaProfunda,
        modelo: iris.modeloDaPergunta,
      })
      await iris.atualizarLista()
    })()
  }

  const enviarPergunta = () => enviarTexto(texto.trim())

  const rodape = semMotor ? (
    <SemMotor detalhe={iris.semMotor ? iris.error : null} />
  ) : (
    <Compositor
      texto={texto}
      setTexto={setTexto}
      campoRef={campoRef}
      onEnviar={enviarPergunta}
      onInterromper={iris.cancel}
      transmitindo={iris.isStreaming}
      transcricaoAtiva={iris.transcricaoAtiva}
    />
  )

  return (
    <div className="bg-background text-foreground relative flex h-dvh min-h-0 w-full flex-1 overflow-hidden lg:gap-3 lg:p-3">
      {/* Mesmo modelo do menu do site: largura em CSS, sem animação de biblioteca. No celular o
          painel desliza; a conversa de trás fica parada. */}
      {telaGrande ? (
        <IrisMenuCompacto
          conversas={iris.conversas}
          carregando={iris.carregandoConversas}
          conversationId={conversationId}
          podeComecarNova={!semMensagens || Boolean(conversationId)}
          onNovaConversa={iniciarNovaConversa}
          onApagar={(id) => setApagar({ tipo: 'conversa', id })}
        />
      ) : null}
      {/* No celular o menu é a mesma gaveta flutuante do menu do sistema: margens, sombra e entrada suave. */}
      {!telaGrande ? (
        <Sheet open={menuNoCelular} onOpenChange={setMenuNoCelular}>
          <SheetContent
            side="left"
            className="w-[min(20rem,88vw)] gap-0 p-0"
            showCloseButton={false}
          >
            <SheetTitle className="sr-only">Menu da Nira</SheetTitle>
            <SheetDescription className="sr-only">
              Conversas, histórico e pesquisas da Nira
            </SheetDescription>
            <IrisMenu
              conversas={iris.conversas}
              carregando={iris.carregandoConversas}
              conversationId={conversationId}
              podeComecarNova={!semMensagens || Boolean(conversationId)}
              onNovaConversa={iniciarNovaConversa}
              onEscolher={() => setMenuNoCelular(false)}
              onFechar={() => setMenuNoCelular(false)}
              onApagar={(id) => setApagar({ tipo: 'conversa', id })}
            />
          </SheetContent>
        </Sheet>
      ) : null}

      <motion.section
        aria-label="Conversa com a Nira"
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: DURATION.base, ease: EASE }}
        className={cn(COLUNA, 'relative min-w-0 flex-1')}
      >
        <header className="border-border bg-background/80 flex h-14 shrink-0 items-center gap-2 border-b px-3 sm:px-4">
          {!telaGrande && !menuVisivel ? (
            <Hint content="Abrir o menu">
              <button
                type="button"
                onClick={() => alternarMenu(true)}
                aria-label="Abrir o menu"
                className={cn(
                  BOTAO_DO_TOPO,
                  'group hover:border-primary/50 transition-all duration-200 hover:scale-105 active:scale-95',
                )}
              >
                <PanelLeftOpen
                  className="size-[18px] transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            </Hint>
          ) : null}
          <h1 className="text-foreground min-w-0 flex-1 truncate px-1 text-sm font-semibold sm:px-2">
            {titulo}
          </h1>
        </header>

        <div className="hpv-scroll-hidden min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          {iris.conversaComErro ? (
            <p
              role="alert"
              className="bg-tint-critical text-tint-critical-fg text-body-sm mx-auto max-w-3xl rounded-lg px-4 py-3"
            >
              Não foi possível abrir esta conversa. Ela pode ter sido apagada.
            </p>
          ) : semMensagens ? (
            <div className="flex min-h-full items-center">
              <BoasVindas />
            </div>
          ) : (
            <div className="mx-auto w-full max-w-3xl space-y-5">
              {iris.messages.map((mensagem) => (
                <BalaoDeMensagem
                  key={mensagem.id}
                  mensagem={mensagem}
                  onAvaliar={iris.avaliar}
                  onRegenerate={(id) => void iris.regenerate(id)}
                  onApagar={(id) => setApagar({ tipo: 'mensagem', id })}
                />
              ))}
              {iris.error && !iris.semMotor ? (
                <p
                  role="alert"
                  className="bg-tint-critical text-tint-critical-fg text-body-sm rounded-lg px-4 py-3"
                >
                  {iris.error}
                </p>
              ) : null}
              <div ref={fimDoChatRef} />
            </div>
          )}
        </div>

        <div className="shrink-0 px-3 pt-1 pb-4 sm:px-6">
          <div className="mx-auto w-full max-w-3xl">{rodape}</div>
        </div>
      </motion.section>

      <ConfirmarApagar
        alvo={apagar}
        onCancelar={() => setApagar(null)}
        onConfirmar={async (alvo) => {
          if (alvo.tipo === 'mensagem') {
            await iris.apagarMensagem(alvo.id)
          } else {
            await iris.apagarConversa(alvo.id)
          }
        }}
      />
    </div>
  )
}
