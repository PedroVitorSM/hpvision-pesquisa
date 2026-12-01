import { Anchor } from '@/components/ui/link'
import { useState } from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Loader2,
  Paperclip,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react'

import { IrisLogo, SparkIcon } from '@/components/ai/SparkIcon'
import { cn } from '@/utils/cn'
import { formatRelativeTime } from '@/utils/format'

import type { ChatMessage, MessageFeedback } from '@/features/assistant/types'

const TITULO = 'text-iris-texto text-body-sm font-bold tracking-tight'

/**
 * Markdown da resposta com a cara da Nira.
 *
 * Sem `rehype-raw`: HTML que venha no texto do modelo aparece como texto, nunca
 * como marcação — é o que impede uma resposta de injetar código na página.
 */
const COMPONENTES: Components = {
  h1: ({ children }) => <h3 className={TITULO}>{children}</h3>,
  h2: ({ children }) => <h3 className={TITULO}>{children}</h3>,
  h3: ({ children }) => <h3 className={TITULO}>{children}</h3>,
  h4: ({ children }) => <h4 className={TITULO}>{children}</h4>,
  p: ({ children }) => <p className="text-iris-texto-2 leading-relaxed">{children}</p>,
  strong: ({ children }) => <strong className="text-iris-texto font-bold">{children}</strong>,
  em: ({ children }) => <em className="text-iris-texto-2 italic">{children}</em>,
  ul: ({ children }) => <ul className="list-disc space-y-1.5 pl-4">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal space-y-1.5 pl-5">{children}</ol>,
  li: ({ children }) => <li className="text-iris-texto-2 marker:text-primary">{children}</li>,
  a: ({ children, href }) => (
    <Anchor
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary font-medium underline-offset-2 hover:underline"
    >
      {children}
    </Anchor>
  ),
  blockquote: ({ children }) => (
    <blockquote className="border-primary/40 text-iris-texto-3 border-l-2 pl-3">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="border-iris-borda" />,
  pre: ({ children }) => (
    <pre className="bg-surface-sunken border-iris-borda text-iris-texto hpv-scroll-hidden overflow-x-auto rounded-2xl border p-3 font-mono text-[0.82em] [&>code]:bg-transparent [&>code]:p-0">
      {children}
    </pre>
  ),
  code: ({ children }) => (
    <code className="bg-primary/10 text-primary border-primary/20 rounded border px-1.5 py-0.5 font-mono text-[0.82em] font-semibold">
      {children}
    </code>
  ),
  table: ({ children }) => (
    <div className="hpv-scroll-hidden overflow-x-auto">
      <table className="text-micro w-full border-collapse text-left">{children}</table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="border-iris-borda bg-surface-sunken/40 border-b">{children}</thead>
  ),
  tr: ({ children }) => (
    <tr className="border-iris-borda/60 hover:bg-surface-sunken/30 border-b transition-colors last:border-b-0">
      {children}
    </tr>
  ),
  th: ({ children }) => (
    <th scope="col" className="text-iris-texto-3 py-1.5 pr-3 font-semibold">
      {children}
    </th>
  ),
  td: ({ children }) => <td className="text-iris-texto-2 py-1.5 pr-3">{children}</td>,
}

/** O que a Nira foi buscar na base: ao vivo enquanto pensa, recolhido depois. */
function EtapasDaResposta({ etapas, pensando }: { etapas: string[]; pensando: boolean }) {
  if (pensando)
    return (
      <ol aria-live="polite" className="space-y-1.5">
        {etapas.map((etapa, i) => {
          const atual = i === etapas.length - 1
          return (
            <li
              key={`${i}-${etapa}`}
              className="text-micro text-iris-texto-2 flex items-center gap-2"
            >
              {atual ? (
                <Loader2
                  className="text-iris-acento size-3.5 shrink-0 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2 className="text-iris-acento size-3.5 shrink-0" aria-hidden="true" />
              )}
              {etapa}
            </li>
          )
        })}
      </ol>
    )

  return (
    <details className="group text-micro text-iris-texto-3">
      <summary className="hover:text-iris-texto-2 inline-flex cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden">
        <Database className="text-iris-acento size-3.5" aria-hidden="true" />
        {etapas.length === 1 ? '1 consulta à base' : `${etapas.length} consultas à base`}
        <span className="text-iris-texto-3/70 group-open:hidden">· ver</span>
      </summary>
      <ul className="mt-2 space-y-1 pl-5">
        {etapas.map((etapa, i) => (
          <li key={`${i}-${etapa}`} className="list-disc">
            {etapa}
          </li>
        ))}
      </ul>
    </details>
  )
}

export function ConteudoMensagem({
  content,
  streaming,
  etapas = [],
}: {
  content: string
  streaming?: boolean
  etapas?: string[]
}) {
  if (!content && streaming)
    return etapas.length > 0 ? (
      <EtapasDaResposta etapas={etapas} pensando />
    ) : (
      <div className="text-iris-acento flex items-center gap-2 py-1">
        <span className="bg-iris-acento size-2 rounded-full" />
        <span className="text-micro text-iris-acento-claro/80 tracking-wide">
          Nira está lendo a pergunta…
        </span>
      </div>
    )

  return (
    <div className="text-body-sm space-y-3 leading-relaxed">
      <Markdown remarkPlugins={[remarkGfm]} components={COMPONENTES}>
        {content}
      </Markdown>
      {streaming ? (
        <span
          aria-hidden="true"
          className="bg-iris-acento ml-1 inline-block h-4 w-1.5 animate-pulse rounded-sm align-middle"
        />
      ) : null}
    </div>
  )
}

const ACAO =
  'text-micro text-iris-texto-3 hover:bg-iris-campo hover:text-iris-texto focus-visible:ring-iris-acento/60 inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1 transition-colors outline-none focus-visible:ring-2 max-sm:min-h-10 max-sm:min-w-10'

/** Uma fala da conversa — a pergunta à direita, a resposta da Nira à esquerda com as ações. */
export function BalaoDeMensagem({
  mensagem,
  onAvaliar,
  onRegenerate,
}: {
  mensagem: ChatMessage
  onAvaliar: (id: string, voto: MessageFeedback) => void
  onRegenerate: (id: string) => void
  onApagar?: (id: string) => void
}) {
  const [copiado, setCopiado] = useState(false)
  const copiar = () => {
    void navigator.clipboard?.writeText(mensagem.content).then(() => {
      setCopiado(true)
      setTimeout(() => setCopiado(false), 1800)
    })
  }

  if (mensagem.role === 'user')
    return (
      <div className="flex flex-col items-end gap-1.5">
        {mensagem.context ? (
          <span className="border-border/80 bg-surface text-micro text-foreground inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 shadow-xs">
            <SparkIcon className="text-primary size-3" />
            Contexto: {mensagem.context.label}
          </span>
        ) : null}
        {mensagem.anexos?.length ? (
          <div className="flex flex-wrap justify-end gap-1.5">
            {mensagem.anexos.map((anexo) => (
              <span
                key={anexo.id}
                className="border-border/80 bg-surface text-micro text-foreground inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 shadow-xs"
              >
                <Paperclip className="text-primary size-3" />
                {anexo.nome}
              </span>
            ))}
          </div>
        ) : null}
        <div className="bg-primary text-primary-foreground text-body-sm max-w-[85%] rounded-xl rounded-tr-sm px-4 py-3 font-medium sm:max-w-[75%]">
          <p className="leading-relaxed whitespace-pre-wrap">{mensagem.content}</p>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-iris-texto-3 px-1 text-[11px]">
            {formatRelativeTime(mensagem.createdAt)}
            {mensagem.pesquisaProfunda ? ' · Pesquisa profunda' : ''}
          </span>
        </div>
      </div>
    )

  const etapas = mensagem.etapas ?? []

  return (
    <div className="flex items-start gap-3">
      <IrisLogo size="md" className="mt-0.5" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-micro text-iris-acento font-semibold tracking-wide">Nira</span>
          <span className="text-iris-texto-3 text-[11px]">
            {formatRelativeTime(mensagem.createdAt)}
          </span>
        </div>

        {mensagem.aviso ? (
          <p
            role="status"
            className="text-micro border-tint-warning/60 bg-tint-warning text-tint-warning-fg flex items-start gap-2 rounded-lg border px-3 py-2"
          >
            <AlertTriangle
              className="text-status-warning mt-0.5 size-3.5 shrink-0"
              aria-hidden="true"
            />
            {mensagem.aviso}
          </p>
        ) : null}

        <div className="border-iris-borda bg-iris-campo/50 space-y-3 rounded-2xl border px-4 py-3.5">
          <ConteudoMensagem
            content={mensagem.content}
            streaming={mensagem.streaming}
            etapas={etapas}
          />
          {mensagem.content && etapas.length > 0 ? (
            <div className="border-iris-borda border-t pt-2.5">
              <EtapasDaResposta etapas={etapas} pensando={false} />
            </div>
          ) : null}
        </div>

        {!mensagem.streaming && mensagem.content ? (
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            <button type="button" onClick={copiar} className={ACAO} aria-label="Copiar resposta">
              {copiado ? (
                <Check className="text-iris-acento size-3.5" />
              ) : (
                <Copy className="size-3.5" />
              )}
              <span>{copiado ? 'Copiado' : 'Copiar'}</span>
            </button>
            <button
              type="button"
              onClick={() => onAvaliar(mensagem.id, 'util')}
              aria-pressed={mensagem.feedback === 'util'}
              aria-label="Marcar como útil"
              className={cn(
                ACAO,
                mensagem.feedback === 'util' && 'bg-iris-acento/20 text-iris-acento',
              )}
            >
              <ThumbsUp className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onAvaliar(mensagem.id, 'inutil')}
              aria-pressed={mensagem.feedback === 'inutil'}
              aria-label="Marcar como pouco útil"
              className={cn(
                ACAO,
                mensagem.feedback === 'inutil' && 'bg-tint-critical text-tint-critical-fg',
              )}
            >
              <ThumbsDown className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onRegenerate(mensagem.id)}
              className={ACAO}
              aria-label="Gerar novamente"
            >
              <RefreshCw className="size-3.5" />
              <span>Regenerar</span>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
