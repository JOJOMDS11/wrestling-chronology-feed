#!/usr/bin/env bash
set -Eeuo pipefail

SERVICE="jojo-okru-control-api.service"
APP_DIR="/opt/jojo-okru-control"
TARGET="$APP_DIR/jojo_chat.py"
SOURCE="$(cd "$(dirname "$0")" && pwd)/jojo_chat.py"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
BACKUP="${TARGET}.backup-community-chat-${STAMP}"
TEMP="${TARGET}.new-$$"
ROLLBACK_REQUIRED=0

cleanup() {
  [ -e "$TEMP" ] && rm -f "$TEMP"
}
trap cleanup EXIT

if [ "$(id -u)" -ne 0 ]; then
  echo "ERRO: execute com sudo: sudo bash install-jojo-chat-community-fix.sh" >&2
  exit 1
fi

if [ ! -d "$APP_DIR" ] || [ ! -f "$TARGET" ]; then
  echo "ERRO: instalação Oracle X3 não encontrada em $APP_DIR" >&2
  exit 1
fi
if [ ! -f "$SOURCE" ]; then
  echo "ERRO: jojo_chat.py não encontrado no ZIP." >&2
  exit 1
fi
if ! systemctl cat "$SERVICE" >/dev/null 2>&1; then
  echo "ERRO: serviço $SERVICE não encontrado. Nenhum arquivo foi alterado." >&2
  exit 1
fi

OWNER="$(stat -c '%u' "$TARGET")"
GROUP="$(stat -c '%g' "$TARGET")"
MODE="$(stat -c '%a' "$TARGET")"

echo "===== VALIDAR NOVO JOJO CHAT ====="
python3 - "$SOURCE" <<'PY'
import pathlib, sys
source = pathlib.Path(sys.argv[1])
compile(source.read_text(encoding='utf-8'), str(source), 'exec')
print('Sintaxe Python válida.')
PY

echo
echo "===== BACKUP DO ARQUIVO ATUAL ====="
cp -a "$TARGET" "$BACKUP"
echo "Backup: $BACKUP"

echo
echo "===== INSTALAR JOJO CHAT ====="
install -o "$OWNER" -g "$GROUP" -m "$MODE" "$SOURCE" "$TEMP"
mv -f "$TEMP" "$TARGET"
ROLLBACK_REQUIRED=1

echo
echo "===== REINICIAR SERVIÇO ====="
if systemctl restart "$SERVICE"; then
  for attempt in 1 2 3 4 5 6 7 8 9 10; do
    if systemctl is-active --quiet "$SERVICE"; then
      ROLLBACK_REQUIRED=0
      echo
      echo "INSTALAÇÃO CONCLUÍDA."
      echo "Serviço: $SERVICE ativo."
      echo "Backup preservado: $BACKUP"
      echo "Nenhum SQL, banco SQLite, api.py ou configuração foi alterado."
      exit 0
    fi
    sleep 1
  done
fi

echo
echo "ERRO: serviço não ficou ativo. Restaurando o arquivo anterior..." >&2
cp -a "$BACKUP" "$TARGET"
if systemctl restart "$SERVICE"; then
  echo "Rollback concluído; arquivo anterior restaurado." >&2
else
  echo "ATENÇÃO: rollback do arquivo feito, mas o serviço ainda não iniciou." >&2
fi
exit 1
