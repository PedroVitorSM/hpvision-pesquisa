#!/bin/sh
# Liga o Space: baixa o banco (se não estiver no disco ou se a versão mudou), sobe o modelo e a API.
#
# Variáveis (segredos do Space):
#   GITHUB_TOKEN  token SÓ DE LEITURA do repositório do banco (obrigatório se o repo é privado)
#   BANCO_REPO    padrão PedroVitorSM/hpvision
#   BANCO_TAG     padrão dados-2026-11-16
#   BANCO_SHA256  conferência do .gz (padrão: o do release de 16/11)
#   JWT_SECRET    o MESMO do backend (assina o token de POST /predicoes)
set -eu

REPO="${BANCO_REPO:-PedroVitorSM/hpvision}"
TAG="${BANCO_TAG:-dados-2026-11-16}"
SHA="${BANCO_SHA256:-9ba64e37bbe036a3323376ec84fe62628609026b3c0344152c8d5452d701861c}"
PASTA="$(dirname "$DB_PATH")"
mkdir -p "$PASTA"

# Ao lado do banco fica a marca da versão dele (repo@tag@sha). Banco sem essa marca, ou de outra versão, é trocado:
# um volume que já tinha o banco antigo não pode ficar com ele quando a versão muda.
MARCA="$REPO@$TAG@$SHA"

# Baixa, confere e troca o banco. Cada passo tem `|| return 1` porque o `set -e` não vale dentro de um `if`.
baixar_banco() {
  CABECALHO="$PASTA/.cabecalho"
  # O token vai num arquivo de cabeçalho, não na linha de comando (que aparece no `ps`).
  : > "$CABECALHO" || return 1
  if [ -n "${GITHUB_TOKEN:-}" ]; then
    printf 'Authorization: Bearer %s
' "$GITHUB_TOKEN" > "$CABECALHO" || return 1
  fi

  # O id do arquivo no release. A URL de download direta não aceita token em repo privado;
  # a da API aceita, com Accept: application/octet-stream.
  ID=$(curl -fsSL -H "@$CABECALHO" -H "Accept: application/vnd.github+json"         "https://api.github.com/repos/$REPO/releases/tags/$TAG"       | python3 -c "import json,sys; a=[x for x in json.load(sys.stdin)['assets'] if x['name']=='hpvision.sqlite.gz']; print(a[0]['id'])")     || return 1

  curl -fSL --retry 3 -H "@$CABECALHO" -H "Accept: application/octet-stream"        "https://api.github.com/repos/$REPO/releases/assets/$ID" -o "$PASTA/banco.gz" || return 1
  echo "$SHA  $PASTA/banco.gz" | sha256sum -c - || return 1
  gunzip -c "$PASTA/banco.gz" > "$DB_PATH.parcial" || return 1
  mv "$DB_PATH.parcial" "$DB_PATH" || return 1
  printf '%s
' "$MARCA" > "$DB_PATH.tag"
}

if [ ! -s "$DB_PATH" ] || [ "$(cat "$DB_PATH.tag" 2>/dev/null || true)" != "$MARCA" ]; then
  echo "[iniciar] baixando o banco de $REPO ($TAG)…"
  if baixar_banco; then
    echo "[iniciar] banco pronto: $(du -h "$DB_PATH" | cut -f1)"
  elif [ -s "$DB_PATH" ]; then
    # A API também responde com o banco anterior (decisão 018), então é melhor subir com ele
    # do que ficar reiniciando e baixando 126 MB a cada volta. A marca fica a antiga: na próxima vez tenta de novo.
    echo "[iniciar] AVISO: não deu para baixar o banco novo; seguindo com o banco que já está no disco."
  else
    echo "[iniciar] ERRO: não deu para baixar o banco e estou sem banco no disco."
    rm -f "$PASTA/.cabecalho" "$PASTA/banco.gz" "$DB_PATH.parcial"
    exit 1
  fi
  rm -f "$PASTA/.cabecalho" "$PASTA/banco.gz" "$DB_PATH.parcial"
fi

# O modelo só atende a API, por dentro do container.
/home/node/venv/bin/uvicorn main:app --app-dir modelo --host 127.0.0.1 --port 8000 &

cd api
exec node src/server.ts
