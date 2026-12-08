#!/usr/bin/env bash
set -Eeuo pipefail

# Instala somente o server.js da JOJOVendas com resgate grátis nativo na TV.
# Não executa SQL, não altera .env/db.js/credenciais e mantém backup para rollback.

TARGET_DIR="${JOJOVENDAS_DIR:-/opt/jojovendas-api/jojovendas-main}"
SERVICE_NAME="${JOJOVENDAS_SERVICE:-jojovendas-api.service}"
SOURCE_URL="https://raw.githubusercontent.com/JOJOMDS11/wrestling-chronology-feed/main/jojovendas/server.js"
TMP_SERVER="$(mktemp /tmp/jojo-tv-free-rescue.XXXXXX.js)"
BACKUP_DIR=""
ROLLBACK_ON_EXIT=0

fail() { echo "ERRO: $*" >&2; exit 1; }
cleanup() { rm -f "$TMP_SERVER"; }
rollback_on_exit() {
  local status=$?
  if [[ "$ROLLBACK_ON_EXIT" == "1" && -n "$BACKUP_DIR" && -f "$BACKUP_DIR/server.js" ]]; then
    echo "Falha na instalação. Restaurando o backup anterior..." >&2
    install -m 0644 "$BACKUP_DIR/server.js" "$TARGET_DIR/server.js" || true
    systemctl restart "$SERVICE_NAME" || true
  fi
  cleanup
  return "$status"
}
trap rollback_on_exit EXIT

[[ "$EUID" -eq 0 ]] || fail "Execute com sudo/root."
[[ -f "$TARGET_DIR/server.js" && -f "$TARGET_DIR/db.js" ]] || fail "Backend JOJOVendas não encontrado em $TARGET_DIR."
command -v node >/dev/null 2>&1 || fail "Node.js não encontrado."
command -v curl >/dev/null 2>&1 || fail "curl não encontrado."
command -v systemctl >/dev/null 2>&1 || fail "systemctl não encontrado."

echo "== Baixando backend atualizado da JOJO TV =="
curl --fail --location --retry 3 --connect-timeout 15 --max-time 90 "$SOURCE_URL" -o "$TMP_SERVER"
[[ -s "$TMP_SERVER" ]] || fail "O server.js baixado está vazio."
node --check "$TMP_SERVER" || fail "O server.js novo falhou na verificação de sintaxe."

STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="$TARGET_DIR/backups/tv-free-rescue-$STAMP"
mkdir -p "$BACKUP_DIR"
cp -a "$TARGET_DIR/server.js" "$BACKUP_DIR/server.js"
echo "Backup: $BACKUP_DIR/server.js"

ROLLBACK_ON_EXIT=1
install -m 0644 "$TMP_SERVER" "$TARGET_DIR/server.js"
(cd "$TARGET_DIR" && node --check server.js) || fail "A validação do backend instalado falhou."

echo "== Reiniciando $SERVICE_NAME =="
systemctl restart "$SERVICE_NAME"
systemctl is-active --quiet "$SERVICE_NAME" || fail "O serviço não ficou ativo."

PORT_VALUE="$(cd "$TARGET_DIR" && node -e "require('dotenv').config(); process.stdout.write(String(process.env.PORT || 3200))")"
[[ "$PORT_VALUE" =~ ^[0-9]+$ ]] || fail "PORT inválida no .env."
HEALTH_URL="http://127.0.0.1:$PORT_VALUE/api/tv/health"
HEALTH_JSON=""
for attempt in $(seq 1 30); do
  if HEALTH_JSON="$(curl --silent --fail --max-time 5 "$HEALTH_URL" 2>/dev/null)"; then
    break
  fi
  sleep 2
done
[[ -n "$HEALTH_JSON" ]] || fail "A API não respondeu ao health check da JOJO TV."
node -e "const x=JSON.parse(process.argv[1]); if(x.success!==true || x.migration!=='ready') process.exit(1)" "$HEALTH_JSON" || fail "Health check não confirmou as tabelas JOJO TV."

ROLLBACK_ON_EXIT=0
trap - EXIT
cleanup
echo
echo "INSTALAÇÃO CONCLUÍDA."
echo "Endpoint instalado: POST /api/tv/free-access"
echo "Health: $HEALTH_URL"
echo "Serviço: $SERVICE_NAME (ativo)"
echo "Backup: $BACKUP_DIR"
echo "Nenhum SQL foi executado; .env e db.js permaneceram intactos."
