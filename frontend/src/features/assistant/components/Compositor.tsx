import { Hint } from '@/components/ui/tooltip'
import { useRef, type KeyboardEvent, type RefObject } from 'react'
import {
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  LoaderCircle,
  Mic,
  Paperclip,
  Radar,
  Send,
  Square,
  Volume2,
  X,
} from 'lucide-react'

import { SparkIcon } from '@/components/ai/SparkIcon'
import { BarraDeGravacao, useDitado } from '@/features/assistant/components/Ditado'
import { formatarTamanho, useAnexosDaIris } from '@/features/assistant/hooks/useAnexosDaIris'
import { useAssistantStore } from '@/stores/assistantStore'
import { cn } from '@/utils/cn'

const ICONE_DO_ANEXO = {
  imagem: ImageIcon,
  audio: Volume2,
  planilha: FileSpreadsheet,
  documento: FileText,
}

const BOTAO =
  'border-iris-borda text-iris-texto-2 hover:text-iris-texto hover:bg-iris-fundo-2 flex size-11 sm:size-9 shrink-0 items-center justify-center rounded-lg border transition-colors disabled:opacity-40'

interface CompositorProps {
  texto: string
  setTexto: (valor: string | ((atual: string) => string)) => void
  campoRef: RefObject<HTMLTextAreaElement | null>
  onEnviar: () => void
  onInterromper: () => void
  transmitindo: boolean
  transcricaoAtiva: boolean
}

