import { Cpu } from 'lucide-react'

import { Link } from '@/components/ui/link'
import { formatDate } from '@/utils/format'

import type { ModelInfo } from '@/types/domain'

/** A ficha técnica do modelo em uso: o que ele é, qual versão, quando e com que período treinou. */
export function FichaDoModelo({ modelo }: { modelo: ModelInfo }) {
  const linhas = [
    ['Versão', modelo.version],
    ['Último treinamento', modelo.updatedAt ? formatDate(modelo.updatedAt) : 'Não registrado'],
    ['Período utilizado', modelo.trainingPeriod ?? 'Não registrado'],
  ]
  return (
    <section
      aria-labelledby="ficha-titulo"
      className="bg-primary text-primary-foreground flex flex-col rounded-xl p-6"
    >
      <div className="flex items-center gap-2">
        <Cpu className="size-4 opacity-70" aria-hidden="true" />
        <p className="text-micro font-semibold tracking-[0.14em] uppercase opacity-70">
          Modelo ativo
        </p>
      </div>
      <h2 id="ficha-titulo" className="font-display mt-3 text-3xl leading-tight font-bold">
        {modelo.name}
      </h2>
      <dl className="border-primary-foreground/20 divide-primary-foreground/15 mt-6 divide-y border-t">
        {linhas.map(([rotulo, valor]) => (
          <div key={rotulo} className="flex items-baseline justify-between gap-4 py-3">
            <dt className="text-small opacity-70">{rotulo}</dt>
            <dd className="font-mono text-base font-semibold">{valor}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-auto pt-6">
        <p className="text-micro font-semibold tracking-[0.14em] uppercase opacity-70">
          Onde ele aparece
        </p>
        <ul className="mt-2 flex flex-wrap gap-2 text-sm font-semibold">
          {[
            ['Predições', '/predicoes'],
            ['Cenários', '/cenarios'],
            ['Experimentos', '/modelos/experimentos'],
          ].map(([rotulo, para]) => (
            <li key={para}>
              <Link
                to={para!}
                className="bg-primary-foreground/15 hover:bg-primary-foreground/25 inline-flex min-h-9 items-center rounded-full px-3 transition-colors"
              >
                {rotulo}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
