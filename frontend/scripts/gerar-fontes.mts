import { writeFileSync } from 'node:fs'
const raiz = process.argv[2]
const { BASES, INDICADORES } = await import(`file:///${raiz}/frontend/src/constants/fontesDeDados.ts`)
const cel = (s: string) => s.replace(/\|/g, '\|')
const linhas = [
  '# Fontes de dados de cada tela',
  '',
  'Gerado de `frontend/src/constants/fontesDeDados.ts` (a mesma lista que a página Fontes de Dados mostra em "Onde conferir cada número" e que o botão "Fonte" usa). Links abertos e conferidos em 2026-10-29. Não altere este arquivo à mão: altere o `.ts` e gere de novo com `node frontend/scripts/gerar-fontes.mts <raiz do projeto>` (Node 22.18+ ou 23.6+, que removem tipos sem flag).',
  '',
  '## Bases',
  '',
  '| Base | Link exato | Conferência |',
  '|---|---|---|',
  ...Object.values(BASES).map((b: any) => `| ${cel(b.nome)} | ${b.link ?? 'não localizado'} | ${cel(b.conferido)} |`),
  '',
  '## Indicadores por tela',
  '',
  '| Tela | Componente / indicador | Fonte | Link exato | O que procurar para reproduzir |',
  '|---|---|---|---|---|',
  ...INDICADORES.map((i: any) => {
    const bases = i.bases.map((id: string) => BASES[id])
    return `| ${cel(i.tela)} | ${cel(i.componente)} | ${bases.map((b: any) => cel(b.nome)).join('<br>')} | ${bases.map((b: any) => b.link ?? 'não localizado (ver Conferência)').join('<br>')} | ${cel(i.reproduzir)} |`
  }),
  '',
  'Telas sem dado epidemiológico (Íris, Usuários, Auditoria, Sistema, Configurações, Perfil) mostram dados da própria plataforma e não têm fonte externa.',
  '',
]
writeFileSync(`${raiz}/docs/FONTES-DE-DADOS.md`, linhas.join('\n'))
console.log('ok', INDICADORES.length)
