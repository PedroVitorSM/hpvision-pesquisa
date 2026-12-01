import { Par, Revelar, Rotulo } from '../componentes/Revelar'
import { NUMEROS, fmt } from '../dados'

const LEITURAS = [
  { nome: 'Cobertura', spec: 'Município · período · faixa · sexo · dose', valor: NUMEROS.serie },
  { nome: 'Território', spec: 'Cinco faixas + “sem dados” com hachura', valor: `${NUMEROS.ufs} UFs` },
  { nome: 'Lacuna', spec: 'Quantas pessoas faltam e em que ritmo', valor: `${fmt(NUMEROS.municipios)} mun.` },
  { nome: 'Risco', spec: 'Escala com ícone e rótulo, além da cor', valor: 'Em definição' },
  { nome: 'Predição', spec: 'Tracejado e selo próprio, nunca contínua', valor: 'Até 2022' },
  { nome: 'Relatórios', spec: 'Fonte, período e unidade junto do número', valor: 'Para reunião' },
]

const FONTES = [
  { nome: 'IBGE', detalhe: 'Malha dos 5.570 municípios e 27 UFs; Censo 2022 como denominador.' },
  { nome: 'SI-PNI · TabNet', detalhe: 'Doses aplicadas por município de 2014 a 2022, a série histórica.' },
  { nome: 'RNDS · microdado PNI', detalhe: 'Registro nacional a partir de 2023: doses por idade, sexo, estratégia e unidade.' },
  { nome: 'Metodologia aberta', detalhe: 'Critérios de faixa, meta e classificação publicados dentro da plataforma.' },
]

export function Leituras() {
  return (
    <section id="indice" className="scroll-mt-[var(--barra)] p-2">
      <div className="painel border border-tinta/10 bg-surface px-5 py-12 text-tinta sm:px-10 md:py-16 dark:border-white/10 dark:bg-noite-2 dark:text-creme">
        <Revelar className="mb-10 grid items-end gap-6 md:grid-cols-2">
          <div>
            <Rotulo className="text-tinta/55 dark:text-creme/55">A plataforma por dentro</Rotulo>
            <Par linhas={['Seis leituras.']} className="mt-5 text-[clamp(2.75rem,6vw,5rem)]" />
          </div>
          <p className="max-w-sm text-base leading-relaxed text-tinta/70 dark:text-creme/70">
            Cada leitura responde a uma pergunta diferente sobre o mesmo recorte. Os filtros globais mantêm o período consistente entre as páginas.
          </p>
        </Revelar>

        <ul className="divide-y divide-tinta/10 border-y border-tinta/10 dark:divide-white/10 dark:border-white/10">
          {LEITURAS.map((leitura, i) => (
            <li key={leitura.nome}>
              <a
                href="/login"
                className="group grid grid-cols-[2rem_1fr_auto] items-center gap-x-4 gap-y-1 rounded-lg px-3 py-4 transition-colors hover:bg-tinta/[0.035] sm:grid-cols-[3rem_1.2fr_1fr_auto] md:py-5 dark:hover:bg-white/[0.04]"
              >
                <span className="text-xs font-medium text-tinta/45 dark:text-creme/45">0{i + 1}</span>
                <span className="text-lg font-semibold tracking-tight sm:text-xl">{leitura.nome}</span>
                <span className="col-start-2 text-sm text-tinta/55 sm:col-start-3 dark:text-creme/55">{leitura.spec}</span>
                <span className="col-start-3 row-span-2 row-start-1 flex items-center gap-2 whitespace-nowrap text-sm font-medium sm:col-start-4 sm:row-span-1">
                  {leitura.valor}
                  <span className="text-enfase transition group-hover:translate-x-0.5" aria-hidden>→</span>
                </span>
              </a>
            </li>
          ))}
        </ul>

        <div id="procedencia" className="mt-16 scroll-mt-[var(--barra)]">
          <Rotulo className="text-tinta/55 dark:text-creme/55">Procedência · De onde vêm os dados</Rotulo>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FONTES.map((fonte, i) => (
              <li key={fonte.nome} className="rounded-xl border border-tinta/10 bg-creme p-5 dark:border-white/10 dark:bg-noite">
                <span className="text-xs font-medium text-tinta/45 dark:text-creme/45">0{i + 1}</span>
                <h3 className="mt-3 text-lg font-semibold tracking-tight">{fonte.nome}</h3>
                <p className="mt-2 text-sm leading-relaxed text-tinta/65 dark:text-creme/65">{fonte.detalhe}</p>
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-2xl text-sm leading-relaxed text-tinta/55 dark:text-creme/55">
            As métricas de desempenho do modelo preditivo ficam deliberadamente vazias até a equipe científica defini-las — preenchê-las seria inventar desempenho.
          </p>
        </div>
      </div>
    </section>
  )
}