/** A caixa de pergunta: chips de contexto e anexos, texto, anexar, ditar, pesquisa profunda e enviar. */
export function Compositor({
  texto,
  setTexto,
  campoRef,
  onEnviar,
  onInterromper,
  transmitindo,
  transcricaoAtiva,
}: CompositorProps) {
  const attachedContext = useAssistantStore((s) => s.attachedContext)
  const clearAttachedContext = useAssistantStore((s) => s.clearAttachedContext)
  const anexos = useAssistantStore((s) => s.anexos)
  const removerAnexo = useAssistantStore((s) => s.removerAnexo)
  const pesquisaProfunda = useAssistantStore((s) => s.pesquisaProfunda)
  const setPesquisaProfunda = useAssistantStore((s) => s.setPesquisaProfunda)
  const aoEscolherArquivos = useAnexosDaIris()
  const inputAnexoRef = useRef<HTMLInputElement | null>(null)

  const ditado = useDitado((transcrito) => {
    setTexto((atual) => (atual.trim() ? `${atual.trimEnd()} ${transcrito}` : transcrito))
    campoRef.current?.focus()
  })

  const aoTeclar = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      onEnviar()
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onEnviar()
      }}
      className="mx-auto w-full max-w-3xl space-y-2"
    >
      {attachedContext || anexos.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {attachedContext ? (
            <span className="border-iris-borda bg-iris-campo text-micro text-iris-texto-2 inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-medium">
              <SparkIcon className="size-3" />
              <span>{attachedContext.label}</span>
              <button
                type="button"
                onClick={clearAttachedContext}
                aria-label="Remover contexto anexado"
                className="hover:bg-iris-fundo-2 ml-0.5 rounded p-0.5"
              >
                <X className="size-3" />
              </button>
            </span>
          ) : null}
          {anexos.map((anexo) => {
            const Icone = ICONE_DO_ANEXO[anexo.tipo]
            return (
              <span
                key={anexo.id}
                className={cn(
                  'text-micro inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1',
                  anexo.erro
                    ? 'bg-tint-critical text-tint-critical-fg border-transparent'
                    : 'border-iris-borda bg-iris-campo text-iris-texto',
                )}
              >
                <Icone className="size-3.5" />
                <span className="max-w-[160px] truncate">{anexo.nome}</span>
                <span className="text-iris-texto-3 text-[10px]">
                  {anexo.lendo ? 'lendo…' : anexo.erro ? 'erro' : formatarTamanho(anexo.tamanho)}
                </span>
                <button
                  type="button"
                  onClick={() => removerAnexo(anexo.id)}
                  aria-label={`Remover anexo ${anexo.nome}`}
                  className="hover:bg-iris-fundo-2 rounded p-0.5"
                >
                  <X className="size-3" />
                </button>
              </span>
            )
          })}
        </div>
      ) : null}

      <div className="border-iris-borda bg-iris-painel focus-within:border-iris-borda-forte focus-within:ring-ring/20 shadow-card rounded-2xl border p-2.5 transition-[border-color,box-shadow] focus-within:ring-[3px]">
        <input
          ref={inputAnexoRef}
          type="file"
          multiple
          onChange={aoEscolherArquivos}
          className="hidden"
          aria-hidden="true"
        />

        {ditado.estado === 'gravando' ? (
          <BarraDeGravacao
            stream={ditado.stream}
            inicio={ditado.inicio}
            onCancelar={ditado.cancelar}
            onConcluir={ditado.concluir}
          />
        ) : (
          <>
            <textarea
              ref={campoRef}
              rows={2}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={aoTeclar}
              placeholder={
                ditado.estado === 'transcrevendo'
                  ? 'Escrevendo o que você disse…'
                  : 'Pergunte à Nira…'
              }
              aria-label="Mensagem para a Nira"
              className="text-body-sm text-iris-texto placeholder:text-iris-texto-3 block max-h-40 min-h-[44px] w-full resize-none bg-transparent px-2 py-1 focus:outline-none max-sm:text-[16px]"
            />
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Hint content="Anexar documento, planilha ou relatório">
                <button
                  type="button"
                  onClick={() => inputAnexoRef.current?.click()}
                  aria-label="Anexar arquivo"
                  className={BOTAO}
                >
                  <Paperclip className="size-4" />
                </button>
              </Hint>
              {transcricaoAtiva ? (
                <Hint content="Ditar por voz">
                  <button
                    type="button"
                    onClick={ditado.iniciar}
                    disabled={ditado.estado === 'transcrevendo'}
                    aria-label="Ditar pergunta por voz"
                    className={BOTAO}
                  >
                    {ditado.estado === 'transcrevendo' ? (
                      <LoaderCircle className="size-4 animate-spin" />
                    ) : (
                      <Mic className="size-4" />
                    )}
                  </button>
                </Hint>
              ) : null}
              <Hint content="Pesquisa profunda: a Nira planeja, consulta a base curada, os dados do HPVISION e artigos do PubMed, e entrega um relatório com fontes (limite diário)">
                <button
                  type="button"
                  onClick={() => setPesquisaProfunda(!pesquisaProfunda)}
                  aria-pressed={pesquisaProfunda}
                  className={cn(
                    'text-micro inline-flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-0 font-medium transition-colors sm:h-9 sm:w-auto sm:px-3',
                    pesquisaProfunda
                      ? 'border-iris-borda-forte bg-iris-fundo-2 text-iris-texto'
                      : 'border-iris-borda text-iris-texto-2 hover:text-iris-texto',
                  )}
                >
                  <Radar className="size-4 sm:size-3.5" />
                  <span className="sr-only sm:not-sr-only">Pesquisa profunda</span>
                </button>
              </Hint>
              <span className="flex-1" />
              {transmitindo ? (
                <button
                  type="button"
                  onClick={onInterromper}
                  aria-label="Interromper resposta"
                  className={BOTAO}
                >
                  <Square className="size-4 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!texto.trim() && anexos.length === 0}
                  aria-label="Enviar pergunta para a Nira"
                  className="bg-primary text-primary-foreground hover:bg-primary-hover flex size-11 shrink-0 items-center justify-center rounded-lg transition-colors disabled:opacity-40 sm:size-9"
                >
                  <Send className="size-4" />
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {ditado.erro ? (
        <p
          role="alert"
          className="text-micro text-tint-critical-fg flex items-center justify-between gap-3 px-2"
        >
          {ditado.erro}
          <button
            type="button"
            onClick={ditado.limparErro}
            className="underline underline-offset-2"
          >
            Fechar
          </button>
        </p>
      ) : null}
    </form>
  )
}
