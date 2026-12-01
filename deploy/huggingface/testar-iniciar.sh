#!/bin/sh
# Testa quando o iniciar.sh baixa o banco, sem rede: um curl falso entrega um banco de mentira.
#   sh deploy/huggingface/testar-iniciar.sh
# Casos: banco antigo sem marca de versão → baixa; mesma versão → não baixa; versão diferente → baixa;
#        download falha com banco no disco → segue com ele; download falha sem banco → para.
set -eu
AQUI=$(cd "$(dirname "$0")" && pwd)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/dados"

printf 'banco novo\n' > "$T/novo.sqlite"
gzip -c "$T/novo.sqlite" > "$T/novo.gz"
SHA_NOVO=$(sha256sum "$T/novo.gz" | cut -d' ' -f1)

cat > "$T/bin/curl" <<EOF
#!/bin/sh
saida=""
while [ \$# -gt 0 ]; do [ "\$1" = "-o" ] && saida="\$2"; shift; done
[ -f "$T/sem-rede" ] && exit 22
if [ -n "\$saida" ]; then cp "$T/novo.gz" "\$saida"; echo x >> "$T/downloads"
else echo '{"assets":[{"name":"hpvision.sqlite.gz","id":1}]}'; fi
EOF
PY=$(command -v python3 || command -v python)
printf '#!/bin/sh\nexec "%s" "$@"\n' "$PY" > "$T/bin/python3"
chmod +x "$T/bin/curl" "$T/bin/python3"

rodar() {  # roda o iniciar.sh até a parte do banco (o resto falha de propósito: não há api/ nem uvicorn aqui)
  (cd "$T" && PATH="$T/bin:$PATH" DB_PATH="$T/dados/hpvision.sqlite" BANCO_TAG="$1" BANCO_SHA256="$SHA_NOVO" \
    sh "$AQUI/iniciar.sh" > "$T/log" 2>&1) || true
}
baixados() { [ -f "$T/downloads" ] && wc -l < "$T/downloads" | tr -d ' ' || echo 0; }
falha() { echo "FALHOU: $1"; exit 1; }

printf 'banco velho\n' > "$T/dados/hpvision.sqlite"
rodar dados-novo
[ "$(baixados)" = 1 ] || falha "banco antigo sem marca de versão não foi trocado"
[ "$(cat "$T/dados/hpvision.sqlite")" = "banco novo" ] || falha "o banco no disco não é o novo"
grep -q "@dados-novo@" "$T/dados/hpvision.sqlite.tag" || falha "a marca de versão não foi gravada"

rodar dados-novo
[ "$(baixados)" = 1 ] || falha "baixou de novo a mesma versão"

rodar dados-mais-novo
[ "$(baixados)" = 2 ] || falha "versão diferente não foi baixada"

touch "$T/sem-rede"
rodar dados-sem-rede
grep -q "seguindo com o banco" "$T/log" || falha "download falhou e o banco do disco não foi usado"
[ "$(cat "$T/dados/hpvision.sqlite")" = "banco novo" ] || falha "o banco do disco foi estragado"
grep -q "@dados-mais-novo@" "$T/dados/hpvision.sqlite.tag" || falha "a marca mudou sem o banco mudar"
ls -A "$T/dados" | grep -q "parcial\|banco.gz\|cabecalho" && falha "sobrou arquivo pela metade"

rm -f "$T/dados/hpvision.sqlite" "$T/dados/hpvision.sqlite.tag"
rodar dados-sem-rede
grep -q "seguindo com o banco" "$T/log" && falha "seguiu sem banco nenhum"
grep -q "sem banco" "$T/log" || falha "não avisou que ficou sem banco"
[ ! -e "$T/dados/hpvision.sqlite" ] || falha "criou banco vazio"

echo "ok: iniciar.sh troca o banco só quando a versão muda, e segue com o do disco se o download falhar"
