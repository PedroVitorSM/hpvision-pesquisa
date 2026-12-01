import {
  Children,
  forwardRef,
  isValidElement,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { Link as RouterLink, NavLink as RouterNavLink } from 'react-router'
import type { LinkProps, NavLinkProps } from 'react-router'

/**
 * Sem seta por padrão: uma seta em todo link de texto virava ruído (trilha, abas, listas). `indicator` liga a seta onde ela
 * ajuda a entender que o link leva a outra tela.
 *
 * `Link` do React Router. Sem view transition: o esmaecer de 300ms a cada clique
 * congelava a tela (nada responde ao mouse durante o retrato) e somava com a
 * entrada dos cartões e gráficos, o que se lia como a tela piscando.
 */
function containsText(children: ReactNode): boolean {
  return Children.toArray(children).some((child) => {
    if (typeof child === 'string') return child.trim().length > 0
    if (typeof child === 'number') return true
    if (
      !isValidElement<{ children?: ReactNode; className?: string; 'aria-hidden'?: boolean }>(child)
    )
      return false
    if (child.props['aria-hidden'] || child.props.className?.split(/\s+/).includes('sr-only'))
      return false
    return containsText(child.props.children)
  })
}

function containsArrow(children: ReactNode): boolean {
  return Children.toArray(children).some((child) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return false
    const type = child.type as { displayName?: string }
    return (
      /^(Arrow|Chevron|Move|ExternalLink)/.test(type.displayName ?? '') ||
      containsArrow(child.props.children)
    )
  })
}

function withIndicator(children: ReactNode, enabled?: boolean, external = false) {
  enabled ??= external
  if (!enabled || !containsText(children) || containsArrow(children)) return children
  const Icon = external ? ArrowUpRight : ArrowRight
  return (
    <>
      {children}
      <Icon data-link-arrow="" aria-hidden="true" className="hpv-link-arrow" />
    </>
  )
}

type Indicator = { indicator?: boolean }

export const Link = forwardRef<HTMLAnchorElement, LinkProps & Indicator>(function Link(
  { children, indicator, ...props },
  ref,
) {
  return (
    <RouterLink {...props} ref={ref}>
      {withIndicator(children, indicator)}
    </RouterLink>
  )
})

/** O mesmo, para navegação com estado ativo. */
export const NavLink = forwardRef<HTMLAnchorElement, NavLinkProps & Indicator>(function NavLink(
  { children, indicator, ...props },
  ref,
) {
  return (
    <RouterNavLink {...props} ref={ref}>
      {typeof children === 'function'
        ? (state) => withIndicator(children(state), indicator)
        : withIndicator(children, indicator)}
    </RouterNavLink>
  )
})

/** Links externos e âncoras usam o mesmo indicador dos links internos. */
export const Anchor = forwardRef<
  HTMLAnchorElement,
  AnchorHTMLAttributes<HTMLAnchorElement> & Indicator
>(function Anchor({ children, indicator, ...props }, ref) {
  return (
    <a {...props} ref={ref}>
      {withIndicator(
        children,
        indicator,
        props.target === '_blank' || /^https?:/.test(props.href ?? ''),
      )}
    </a>
  )
})

/** Ações apresentadas como link mantêm a semântica de botão e o mesmo indicador. */
export const ActionLink = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & Indicator
>(function ActionLink({ children, indicator, type = 'button', ...props }, ref) {
  return (
    <button type={type} {...props} ref={ref}>
      {withIndicator(children, indicator)}
    </button>
  )
})
