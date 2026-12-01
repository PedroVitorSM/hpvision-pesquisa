import { Par, Revelar, Rotulo } from '../componentes/Revelar'

/* As cinco regras do PRODUCT.md, nas cinco colunas do "system lab" do template. */
const REGRAS = [
  { rotulo: ['Ausência de dado', 'nunca vira zero'], texto: 'Quando a medida não existe, a tela diz "dados insuficientes". Zero só aparece quando zero é o dado.' },
  { rotulo: ['Previsão nunca', 'se disfarça'], texto: 'A fronteira entre o medido e o estimado é estrutural, e quem lê o gráfico não consegue desligá-la.' },
  { rotulo: ['A origem de cada', 'número se declara'], texto: 'Fonte, período e unidade ficam no pé do próprio gráfico, não numa página que ninguém abre.' },
  { rotulo: ['Cada tela sustenta', 'uma decisão'], texto: 'Toda superfície deixa quem decide mais perto de responder "onde atuar".' },
  { rotulo: ['Permissão é', 'derivada do papel'], texto: 'O que a pessoa não pode ver não é desenhado, nem abre digitando a rota direto.' },
]

export function Compromissos() {
  return (
    <section id="compromissos" className="scroll-mt-[var(--barra)] p-2">
      <div className="painel flex flex-col justify-between border border-tinta/10 bg-surface px-5 py-12 text-tinta sm:px-10 md:py-16 dark:border-white/10 dark:bg-noite-2 dark:text-creme">
        <Revelar className="max-w-3xl">
          <Rotulo className="text-tinta/55 dark:text-creme/55">Compromissos · Cinco regras em código</Rotulo>
          <Par linhas={['Feito para', 'decidir.']} className="mt-6 text-[clamp(2.75rem,6vw,5rem)]" />
          <p className="mt-6 max-w-md leading-relaxed text-tinta/70 dark:text-creme/70">
            Nem todo número é um dado confiável. Cinco regras que o produto cumpre em código — e que custam mostrar menos do que ele
            poderia mostrar.
          </p>
        </Revelar>

        <ol className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {REGRAS.map((r, i) => (
            <li key={r.texto}>
              <Revelar atraso={i * 0.06} className="flex h-full flex-col rounded-xl border border-tinta/10 bg-creme p-5 transition-colors hover:border-acento/60 dark:border-white/10 dark:bg-noite">
                <span className="text-sm font-semibold text-enfase">0{i + 1}</span>
                <h3 className="mt-5 text-sm font-semibold text-tinta dark:text-creme">
                  {r.rotulo[0]}
                  <br />
                  {r.rotulo[1]}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-tinta/65 dark:text-creme/65">{r.texto}</p>
              </Revelar>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
