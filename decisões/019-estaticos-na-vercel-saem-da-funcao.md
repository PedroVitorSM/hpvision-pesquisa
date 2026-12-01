# 019 — Na Vercel, os arquivos estáticos saem da função

**Situação:** aceita (17/11/2026)

## Contexto

Com o site no ar (016), a landing e o painel apareciam só com texto: nenhum
arquivo estático chegava. `/favicon.svg`, `/landing-assets/*.js` e `/fotos/*`
voltavam `200 text/html` (a página do app), com `X-Vercel-Id ...::iad1`, ou
seja, caíam na função e não na CDN.

A causa está no próprio código da Vercel (repositório `vercel/vercel`, lido em
17/11):

- `packages/fs-detectors/src/detect-builders.ts`: para Express, a Vercel cria
  um construtor separado, `{ src: 'public/**/*', use: '@vercel/static' }`, e o
  coloca **antes** do construtor do Express.
- `packages/express/src/build.ts` + `packages/node/src/build.ts`: é o
  construtor do Express que roda o nosso `buildCommand`.

O nosso `backend/public/` é gerado por esse `buildCommand`
(`scripts/embutir-para-vercel.mjs`) e está no `.gitignore`. Quando o
construtor estático roda, a pasta não existe: a CDN fica vazia e todo pedido
cai na regra final (`/(.*) → função`), que devolve o HTML do app.

## Decisão

A função leva os estáticos e o Express os serve:

1. `backend/vercel.json`: `functions["src/index.ts"].includeFiles = "public/**"`.
   O construtor Node junta os `includeFiles` **depois** de rodar o build
   (`packages/node/src/build.ts`), então a pasta gerada entra. A Vercel aceita
   essa chave em projeto Express (pula a checagem de "padrão sem função").
2. `backend/src/estaticos.ts`: na Vercel (`VERCEL=1`) os `express.static`
   apontam para `backend/public`; fora dela, para `frontend/dist` e
   `frontend/landing/dist`, como no Docker.
3. Na Vercel, cada resposta estática leva `Vercel-CDN-Cache-Control:
   max-age=31536000`: a CDN guarda a resposta e só o primeiro pedido de cada
   arquivo chega à função. O cache da CDN é por deploy.

## Alternativas descartadas

- **Pôr `backend/public/` no git**: são arquivos de build com hash no nome;
  ficariam fora de sincronia com o HTML embutido no primeiro deploy esquecido.
- **Preset "Other" + função em `api/`**: inverte o problema — a função seria
  empacotada antes do build e perderia o `embutido.ts` gerado.
- **Build Output API (`.vercel/output`)**: resolve, mas troca o construtor do
  Express inteiro por um feito à mão. Muito mais código para manter.

## Consequências

- Site com visual na Vercel. No Docker nada muda.
- A função cresce ~20 MB (limite de 250 MB).
- **Limite de 4,5 MB por resposta de função na Vercel.** O maior estático hoje
  é `geo/municipios-br.geojson` (3,2 MB). Um arquivo maior que 4,5 MB funciona
  no Docker e quebra só na Vercel.
- Conferir depois de cada deploy: `curl -I .../favicon.svg` tem que voltar
  `image/svg+xml` (e não `text/html`).
- Adiado (revisão de 17/11): `fallthrough: false` em `/assets` e
  `/landing-assets`, para um arquivo com hash que sumiu dar 404 em vez do HTML
  do app (já era assim antes desta decisão); teste que suba o app inteiro com
  `VERCEL=1`.
- Arquivo inexistente (ex.: `/nao-existe.png`) continua recebendo o HTML do
  app, como no Docker — comportamento anterior, não mudou aqui.
- Provas: `backend/test/estaticos.test.ts`; simulação da função no PC (só o
  backend, `VERCEL=1`, `embutido.ts` gerado) com `/favicon.svg` →
  `image/svg+xml`, `/landing-assets/*.js` → `text/javascript`, `/fotos/*.webp`
  → `image/webp`; suíte do backend 107/107.
