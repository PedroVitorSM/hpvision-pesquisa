#!/usr/bin/env bash
# Liga, desliga e cuida do HPVISION no Linux (substitui o subir-hpvision.ps1).
#
#   ./hpvision.sh ligar         sobe tudo, cria a conta local e abre o navegador
#   ./hpvision.sh desligar      derruba todos os containers do projeto
#   ./hpvision.sh status        containers e saúde
#   ./hpvision.sh logs [svc]    acompanha os logs (todos, ou de um serviço)
#   ./hpvision.sh reconstruir   rebuild sem cache e liga
#   ./hpvision.sh zerar-banco   backup + apaga o Postgres (contas, alertas, logs,
#                               logos) e recria vazio com a conta local.
#                               Use --sim para não pedir confirmação.
#
# O banco de cobertura vacinal (data/processed/hpvision.sqlite) NUNCA é tocado.
# Funciona chamado do bash, zsh ou fish.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"

URL=http://localhost:3001
PERFIS=(--profile assistente --profile dev)

info() { printf '\033[1;34m==>\033[0m %s\n' "$*"; }
erro() { printf '\033[1;31mERRO:\033[0m %s\n' "$*" >&2; }

exigir_docker() {
  if docker info >/dev/null 2>&1; then return 0; fi
  # Membro do grupo docker, mas a sessão ainda não "viu" o grupo: reexecuta via newgrp.
  if [[ -z "${HPVISION_NEWGRP:-}" ]] && getent group docker | grep -qw "$USER"; then
    info "Sessão sem o grupo docker ainda; reexecutando com newgrp…"
    local cmd
    cmd=$(printf '%q ' "$0" "$@")
    HPVISION_NEWGRP=1 exec newgrp docker <<<"HPVISION_NEWGRP=1 $cmd"
  fi
  erro "Sem acesso ao Docker."
  echo "  Rode: pkexec usermod -aG docker $USER   (e saia/entre da sessão)" >&2
  echo "  Ou confira se o serviço está ativo: systemctl status docker" >&2
  exit 1
}

esperar() { # esperar <segundos> <descrição> <comando…>
  local limite=$1 desc=$2; shift 2
  local t=0
  until "$@" >/dev/null 2>&1; do
    if (( t >= limite )); then erro "$desc não respondeu em ${limite}s."; return 1; fi
    sleep 3; t=$((t + 3))
  done
}

saude() { curl -fsS "$URL/api/health"; }
aquecida() { docker compose logs api 2>&1 | grep -q aquecidas; }

criar_conta() {
  info "Criando/conferindo a conta local…"
  docker compose exec -T backend node --input-type=module < deploy/acesso-local.mjs
}

ligar() {
  info "Subindo os containers (build incremental)…"
  docker compose up -d --build
  info "Esperando o backend em $URL…"
  esperar 180 "O backend" saude
  criar_conta
  info "Aquecendo a API de dados (até 2 min)…"
  esperar 120 "O aquecimento da API" aquecida || true
  docker compose ps
  info "Pronto: $URL"
  if [[ -z "${HPVISION_SEM_NAVEGADOR:-}" ]] && command -v xdg-open >/dev/null; then
    xdg-open "$URL" >/dev/null 2>&1 &
  fi
}

desligar() {
  info "Desligando o HPVISION…"
  docker compose "${PERFIS[@]}" down
}

zerar_banco() {
  if [[ "${1:-}" != "--sim" ]]; then
    if [[ ! -t 0 ]]; then
      erro "Sem terminal para confirmar. Rode: ./hpvision.sh zerar-banco --sim"
      exit 1
    fi
    echo "Isto APAGA contas, alertas, conversas, logs e logos do Postgres."
    echo "O banco de cobertura vacinal (SQLite) não é tocado."
    read -r -p "Digite ZERAR para continuar: " resposta
    [[ "$resposta" == "ZERAR" ]] || { echo "Cancelado."; exit 1; }
  fi
  mkdir -p backups
  if [[ -n "$(docker compose ps -q postgres 2>/dev/null)" ]]; then
    local arq="backups/postgres-$(date +%Y%m%d-%H%M%S).sql"
    info "Backup do Postgres em $arq…"
    docker compose exec -T postgres pg_dump -U hpvision hpvision > "$arq"
    chmod 600 "$arq"
  else
    info "Postgres não está de pé: nada para copiar (primeira execução?)."
  fi
  desligar
  info "Apagando os volumes hpvision_pgdata e hpvision_uploads…"
  docker volume rm -f hpvision_pgdata hpvision_uploads >/dev/null
  ligar
  info "Banco zerado. Contas no Postgres:"
  docker compose exec -T postgres psql -U hpvision -d hpvision -tAc "select email from usuarios"
}

comando=${1:-ajuda}
[[ $# -gt 0 ]] && shift
case "$comando" in
  ligar|desligar|status|logs|reconstruir|zerar-banco) exigir_docker "$comando" "$@" ;;
esac

case "$comando" in
  ligar) ligar ;;
  desligar) desligar ;;
  status)
    docker compose "${PERFIS[@]}" ps
    if saude >/dev/null 2>&1; then info "Backend respondendo em $URL"; else erro "Backend fora do ar."; fi
    ;;
  logs) docker compose logs -f --tail=200 "$@" ;;
  reconstruir) docker compose build --no-cache && ligar ;;
  zerar-banco) zerar_banco "${1:-}" ;;
  *) sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//' ;;
esac
