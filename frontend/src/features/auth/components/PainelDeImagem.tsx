import { cn } from '@/utils/cn'

interface PainelDeImagemProps {
  /** Todas as fotos da tela: carregam juntas, para a troca não piscar. */
  imagens: readonly string[]
  atual: string
  frase: string
}

/**
 * A metade da foto (só no computador). Uma foto por etapa do acesso, trocada
 * com um esmaecer; a frase fica embaixo, sobre uma faixa escura que garante a
 * leitura em qualquer foto e em qualquer tema.
 */
export function PainelDeImagem({ imagens, atual, frase }: PainelDeImagemProps) {
  return (
    <aside className="bg-surface-sunken relative hidden overflow-hidden rounded-2xl lg:block">
      {imagens.map((src) => (
        <img
          key={src}
          src={src}
          alt=""
          aria-hidden="true"
          className={cn(
            'absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ease-out',
            src === atual ? 'opacity-100' : 'opacity-0',
          )}
        />
      ))}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-2/5"
        style={{
          background:
            'linear-gradient(to top, color-mix(in srgb, var(--hpv-scrim) 78%, transparent), transparent)',
        }}
      />
      <figure className="absolute inset-x-0 bottom-0 p-10">
        <blockquote className="font-display text-accent-solid-fg max-w-md text-[1.75rem] leading-tight font-bold">
          {frase}
        </blockquote>
        <figcaption className="text-accent-solid-fg/75 mt-3 text-sm">
          HPVISION · vigilância da vacinação contra o HPV
        </figcaption>
      </figure>
    </aside>
  )
}
