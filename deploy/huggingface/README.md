---
title: HPVISION API
emoji: 💉
colorFrom: green
colorTo: blue
sdk: docker
app_port: 7860
pinned: false
---

# HPVISION — API de dados e modelo

Space Docker com a API de dados e o modelo de predição do HPVISION
(decisão 016). Quem usa é o backend na Vercel, por `API_DADOS_URL`.

O Space guarda só o `Dockerfile` e este `README.md`. O código e o banco vêm do
repositório privado no GitHub, com o segredo `GITHUB_TOKEN`.

## Criar o Space

1. No Hugging Face, crie um Space com SDK **Docker**, template **Blank** e
   hardware **CPU basic** (grátis).
2. Em **Settings → Variables and secrets**, crie os segredos:
   - `GITHUB_TOKEN`: token fine-grained do GitHub, **só leitura**, permissão
     *Contents: Read*, apenas no repositório `PedroVitorSM/hpvision`. Serve
     para baixar o código, no build, e o banco, ao ligar.
   - `JWT_SECRET`: o mesmo do backend (assina o token de `POST /predicoes`).
3. Envie este `README.md` e o `Dockerfile` (de `deploy/huggingface/`) pela aba
   **Files**, em *Add file → Upload files*.

## Atualizar

Depois de enviar código novo para a `main`, use **Settings → Factory rebuild**.

## Ao ligar

1. `iniciar.sh` baixa o `hpvision.sqlite.gz` do release `dados-2026-11-16`
   (cerca de 1 minuto), confere o SHA-256 e descompacta.
2. Sobe o modelo, na porta 8000 interna.
3. Sobe a API, na porta 7860.

Saúde: `GET /health`.

Variáveis opcionais:

- `CORS_ORIGINS`;
- `RATE_LIMIT_MAX` (padrão 600 aqui);
- `BANCO_REPO`, `BANCO_TAG` e `BANCO_SHA256`.
