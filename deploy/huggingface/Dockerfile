# API de dados + modelo do HPVISION num Space Docker do Hugging Face (decisão 016).
#
# O Space guarda SÓ este Dockerfile e o README. O código vem do nosso
# repositório privado no GitHub na hora do build, com o segredo GITHUB_TOKEN.
# O Space pode ser público sem expor o código. Para atualizar, use
# "Factory rebuild" no Space, que baixa a `main` de novo.
#
# Um container só, com dois processos:
#   - a API (Node 24, roda o TypeScript direto), na porta 7860, a única que o Space expõe;
#   - o modelo (FastAPI), na 8000, só para a API, por dentro do container.
#
# O banco (576 MB) também não entra na imagem: `iniciar.sh` o baixa do release
# quando o Space liga.
FROM node:24-bookworm-slim

ARG REPO=PedroVitorSM/hpvision
ARG REF=main

RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-venv curl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# O Hugging Face roda o container como o usuário 1000 (o `node` desta imagem).
USER node
ENV HOME=/home/node
WORKDIR /home/node/app

# O segredo só existe durante este RUN e não fica em nenhuma camada da imagem.
RUN --mount=type=secret,id=GITHUB_TOKEN,mode=0444,required=true \
    curl -fsSL -H "Authorization: Bearer $(cat /run/secrets/GITHUB_TOKEN)" \
      "https://api.github.com/repos/${REPO}/tarball/${REF}" -o /tmp/fonte.tgz \
 && mkdir /tmp/fonte && tar -xzf /tmp/fonte.tgz -C /tmp/fonte --strip-components=1 \
 && mkdir -p api modelo \
 && cp -r /tmp/fonte/api/src /tmp/fonte/api/package.json /tmp/fonte/api/package-lock.json /tmp/fonte/api/tsconfig.json api/ \
 && cp /tmp/fonte/modelo/main.py /tmp/fonte/modelo/requirements.txt modelo/ \
 && cp /tmp/fonte/deploy/huggingface/iniciar.sh . \
 && rm -rf /tmp/fonte /tmp/fonte.tgz

RUN python3 -m venv /home/node/venv \
 && /home/node/venv/bin/pip install --no-cache-dir -r modelo/requirements.txt \
 && cd api && npm ci --omit=dev --no-audit --no-fund

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=7860 \
    DB_PATH=/home/node/dados/hpvision.sqlite \
    MODELO_URL=http://127.0.0.1:8000 \
    RATE_LIMIT_MAX=600

EXPOSE 7860
CMD ["sh", "iniciar.sh"]
