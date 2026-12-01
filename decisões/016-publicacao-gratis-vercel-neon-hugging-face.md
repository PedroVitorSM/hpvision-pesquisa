# 016 — Publicação grátis: Vercel + Neon + Hugging Face

**Situação:** aceita (15/11/2026)

## Contexto

O HPVISION no ar (hpvision.lat) roda numa VPS da Hostinger que é do Murilo.
Nós não temos VPS e não vamos pagar uma. O nosso fluxo comum é GitHub → Vercel.

O sistema tem quatro partes:

- **site + backend** (Express, contas, Nira): precisa de um Postgres;
- **API de dados** (Express): lê o `hpvision.sqlite`, de 1,9 GB e 18 milhões de linhas;
- **modelo** (Python): as predições;
- **Postgres**: contas, conversas, metas.

O SQLite não cabe na Vercel, onde uma função tem no máximo 250 MB.

## Decisão

- **Código:** repositório **privado** `PedroVitorSM/hpvision`, com esta versão
  e as correções de 15/11. Sem `.env` e sem banco.
- **Site + backend → Vercel (plano Hobby).** O site e a landing saem como
  arquivos estáticos. O backend vira uma função. O alerta diário vira um Cron
  da Vercel.
- **Postgres → Neon (plano grátis):** 1 GB por projeto e 100 horas de
  processamento por mês.
- **API + modelo → um Space Docker no Hugging Face (grátis):** 2 processadores
  e 16 GB de memória. O Space guarda só o `Dockerfile` e o README
  (`deploy/huggingface/`). O código vem do nosso repositório privado na hora do
  build. Ao ligar, o Space baixa o `hpvision.sqlite.gz` do release. A API não
  muda. Assim o Space pode ser público, para o backend alcançá-lo, sem expor o
  código.
- **Nira:** pela NVIDIA, sem voz, com o modelo `nemotron-3.5-lightning`.

## Consequências

- **O Space dorme** depois de cerca de 2 dias sem visitas. A primeira visita
  depois disso espera uns 2 minutos, enquanto ele liga e baixa o banco. Login
  e contas não dependem dele, porque ficam na Vercel e no Neon.
- **O Space precisa de um token de leitura do GitHub** (um segredo do Space)
  para baixar o código e o banco do repositório privado.
- **A API fica pública na internet**, como já era pela porta da VPS. Ela só
  lê dados agregados; contas, conversas e o cadastro de pessoas (LGPD) ficam no
  Neon, atrás do backend.
- **Como o backend roda na Vercel:**
  - **Raiz do projeto:** `backend/`.
  - **Build:** `backend/scripts/embutir-para-vercel.mjs`. Ele compila o site e
    a landing e copia os estáticos para `backend/public`.
  - **Arquivos do disco:** o build embute as migrações e as páginas HTML em
    `src/embutido.ts`, que no repositório fica vazio.
  - **Fora da Vercel:** `index.ts` só chama `listen` sem a variável `VERCEL`.
  - **Teste:** o build foi simulado num container Linux, e o painel abriu
    logado, com os dados de verdade.
- **O backend fala com a API pela internet** (`API_DADOS_URL` = endereço do
  Space), não mais pela rede interna do Docker.
- **A logo** não pode ir para o disco, porque a Vercel o apaga. Ela vai para o
  Postgres, na tabela `arquivos` (migração 024). O avatar já ficava no banco.
  Logos antigas, gravadas no volume do Docker, deixam de aparecer. Em
  instalação nova não há nenhuma.
- **O alerta diário** vira o Cron da Vercel (`/api/cron/alertas`, protegido
  pela `CRON_SECRET`). No plano Hobby, ele roda uma vez por dia.
- **E-mail:** sem `RESEND_API_KEY`, nenhum e-mail sai. Avaliar se o cadastro e
  a troca de senha dependem dele.
- **A chave da NVIDIA** hoje é a do Murilo, e o uso conta na cota dele. O
  ideal é termos uma nossa.
- **O plano Hobby da Vercel é para uso pessoal, não comercial.** Serve para
  um projeto acadêmico.

## Alternativas descartadas

- **Turso (SQLite na nuvem):** o plano grátis lê no máximo 500 milhões de
  linhas por mês e trava ao passar disso. Seria preciso reescrever as 92
  consultas da API, que hoje são síncronas, e as telas ficariam mais lentas.
- **Render ou Koyeb grátis:** 512 MB de memória, e o serviço dorme a cada
  15 minutos. Cada vez que acordasse, teria de baixar o banco de novo.
- **Tudo no Hugging Face:** o login também dormiria, e sairíamos do nosso
  fluxo com a Vercel.
- **VPS:** não temos uma, e não queremos pagar.
