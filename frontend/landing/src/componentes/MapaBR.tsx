import type { ReactNode } from 'react'

import { ufs, viewBox } from '../dados'

/* Cinco tons de azul por faixa do mesh (0 = menos vacinação). */
const TONS = ['#1e3352', '#2c4a75', '#3d6699', '#5b86bd', '#8fb3dd'] as const

/**
 * Brasil por UF, desenhado das próprias geometrias do `br-mesh.json`.
 * Com `onEscolher`, cada UF vira botão (teclado incluso). `children` desenha
 * por cima, no mesmo sistema de coordenadas (a linha de chamada do painel).
 */
export function MapaBR({ destaque, onEscolher, className = '', children }: { destaque?: string; onEscolher?: (uf: string) => void; className?: string; children?: ReactNode }) {
  return (
    <svg viewBox={viewBox} className={className} role="img" aria-label="Mapa do Brasil por unidade da federação, colorido pela vacinação contra o HPV em 2025">
      {ufs.map((u) => {
        const ativo = u.uf === destaque
        return (
          <path
            key={u.uf}
            d={u.d}
            fill={ativo ? '#eef1f5' : TONS[u.faixa]}
            stroke="#0b1220"
            strokeWidth={ativo ? 3 : 1.2}
            // Sem o retângulo de foco do navegador (o quadrado em volta da UF); no teclado o foco vira traço azul na própria UF.
            className={onEscolher ? 'cursor-pointer outline-none transition-[fill] duration-300 hover:brightness-125 focus-visible:stroke-enfase focus-visible:[stroke-width:5px]' : undefined}
            tabIndex={onEscolher ? 0 : undefined}
            role={onEscolher ? 'button' : undefined}
            aria-label={onEscolher ? `${u.uf}: ${u.porMil.toLocaleString('pt-BR')} por mil` : undefined}
            aria-pressed={onEscolher ? ativo : undefined}
            onClick={onEscolher ? () => onEscolher(u.uf) : undefined}
            onKeyDown={
              onEscolher ?
                (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onEscolher(u.uf)
                  }
                }
              : undefined
            }
          />
        )
      })}
      {children}
    </svg>
  )
}

export { TONS }
