import { IrisMark } from '@/components/ai/IrisMark'
import { cn } from '@/utils/cn'

/** Ícone da Nira: a marca do HPVISION em uma escala compacta. */
export function SparkIcon({
  className,
  animated = false,
}: {
  className?: string
  animated?: boolean
}) {
  return <IrisMark className={cn('size-4', className)} animated={animated} />
}

/**
 * Logo da Nira: a mesma marca circular do item "Nira" do menu principal, sem caixa
 * ao redor. Assim o menu, as mensagens e o cabeçalho usam a mesma figura.
 */
export function IrisLogo({
  className,
  size = 'md',
  animated,
}: {
  className?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  animated?: boolean
}) {
  const dimensoes = {
    sm: 'size-6',
    md: 'size-8',
    lg: 'size-11',
    xl: 'size-14',
  }[size]

  /* Só as marcas grandes animam por padrão: as pequenas aparecem às dezenas (cartões, linhas, botões). */
  return (
    <IrisMark
      className={cn(dimensoes, 'text-foreground', className)}
      animated={animated ?? (size === 'lg' || size === 'xl')}
    />
  )
}
