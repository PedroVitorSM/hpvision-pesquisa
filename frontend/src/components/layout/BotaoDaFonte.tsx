import { Anchor } from '@/components/ui/link'
import { ChevronRight, ExternalLink, Info } from 'lucide-react'
import { useState, useRef } from 'react'

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { idNaApiDaFonte, linkDaFonte } from '@/constants/fontesDeDados'
import { useDataSources } from '@/features/data-quality/api'
import { formatDate } from '@/utils/format'
import { cn } from '@/utils/cn'

/**
 * Botão de procedência — `BotaoDaFonte-qvz9O8CM` do gabarito.
 *
 * Duas peças que vivem juntas porque respondem à mesma pergunta em dois
 * momentos: o selo "Fonte" (e o link para fora) responde **de onde veio**, e o
 * ícone de informação ao lado responde **o que essa frase significa**. Uma
 * plataforma que publica número de saúde sem isso obriga quem lê a confiar em
 * cego.
 *
 * O rótulo do ícone não é "saiba mais": é `O que significa a procedência: <fonte>`,
 * dito em voz alta pelo leitor de tela. O texto da fonte é truncado no primeiro
 * ponto ou ponto médio — é ali que a sentença costuma começar a explicação.
 *
 * `onPointerDown` guarda se a dica já estava aberta ANTES do clique, e o
 * `onClick` com atraso decide em cima disso: assim, clicar para fechar não
 * reabre a dica meio segundo depois — o erro clássico de popover.
 */
export function AjudaDaFonte({
  content,
  label,
  className,
  href,
}: {
  content: string
  label: string
  className?: string
  /** Endereço oficial para conferir o número; abre em outra aba, com o ícone de link externo. */
  href?: string | null
}) {
  const [aberto, setAberto] = useState(false)
  const estavaAberto = useRef(false)

  return (
    <Popover
      open={aberto}
      onOpenChange={(valor) => {
        if (!valor) setAberto(false)
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`O que significa ${label}`}
          onPointerDown={() => {
            estavaAberto.current = aberto
          }}
          onClick={() => setTimeout(() => setAberto(!estavaAberto.current), 0)}
          className={cn(
            'text-foreground-muted hover:text-foreground-secondary inline-flex size-4 shrink-0 items-center justify-center rounded-full transition-colors',
            'relative after:absolute after:-inset-3.5 after:content-[""] sm:after:-inset-1',
            className,
          )}
        >
          <Info className="size-3.5" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="end"
        avoidCollisions
        collisionPadding={12}
        className="w-[min(20rem,calc(100vw-1.5rem))] p-0 text-pretty"
      >
        <div className="space-y-1 px-4 pt-4 pb-3">
          <p className="text-micro text-foreground-muted font-semibold tracking-wide uppercase">
            Procedência
          </p>
          <p className="text-small text-foreground-secondary leading-relaxed">{content}</p>
        </div>
        <nav aria-label="Links da fonte" className="border-border flex flex-col border-t p-1.5">
          {href ? (
            <Anchor
              href={href}
              target="_blank"
              rel="noreferrer noopener"
              className="text-foreground hover:bg-surface-alt text-small flex min-h-11 items-center justify-between gap-3 rounded-lg px-2.5 font-medium transition-colors sm:min-h-9"
            >
              Abrir a fonte oficial
              <ExternalLink
                className="text-foreground-muted size-3.5 shrink-0"
                aria-hidden="true"
              />
              <span className="sr-only">(abre em outra aba)</span>
            </Anchor>
          ) : null}
          <Anchor
            href="/dados/fontes#onde-conferir"
            className="text-foreground hover:bg-surface-alt text-small flex min-h-11 items-center justify-between gap-3 rounded-lg px-2.5 font-medium transition-colors sm:min-h-9"
          >
            Onde conferir este número
            <ChevronRight className="text-foreground-muted size-3.5 shrink-0" aria-hidden="true" />
          </Anchor>
        </nav>
      </PopoverContent>
    </Popover>
  )
}

interface BotaoDaFonteProps {
  source: string
  sourceUrl?: string | null
  /** Id em `INDICADORES`: sem link externo, o botão leva à linha dele em Fontes de Dados. */
  indicador?: string
  className?: string
}

/**
 * Assinatura da fonte no rodapé das telas.
 *
 * Quando há URL, é um botão que abre fora; quando não há, é o texto da fonte em
 * traço fino. As duas formas significam a mesma coisa para quem lê — quem veio
 * de onde veio — e por isso dividem este componente em vez de aparecer meio
 * link, meio texto espalhado.
 */
/** Âncora da fonte na página Fontes de Dados: o mesmo nome, sem acento e com hífen. */
export function idDaFonte(nome: string): string {
  return (
    'fonte-' +
    nome
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  )
}

export function BotaoDaFonte({ source, sourceUrl, indicador, className }: BotaoDaFonteProps) {
  const corte = source.search(/[.·]/)
  const nome = (corte > 0 ? source.slice(0, corte) : source).trim()
  /* Com `indicador`, vale o registro (constants/fontesDeDados); sem ele, a base citada no texto.
     O `sourceUrl` da API (opendatasus…/imunizacoes-vacinacao) hoje redireciona para a home do portal. */
  const link = indicador
    ? linkDaFonte(source, indicador)
    : (linkDaFonte(source) ?? sourceUrl ?? null)

  return (
    <AjudaDaFonte
      content={source}
      label={`a procedência: ${nome}`}
      href={link}
      className={className}
    />
  )
}

interface RodapeDaFonteProps {
  source?: string | null
  sourceUrl?: string | null
  period?: string | null
  indicador?: string
  className?: string
}

/**
 * Rodapé de procedência — `RodapeDaFonte-BuZ_y8xZ` do gabarito.
 *
 * Sem `source` não há rodapé: um pé de página dizendo "fonte" sem fonte nenhuma
 * é pior do que nada. O período vai à esquerda e a assinatura à direita — o
 * período é a informação que muda a cada consulta, a assinatura é a que não.
 */
export function RodapeDaFonte({
  source,
  sourceUrl,
  period,
  indicador,
  className,
}: RodapeDaFonteProps) {
  /* Quando a base citada foi atualizada (de /api/dados/fontes, a mesma consulta da tela Fontes). */
  const { data: fontes } = useDataSources()
  const idNaApi = source ? idNaApiDaFonte(source, indicador) : undefined
  const atualizada = fontes?.find((f) => f.id === idNaApi)?.updatedAt
  if (!source) return null

  return (
    <footer
      data-slot="rodape-da-fonte"
      className={cn(
        'border-border flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t pt-3',
        className,
      )}
    >
      {period || atualizada ? (
        <span className="text-micro text-foreground-muted">
          {period}
          {period && atualizada ? ' · ' : ''}
          {atualizada ? `base atualizada em ${formatDate(atualizada)}` : ''}
        </span>
      ) : (
        <span />
      )}
      <BotaoDaFonte source={source} sourceUrl={sourceUrl} indicador={indicador} />
    </footer>
  )
}
