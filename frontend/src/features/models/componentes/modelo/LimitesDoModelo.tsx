import { BookOpen, LineChart, TriangleAlert } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { Link } from '@/components/ui/link'

const PONTOS: { Icone: LucideIcon; titulo: string; texto: string }[] = [
  {
    Icone: LineChart,
    titulo: 'O que estima',
    texto:
      'A cobertura vacinal futura de cada território, a partir da série histórica observada de aplicação de doses e da população-alvo estimada para o período.',
  },
  {
    Icone: TriangleAlert,
    titulo: 'Como aparece',
    texto:
      'Todo valor produzido aqui é estimativa: na interface ele vem sempre com o selo PREVISÃO e em traço tracejado, nunca misturado ao dado observado.',
  },
  {
    Icone: BookOpen,
    titulo: 'O que ainda falta',
    texto:
      'A especificação estatística — família do modelo, covariáveis, tratamento do período 2020–2021 e critérios de validação — é definida pela equipe científica e será documentada quando fechada.',
  },
]

/** A metodologia do modelo em três pontos, com o caminho para o texto completo. */
export function LimitesDoModelo() {
  return (
    <section
      aria-labelledby="metodologia-titulo"
      className="border-border/70 bg-surface shadow-card rounded-2xl border p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="metodologia-titulo" className="text-foreground text-h3 font-semibold">
          Metodologia
        </h2>
        <Link
          to="/metodologia"
          className="text-small text-foreground font-semibold underline-offset-4 hover:underline"
        >
          Ler o documento completo
        </Link>
      </div>
      <ul className="mt-4 grid gap-4 md:grid-cols-3">
        {PONTOS.map(({ Icone, titulo, texto }) => (
          <li key={titulo} className="bg-surface-alt rounded-lg p-4">
            <Icone className="text-foreground-secondary size-4" aria-hidden="true" />
            <p className="text-foreground mt-2 font-semibold">{titulo}</p>
            <p className="text-small text-foreground-secondary mt-1 leading-relaxed">{texto}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
