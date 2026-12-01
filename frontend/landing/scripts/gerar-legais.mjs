/*
 * Gera as páginas estáticas Política de privacidade, Termos de uso e Excluir conta a partir de `src/legal/*.json`
 * e de `src/legal/dados-do-controlador.json` (quem opera o serviço). Sem JS: a CSP do servidor só aceita script de arquivo.
 * Uso (na pasta frontend/): node landing/scripts/gerar-legais.mjs [pasta-de-saida]
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'

const args = process.argv.slice(2)
const publicar = args.includes('--publicar')
const saida = resolve(args.find((a) => !a.startsWith('--')) ?? 'landing/dist-base-2026-10-26')
const ler = (f) => JSON.parse(readFileSync(new URL(`../src/legal/${f}`, import.meta.url)))
const dados = ler('dados-do-controlador.json')
const assets = readdirSync(join(saida, 'landing-assets'))
const marca = (t) => '/landing-assets/' + assets.find((a) => a.startsWith(`marca-${t}-`) && a.endsWith('.svg'))
const manrope = '/landing-assets/' + assets.find((a) => a.startsWith('manrope-latin-wght-normal'))
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const CHAVES = { 'razão social, CNPJ e endereço': 'controlador', 'nome e e-mail do encarregado': 'dpo', 'e-mail do encarregado': 'dpoEmail', 'e-mail de contato': 'contato', comarca: 'comarca' }
const preencher = (html) => html.replace(/<mark class="preencher">\[a preencher: ([^\]]+)\]<\/mark>/g, (m, rot) => (dados[CHAVES[rot]] ? esc(dados[CHAVES[rot]]) : m))

const css = `@font-face { font-family:'Manrope'; font-weight:200 800; font-display:swap; src:url(${manrope}) format('woff2'); }
:root { --bg:#f3f5f8; --card:#fff; --text:#101722; --sub:#4b5767; --line:#dde3ea; --primary:#2a6fd0; --soft:#e7eef8; --aviso:#fff3c4; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg:#10151d; --card:#171e28; --text:#edf1f6; --sub:#a9b4c2; --line:#2b323c; --primary:#3987e5; --soft:#273548; --aviso:#4a3f12; } }
:root[data-theme="dark"] { --bg:#10151d; --card:#171e28; --text:#edf1f6; --sub:#a9b4c2; --line:#2b323c; --primary:#3987e5; --soft:#273548; --aviso:#4a3f12; }
:root[data-theme="light"] { --bg:#f3f5f8; --card:#fff; --text:#101722; --sub:#4b5767; --line:#dde3ea; --primary:#2a6fd0; --soft:#e7eef8; --aviso:#fff3c4; }
.pular { position:absolute; left:-999px; } .pular:focus { left:1rem; top:1rem; background:var(--card); padding:.5rem .75rem; border-radius:.5rem; z-index:10; }
* { box-sizing:border-box; } body { margin:0; background:var(--bg); color:var(--text); font-family:'Manrope',system-ui,sans-serif; line-height:1.65; } a { color:var(--primary); }
.topo { max-width:60rem; margin:0 auto; padding:1.25rem 1.25rem 0; display:flex; align-items:center; justify-content:space-between; gap:1rem; }
.topo > a { display:flex; align-items:center; gap:.625rem; text-decoration:none; color:var(--text); } .topo img { height:2rem; display:block; } .marca-escura { display:none; }
@media (prefers-color-scheme: dark) { .marca-clara { display:none; } .marca-escura { display:block; } }
.nome { font-weight:800; letter-spacing:.14em; font-size:1.0625rem; }
main { max-width:60rem; margin:0 auto; padding:2rem 1.25rem 4rem; } h1 { font-size:clamp(1.75rem,4.5vw,2.75rem); line-height:1.1; margin:.25rem 0 .5rem; letter-spacing:-.02em; }
.cab { color:var(--sub); margin:0 0 .25rem; } nav.ind { margin:1.5rem 0; padding:1rem 1.25rem; background:var(--card); border:1px solid var(--line); border-radius:1rem; } nav.ind ol { margin:.5rem 0 0; padding-left:1.25rem; columns:2 16rem; } nav.ind a { text-decoration:none; }
section { background:var(--card); border:1px solid var(--line); border-radius:1.25rem; padding:1.25rem 1.5rem; margin-bottom:1rem; scroll-margin-top:1rem; } section h2 { margin:.1rem 0 .5rem; font-size:1.35rem; line-height:1.25; }
li { margin:.35rem 0; } mark.preencher { background:var(--aviso); color:inherit; padding:.05rem .35rem; border-radius:.35rem; }
footer { max-width:60rem; margin:0 auto; padding:0 1.25rem 3rem; color:var(--sub); font-size:.875rem; display:flex; gap:1.25rem; flex-wrap:wrap; }`

const pagina = (titulo, descricao, corpo, caminho = '/') => `<!doctype html>
<html lang="pt-BR"><head><meta charset="UTF-8" /><link rel="icon" type="image/svg+xml" href="/favicon.svg" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><meta name="color-scheme" content="light dark" /><meta name="description" content="${esc(descricao)}" /><title>${esc(titulo)} — HPVISION</title><link rel="canonical" href="https://hpvision.lat${caminho}" /><meta property="og:title" content="${esc(titulo)} — HPVISION" /><meta property="og:description" content="${esc(descricao)}" /><meta property="og:type" content="website" /><meta property="og:url" content="https://hpvision.lat${caminho}" /><style>${css}</style><script src="/landing-assets/tema-v1.js"></script></head>
<body><a class="pular" href="#conteudo">Pular para o conteúdo</a><header class="topo"><a href="/" aria-label="HPVISION, página inicial"><img class="marca-clara" src="${marca('claro')}" alt="" /><img class="marca-escura" src="${marca('escuro')}" alt="" /><span class="nome">HPVISION</span></a></header>
<main id="conteudo">${corpo}</main>
<footer><a href="/privacidade">Privacidade</a><a href="/termos">Termos de uso</a><a href="/excluir-conta">Excluir conta</a></footer></body></html>
`

function documento(arq, saidaNome, descricao) {
  const d = ler(arq)
  const indice = `<nav class="ind" aria-label="Seções"><strong>Nesta página</strong><ol>${d.secoes.map((s) => `<li><a href="#${s.id}">${esc(s.titulo.replace(/^\d+\.\s*/, ''))}</a></li>`).join('')}</ol></nav>`
  const corpo = `<h1>${esc(d.titulo)}</h1>${d.cabecalho.map((c) => `<p class="cab">${esc(c)}</p>`).join('')}${indice}${preencher(d.html)}`
  writeFileSync(join(saida, saidaNome), pagina(d.titulo, descricao, corpo, '/' + saidaNome.replace('.html', '')))
  console.log('gerado', saidaNome)
}
documento('privacidade.json', 'privacidade.html', 'Política de privacidade do HPVISION: quais dados a plataforma guarda, por que, por quanto tempo e o que você pode exigir.')
documento('termos.json', 'termos.html', 'Termos de uso do HPVISION: as condições para usar a plataforma, o que ela entrega hoje e o que não entrega.')

