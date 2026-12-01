import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'

const QUADROS = [
  {
    foto: '/fotos/galeria-03.jpg',
    alt: 'Estudantes em fila numa sala de aula transformada em posto de vacinação',
    cheio: 'Escola',
    eco: '9—14',
    legenda: 'Vacinação na escola',
    nota: 'A faixa-alvo é de 9 a 14 anos. Ela está na sala de aula.',
    campo: 'bg-surface text-tinta',
    faixa: 'bg-surface-alt text-tinta',
  },
  {
    foto: '/fotos/galeria-02.jpg',
    alt: 'Agente comunitária de saúde de colete azul caminhando por rua de bairro',
    cheio: 'Busca',
    eco: 'Ativa',
    legenda: 'Agente comunitária',
    nota: 'Quem falta vacinar tem endereço: o município. A lacuna é contada nele.',
    campo: 'bg-surface text-tinta dark:bg-noite-2 dark:text-creme',
    faixa: 'bg-surface-alt text-tinta',
  },
  {
    foto: '/fotos/galeria-01.jpg',
    alt: 'Geladeira de vacinas com caixas organizadas e caixa térmica azul numa sala de vacina',
    cheio: 'Rede',
    eco: 'de frio',
    legenda: 'Sala de vacina',
    nota: 'A dose só entra na leitura depois de registrada.',
    campo: 'bg-surface text-tinta dark:bg-noite-2 dark:text-creme',
    faixa: 'bg-surface-alt text-tinta',
  },
  {
    foto: '/fotos/galeria-06.jpg',
    alt: 'Caderneta de vacinação aberta sobre a mesa com caneta e curativo',
    cheio: 'Registro',
    eco: 'RNDS',
    legenda: 'Caderneta, na ponta',
    nota: 'De 2023 em diante, cada dose do microdado RNDS compõe o ano.',
    campo: 'bg-surface text-tinta dark:bg-noite-2 dark:text-creme',
    faixa: 'bg-surface-alt text-tinta',
  },
]

function Quadro({ q, i }: { q: (typeof QUADROS)[number]; i: number }) {
  return (
    <article className={`painel grid h-full w-full overflow-hidden md:grid-cols-2 ${q.campo}`} aria-label={`Quadro ${i + 1}: ${q.legenda}`}>
      <div className="relative min-h-64 overflow-hidden md:min-h-0">
        <img src={q.foto} alt={q.alt} loading="lazy" className="absolute inset-0 size-full object-cover" />
      </div>
      <div className="flex flex-col justify-between gap-8 p-6 sm:p-9 md:p-12">
        <div className="flex items-center justify-between gap-4 border-b border-tinta/10 pb-4 dark:border-white/10">
          <span className="text-sm font-medium text-tinta/55 dark:text-creme/55">Campo · 0{i + 1}</span>
          <span className="text-sm font-medium text-tinta/55 dark:text-creme/55">{q.eco}</span>
        </div>
        <div>
          <p className="text-sm font-medium text-enfase">Vacinação HPV · {q.cheio}</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{q.legenda}</h2>
          <p className="mt-4 max-w-md text-base leading-relaxed text-tinta/70 dark:text-creme/70">{q.nota}</p>
        </div>
        <p className="text-sm text-tinta/50 dark:text-creme/50">{String(i + 1).padStart(2, '0')} / {String(QUADROS.length).padStart(2, '0')}</p>
      </div>
    </article>
  )
}

export function Galeria() {
  const ref = useRef<HTMLElement>(null)
  const reduzir = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const x = useTransform(scrollYProgress, [0, 1], ['0%', `-${((QUADROS.length - 1) / QUADROS.length) * 100}%`])

  const nativa = (
    <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto px-2 pb-2 [scrollbar-width:none]">
      {QUADROS.map((q, i) => (
        <div key={q.foto} className="h-[78svh] w-[88vw] shrink-0 snap-center md:w-[70vw]">
          <Quadro q={q} i={i} />
        </div>
      ))}
    </div>
  )

  if (reduzir) {
    return (
      <section id="leituras-de-campo" className="scroll-mt-[var(--barra)] py-2" aria-label="No território, não na teoria">
        {nativa}
      </section>
    )
  }

  return (
    <section ref={ref} id="leituras-de-campo" className="relative scroll-mt-[var(--barra)] md:h-[420vh]" aria-label="No território, não na teoria">
      <div className="md:hidden">{nativa}</div>
      <div className="sticky top-0 hidden h-screen flex-col overflow-hidden pt-[calc(var(--barra)+0.5rem)] pb-2 md:flex">
        <div className="relative flex-1 overflow-hidden px-2">
          <motion.div style={{ x }} className="flex h-full w-[400%]">
            {QUADROS.map((q, i) => (
              <div key={q.foto} className="h-full w-1/4 shrink-0 pr-2 last:pr-0">
                <Quadro q={q} i={i} />
              </div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  )
}
