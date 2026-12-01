import { Fragment } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ArrowLeft, ChevronRight } from 'lucide-react'

import { useRouteMeta } from '@/app/routeMeta'
import { Button } from '@/components/ui/button'
import { Link } from '@/components/ui/link'
import { secaoDaRota } from '@/constants/navigation'
import { cn } from '@/utils/cn'

/**
 * Cabeçalho de toda tela autenticada — `w` do gabarito.
 *
 * Faz três coisas que se recusam a ficar em lugares separados: o botão de
 * voltar, o breadcrumb e o par título/descrição. Estar juntos é o que faz o
 * voltar sumir sozinho na Dashboard (`/dashboard` não tem para onde voltar,
 * a não ser que o breadcrumb tenha mais de um nível) — regra que num componente
 * isolado seria sempre reimplementada errado.
 *
 * O `backTo` é só um piso: o caminho de trás do histórico tem prioridade, porque
 * quem chegou por um filtro não quer perder a seleção ao voltar. Sem histórico
 * (`idx === 0`, abriu em aba nova) cai no penúltimo crumb, e no último recurso
 * na Dashboard.
 */
interface PageHeaderProps {
  title: string
  description?: string
  /** Botões à direita — marcados `data-print-hidden`, como o resto do chrome. */
  actions?: React.ReactNode
  /** Bloco entre a descrição e o conteúdo: selos, contagens, avisos. */
  meta?: React.ReactNode
  backTo?: string
  className?: string
}

function BreadcrumbSeparator() {
  return (
    <li
      data-slot="breadcrumb-separator"
      role="presentation"
      aria-hidden="true"
      className="[&>svg]:size-3.5"
    >
      <ChevronRight />
    </li>
  )
}

export function PageHeader({
  title,
  description,
  actions,
  meta,
  backTo,
  className,
}: PageHeaderProps) {
  const { crumbs } = useRouteMeta()
  const navigate = useNavigate()
  const location = useLocation()

  /*
   * Na tela de entrada de uma seção não há voltar: as abas já levam de volta.
   * Num detalhe dentro dela (ficha do município, lista de quem chamar), há: sem
   * ele a ficha parecia uma tela nova, sem saída além da trilha miúda.
   */
  const dentroDeSecao = secaoDaRota(location.pathname) !== undefined
  const ultimoRecurso = backTo ?? crumbs.at(-2)?.to ?? '/dashboard'
  const temNiveis = crumbs.length > 1
  const mostraBarra = !dentroDeSecao || temNiveis

  const voltar = () => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1)
    else navigate(ultimoRecurso)
  }

  return (
    <div className={cn('space-y-2 pb-0 sm:space-y-4 sm:pb-1', className)}>
      {mostraBarra ? (
        <div className="flex min-h-8 flex-wrap items-center gap-2">
          {dentroDeSecao && !temNiveis ? null : (
            <Button
              variant="outline"
              size="toque"
              onClick={voltar}
              className="border-border bg-surface text-foreground-secondary hover:text-foreground rounded-lg"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span className="max-sm:sr-only">Voltar</span>
            </Button>
          )}

          {temNiveis ? (
            <nav aria-label="breadcrumb" data-slot="breadcrumb" className="min-w-0 flex-1">
              <ol
                data-slot="breadcrumb-list"
                className="text-micro flex items-center gap-1.5 overflow-hidden text-sm whitespace-nowrap sm:flex-wrap sm:gap-2.5 sm:break-words sm:whitespace-normal"
              >
                {crumbs.map((crumb, i) => {
                  const ultimo = i === crumbs.length - 1
                  const ehAtual = crumb.to === location.pathname
                  return (
                    <Fragment key={`${crumb.to}-${crumb.label}`}>
                      {i > 0 ? <BreadcrumbSeparator /> : null}
                      <li data-slot="breadcrumb-item" className="inline-flex items-center gap-1.5">
                        {ultimo || ehAtual ? (
                          <span
                            data-slot="breadcrumb-page"
                            role="link"
                            aria-disabled="true"
                            aria-current="page"
                            className={cn('text-foreground font-normal', ultimo && 'font-medium')}
                          >
                            {crumb.label}
                          </span>
                        ) : (
                          <Link
                            data-slot="breadcrumb-link"
                            className="hover:text-foreground relative transition-colors after:absolute after:inset-x-0 after:-inset-y-3 after:content-[''] sm:after:-inset-y-1"
                            to={crumb.to}
                          >
                            {crumb.label}
                          </Link>
                        )}
                      </li>
                    </Fragment>
                  )
                })}
              </ol>
            </nav>
          ) : null}
        </div>
      ) : null}

      <div className="hpv-page-heading">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-foreground text-[1.375rem] leading-tight font-bold tracking-[-0.03em] text-balance sm:text-[1.875rem] lg:sr-only">
            {title}
          </h1>
          {description ? (
            <p className="text-foreground-secondary sm:text-body-sm mt-1.5 line-clamp-2 max-w-2xl text-sm leading-snug text-pretty sm:mt-2 sm:line-clamp-none sm:leading-relaxed">
              {description}
            </p>
          ) : null}
          {meta ? <div className="mt-3">{meta}</div> : null}
        </div>

        {actions ? (
          <div
            className="hpv-page-actions flex min-w-0 flex-wrap items-center gap-2"
            data-print-hidden="true"
          >
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  )
}