const contato = dados.dpoEmail || dados.contato
writeFileSync(join(saida, 'excluir-conta.html'), pagina('Excluir conta', 'Como excluir a sua conta do HPVISION pelo site, e o que acontece com os dados.', `<h1>Excluir a sua conta do HPVISION</h1>
<p class="cab">Você pode excluir a conta quando quiser, sozinho, pelo site.</p>
<section id="site"><h2>No site</h2><ol><li>Entre em <a href="/login">hpvision.lat</a> com o seu e-mail e senha.</li><li>Abra <strong>Perfil</strong> pelo menu.</li><li>Em <strong>Excluir minha conta</strong>, digite a senha e confirme.</li></ol></section>
<section id="dados"><h2>O que é apagado</h2><ul><li>Sua conta (nome, e-mail, instituição, perfil de acesso e senha).</li><li>Suas conversas com a Nira, preferências e navegadores liberados.</li><li>Sua foto de perfil.</li></ul><p><strong>O que permanece:</strong> o que você registrou para o município (contatos, ações de campo e metas) continua, sem o seu nome, por ser dado do município. Registros de auditoria de acesso são mantidos por seis meses, como manda o Marco Civil da Internet. Cópias de segurança do servidor são sobrescritas em até 14 dias.</p></section>
<section id="sem-acesso"><h2>Não consegue entrar?</h2><p>Se esqueceu a senha, use <a href="/esqueci-a-senha">Esqueci a senha</a> e depois exclua a conta. Se ainda assim não conseguir, peça a exclusão ao encarregado de dados${contato ? `: <a href="mailto:${esc(contato)}">${esc(contato)}</a>` : ' <mark class="preencher">[a preencher: e-mail do encarregado]</mark>'}. O último administrador ativo não pode se excluir: passe o cargo a outra pessoa antes.</p></section>`, "/excluir-conta"))
console.log('gerado excluir-conta.html')

// Modo publicação: página legal com campo "[a preencher]" não vai ao ar.
if (publicar) {
  const pendentes = ['privacidade.html', 'termos.html', 'excluir-conta.html'].filter((f) => readFileSync(join(saida, f), 'utf8').includes('[a preencher'))
  if (pendentes.length) {
    console.error(`ERRO: campos \"[a preencher]\" em ${pendentes.join(', ')}. Preencha landing/src/legal/dados-do-controlador.json.`)
    process.exit(1)
  }
}
