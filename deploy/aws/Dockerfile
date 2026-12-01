# API de dados + modelo do HPVISION num servidor EC2 da AWS (decisão 017).
#
# Mesmo container do Hugging Face (deploy/huggingface/), mas o código vem do
# clone do repositório no servidor, e não de um download no build.
# Contexto do build: a raiz do repositório (ver docker-compose.yml ao lado).
#
# Um container só, com dois processos:
#   - a API (Node 24, roda o TypeScript direto), na porta 7860;
#   - o modelo (FastAPI), na 8000, só para a API, por dentro do container.
#
# O banco (576 MB) não entra na imagem: `iniciar.sh` o baixa do release quando
# o container liga sem ele (ou com uma versão antiga) e o guarda no volume `dados`.
FROM node:24-bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-venv curl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

USER node
ENV HOME=/home/node
WORKDIR /home/node/app

# Dependências antes do código: mudar o código não refaz o pip nem o npm.
COPY --chown=node:node modelo/requirements.txt modelo/
RUN python3 -m venv /home/node/venv \
 && /home/node/venv/bin/pip install --no-cache-dir -r modelo/requirements.txt

COPY --chown=node:node api/package.json api/package-lock.json api/
RUN cd api && npm ci --omit=dev --no-audit --no-fund

COPY --chown=node:node api/src api/src
COPY --chown=node:node api/tsconfig.json api/
COPY --chown=node:node modelo/main.py modelo/
COPY --chown=node:node deploy/huggingface/iniciar.sh .

# A pasta existe na imagem, com dono `node`, para o volume nascer gravável.
RUN mkdir -p /home/node/dados

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=7860 \
    DB_PATH=/home/node/dados/hpvision.sqlite \
    MODELO_URL=http://127.0.0.1:8000 \
    RATE_LIMIT_MAX=600

EXPOSE 7860
CMD ["sh", "iniciar.sh"]
