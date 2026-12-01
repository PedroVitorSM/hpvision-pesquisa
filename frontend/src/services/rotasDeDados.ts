/**
 * Quais caminhos de `/api` pertencem à API epidemiológica.
 *
 * Esta plataforma fala com DOIS servidores, e a divisão entre eles é por
 * caminho, não por origem:
 *
 *  - `api/` — o snapshot científico (SQLite somente leitura): cobertura,
 *    municípios, mapa, coortes, doses, proveniência. Só lê.
 *  - `backend/` — o Postgres operacional: autenticação, perfil, alertas,
 *    administração, Assistente. Lê e escreve.
 *
 * A lista vive aqui porque três lugares precisam concordar sobre ela e
 * discordar sairia caro: o proxy do Vite (que encaminha em desenvolvimento), o
 * gate do MSW (que decide quais mocks saem do ar) e o Caddy/Express em
 * produção. Duplicá-la seria pedir para um deles ficar para trás — foi assim
 * que os alertas passaram meses mostrando fixture com o Postgres vazio.
 *
 * São PREFIXOS: `/municipios` cobre `/municipios/busca` e `/municipios/3550308`.
 */
export const ROTAS_DE_DADOS: readonly string[] = [
  '/dashboard',
  '/municipios',
  '/mapa',
  '/lacuna',
  '/risco',
  '/cobertura',
  '/coortes',
  '/doses',
  '/doses-por-faixa',
  '/modelos',
  '/predicoes',
  '/dados',
  '/campanhas',
  '/relatorios',
  '/unidades',
  '/cenarios',
  '/anomalias',
  '/entrada-de-fora',
  '/exportacao',
  '/doencas',
  '/estabelecimentos',
  '/metadados',
  '/base-resumo',
]

/** O caminho (já sem o prefixo `/api`) é servido pela API epidemiológica? */
export function ehRotaDeDados(caminho: string): boolean {
  return ROTAS_DE_DADOS.some(
    (rota) => caminho === rota || caminho.startsWith(`${rota}/`) || caminho.startsWith(`${rota}?`),
  )
}
