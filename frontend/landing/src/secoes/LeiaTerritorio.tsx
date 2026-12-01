import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'

import { MapaBR, TONS } from '../componentes/MapaBR'
import { Par, Revelar, Rotulo } from '../componentes/Revelar'
import { NOMES_UF, fmt, resumo, ufs } from '../dados'

/*
 * O "transit product" do template: ficha à esquerda (título cheio + contorno,
 * células de especificação, seletor de "tamanho") e visor preso à direita com
 * grade, mira e a linha de chamada até a peça. Aqui a peça é a UF escolhida,
 * e todo número sai do `br-mesh.json`.
 */
export function LeiaTerritorio() {
  const [uf, setUf] = useState<string>(resumo.maior.uf)
  const atual = ufs.find((u) => u.uf === uf) ?? ufs[0]!
  const vsAncora = atual.porMil - resumo.ancora
  const paraEsquerda = atual.cx > 500
  const fim = { x: atual.cx + (paraEsquerda ? -300 : 300), y: Math.max(60, atual.cy - 150) }

  return (
    <section id="territorio" className="grid scroll-mt-[var(--barra)] gap-2 p-2 md:grid-cols-[minmax(0,42%)_minmax(0,1fr)]">
      <div className="painel relative border border-tinta/10 bg-surface px-5 py-12 sm:px-10 md:py-16 dark:border-white/10 dark:bg-noite-2">
        <Revelar>
          <Rotulo>Plataforma 02 / Painel territorial · {resumo.ano}</Rotulo>
          <Par linhas={['Leia o', 'território.']} className="mt-8 text-[clamp(3rem,6.2vw,6.6rem)]" />
          <p className="mt-8 max-w-md leading-relaxed text-tinta/70 dark:text-creme/70">
            O Brasil tem 27 unidades da federação, cada uma com o próprio ritmo. Nenhuma média nacional responde onde a sua equipe deve
            estar na semana que vem. Escolha uma UF no mapa ou na lista.
          </p>
        </Revelar>

        <AnimatePresence mode="wait">
          <motion.div key={atual.uf} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }} aria-live="polite">
            <p className="mono mt-12 text-tinta/55 dark:text-creme/55">
              {atual.posicao}º de 27 · {NOMES_UF[atual.uf] ?? atual.uf}
            </p>
            <p className="mt-2 text-6xl font-semibold leading-none tracking-tight tabular-nums">{fmt(atual.porMil, 1)}</p>
            <p className="mono mt-2 text-tinta/60 dark:text-creme/60">vacinados por mil, de 9 a 14 anos · intensidade do ano</p>
          </motion.div>
        </AnimatePresence>

        <dl className="mt-8 grid max-w-lg grid-cols-3 gap-2">
          {[
            { t: 'Pessoas', v: fmt(atual.pessoas) },
            { t: 'Vs. âncora', v: `${vsAncora >= 0 ? '+' : '−'}${fmt(Math.abs(vsAncora), 1)}` },
            { t: 'Faixa', v: `${atual.faixa + 1} de 5` },
          ].map((c) => (
            <div key={c.t} className="rounded-2xl border border-tinta/15 bg-creme px-3.5 py-3 dark:border-white/15 dark:bg-noite">
              <dt className="mono text-tinta/50 dark:text-creme/50">{c.t}</dt>
              <dd className="mt-1 text-base font-semibold tabular-nums">{c.v}</dd>
            </div>
          ))}
        </dl>

        <p className="mono mt-10 mb-3 text-tinta/55 dark:text-creme/55">Escolher UF</p>
        <div className="grid max-w-lg grid-cols-6 gap-1.5 sm:grid-cols-9" role="group" aria-label="Unidades da federação">
          {ufs.map((u) => (
            <button
              key={u.uf}
              type="button"
              onClick={() => setUf(u.uf)}
              aria-pressed={u.uf === uf}
              title={`${NOMES_UF[u.uf]}: ${fmt(u.porMil, 1)} por mil`}
              className={`flex items-center justify-center gap-1 rounded-md border py-2 text-xs font-medium transition ${
                u.uf === uf
                  ? 'border-tinta bg-tinta text-creme dark:border-creme dark:bg-creme dark:text-tinta'
                  : 'border-tinta/20 hover:border-tinta dark:border-white/20 dark:hover:border-creme'
              }`}
            >
              <span className="size-1.5 rounded-full" style={{ background: TONS[u.faixa] }} aria-hidden />
              {u.uf}
            </button>
          ))}
        </div>

        <p className="mt-10 max-w-md text-xs leading-relaxed text-tinta/55 dark:text-creme/55">
          Âncora de {fmt(resumo.ancora, 1)} por mil = uma coorte inteira por ano. Intensidade do ano,{' '}
          <strong className="text-tinta/80 dark:text-creme/85">não cobertura acumulada</strong>. Fonte: {resumo.fonte}.
        </p>
      </div>

      <div className="painel relative min-h-[70svh] bg-[linear-gradient(160deg,var(--color-marinho),var(--color-solido-2))] text-creme md:sticky md:top-[calc(var(--barra)+0.5rem)] md:h-[calc(100svh-var(--barra)-1rem)]">
        <div
          className="pointer-events-none absolute inset-0 opacity-40 [background-image:linear-gradient(rgba(238,241,245,.08)_1px,transparent_1px),linear-gradient(90deg,rgba(238,241,245,.08)_1px,transparent_1px)] [background-size:10%_10%]"
          aria-hidden
        />
        <span className="pointer-events-none absolute -bottom-[0.1em] -left-[0.05em] text-[28vw] font-semibold tracking-tight text-white/[0.06] md:text-[20vw]" aria-hidden>
          {atual.uf}
        </span>
        <span className="absolute top-4 left-4 rounded-lg bg-creme px-3 py-1.5 text-xs font-medium text-tinta">Mapa · {resumo.ano}</span>
        <span className="absolute top-4 right-4 rounded-lg bg-enfase px-3 py-1.5 text-xs font-medium text-white">UF · {atual.uf}</span>

        <div className="absolute inset-0 flex items-center justify-center p-8 pt-16 sm:p-14">
          <MapaBR destaque={uf} onEscolher={setUf} className="h-full max-h-[560px] w-auto max-w-full">
            <line x1={atual.cx} y1={atual.cy} x2={fim.x} y2={fim.y} stroke="#eef1f5" strokeWidth="2" />
            <circle cx={atual.cx} cy={atual.cy} r="22" fill="none" stroke="#eef1f5" strokeWidth="2" />
            <circle cx={atual.cx} cy={atual.cy} r="9" fill="#2a78d6" />
            <text x={fim.x} y={fim.y - 14} textAnchor={paraEsquerda ? 'end' : 'start'} fill="#eef1f5" fontSize="38" fontWeight="700" fontFamily="Manrope Variable, sans-serif">
              {atual.uf} · {fmt(atual.porMil, 1)}
            </text>
          </MapaBR>
        </div>

        <div className="mono absolute right-4 bottom-4 left-4 flex justify-between text-creme/70">
          <span>Clique numa UF</span>
          <span>Por mil, 9 a 14 anos</span>
        </div>
      </div>
    </section>
  )
}
