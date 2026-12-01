import { IrisMark } from '@/components/ai/IrisMark'
import { cn } from '@/utils/cn'

/**
 * A Nira no passeio. ÚNICO lugar que desenha o corpo dela (decisão 021): hoje a marca de anéis;
 * depois, o personagem em canvas 2D. Quem chama só diz para que lado ela se inclina.
 */
export function AvatarDaNira({
  apontandoPara,
  className,
}: {
  apontandoPara: 'esquerda' | 'direita' | 'centro'
  className?: string
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'bg-surface shadow-raised border-border grid size-14 place-items-center rounded-full border p-1.5',
        'transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none',
        apontandoPara === 'esquerda' && '-rotate-12',
        apontandoPara === 'direita' && 'rotate-12',
        className,
      )}
    >
      <IrisMark className="size-full" />
    </div>
  )
}
