import marcaEscuro from '../assets/marca-escuro.svg'
import { Revelar, Rotulo } from '../componentes/Revelar'
import { diferencaPct, fmt, resumo } from '../dados'

const PERFIS = ['Visualizador', 'Analista', 'Pesquisador', 'Administrador']

const COLUNAS = [
  { titulo: 'Plataforma', links: [['Campo', '/#leituras-de-campo'], ['Território', '/#territorio'], ['Índice', '/#indice'], ['Procedência', '/#procedencia']] },
  { titulo: 'Acesso', links: [['Entrar', '/login'], ['Solicitar acesso', '/criar-conta'], ['Esqueci a senha', '/esqueci-a-senha'], ['Excluir conta', '/excluir-conta']] },
  { titulo: 'Documentos', links: [['Termos de uso', '/termos'], ['Privacidade', '/privacidade']] },
]

/** `compacto`: só links e créditos, sem o bloco de chamada (páginas de documento). */
export function Rodape({ compacto = false }: { compacto?: boolean }) {
  const dif = diferencaPct(resumo.menor.porMil, resumo.maior.porMil)
  return (
    <footer className="p-2">
      <div className="painel border border-white/10 bg-noite text-creme">
        {!compacto && (
        <section className="grid gap-8 border-b border-white/10 px-5 py-12 sm:px-10 md:grid-cols-[1.5fr_1fr] md:items-end md:py-16" aria-label="Entrar na plataforma">
          <Revelar className="max-w-2xl">
            <Rotulo className="text-creme/60">A distância entre as pontas · {resumo.ano}</Rotulo>
            <h2 className="mt-5 text-[clamp(2.5rem,5.5vw,5rem)] font-semibold leading-[1.02] tracking-[-0.055em]">Onde atuar primeiro.</h2>
            <div className="mt-6 space-y-3">
              <p className="text-sm font-medium leading-relaxed text-creme/80">
                {resumo.menor.uf} vacina {dif}% menos que {resumo.maior.uf} / {fmt(resumo.menor.porMil, 1)} contra {fmt(resumo.maior.porMil, 1)} por mil, 9 a 14 anos · intensidade do ano, não cobertura acumulada
              </p>
              <p className="max-w-md leading-relaxed text-creme/65">
                Explore os indicadores por município e consulte as fontes e os limites de cada leitura.
              </p>
              <p className="mono text-creme/50">Acesso por papel / {PERFIS.join(' · ')}</p>
            </div>
          </Revelar>
          <div className="flex flex-col items-start gap-3 md:items-end">
            <a href="/login" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-creme px-5 py-3 text-sm font-semibold text-tinta transition hover:bg-creme-2">
              Entrar na plataforma <span aria-hidden>→</span>
            </a>
            <a href="/criar-conta" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/20 px-5 py-3 text-sm font-medium transition hover:bg-white/5">
              Solicitar acesso
            </a>
          </div>
        </section>
        )}

        <div className="grid gap-10 border-t border-white/10 px-5 py-12 sm:px-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <p className="flex items-center gap-3 text-lg font-semibold tracking-tight">
              <img src={marcaEscuro} alt="" className="size-10" />
              HPVISION
            </p>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-creme/55">
              Dados e ferramentas para acompanhar a vacinação contra o HPV.
            </p>
          </div>
          {COLUNAS.map((c) => (
            <nav key={c.titulo} aria-label={c.titulo}>
              <p className="mono text-creme/45">{c.titulo}</p>
              <ul className="mt-4 space-y-2 text-sm">
                {c.links.map(([r, h]) => (
                  <li key={h}>
                    <a href={h} className="text-creme/75 transition hover:text-white">{r}</a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mono flex flex-col gap-2 border-t border-white/10 px-5 py-5 text-creme/45 sm:flex-row sm:justify-between sm:px-10">
          <p>© 2026 HPVISION</p>
          <p>Malha e códigos de município: IBGE · fontes e períodos são apresentados junto aos indicadores</p>
        </div>
      </div>
    </footer>
  )
}
