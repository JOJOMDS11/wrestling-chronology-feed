#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="/opt/jojo-okru-control"
TARGET="$APP_DIR/jojo_chat.py"
SOURCE="$(cd "$(dirname "$0")" && pwd)/jojo_chat.py"
SERVICE="jojo-okru-control-api.service"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
BACKUP="${TARGET}.backup-cagematch-batch-${STAMP}"
TEMP="${TARGET}.new-$$"

cleanup(){ [ -e "$TEMP" ] && rm -f "$TEMP"; }
trap cleanup EXIT

if [ "$(id -u)" -ne 0 ]; then
  echo "ERRO: execute com sudo: sudo bash install-cagematch-batch-limit.sh" >&2
  exit 1
fi
if [ ! -f "$TARGET" ] || [ ! -f "$SOURCE" ]; then
  echo "ERRO: Oracle X3 ou jojo_chat.py não encontrados. Nada foi alterado." >&2
  exit 1
fi
if ! systemctl cat "$SERVICE" >/dev/null 2>&1; then
  echo "ERRO: serviço $SERVICE não encontrado. Nada foi alterado." >&2
  exit 1
fi

OWNER="$(stat -c '%u' "$TARGET")"
GROUP="$(stat -c '%g' "$TARGET")"
MODE="$(stat -c '%a' "$TARGET")"

echo "===== VALIDAR ARQUIVO ====="
python3 - "$SOURCE" <<'PY'
import pathlib, sys
source = pathlib.Path(sys.argv[1])
compile(source.read_text(encoding='utf-8'), str(source), 'exec')
print('Sintaxe Python válida.')
PY

echo
echo "===== BACKUP ====="
cp -a "$TARGET" "$BACKUP"
echo "Backup: $BACKUP"

echo
echo "===== INSTALAR ====="
install -o "$OWNER" -g "$GROUP" -m "$MODE" "$SOURCE" "$TEMP"
mv -f "$TEMP" "$TARGET"

echo
echo "===== REINICIAR SERVIÇO ====="
if systemctl restart "$SERVICE"; then
  for attempt in 1 2 3 4 5 6 7 8 9 10; do
    if systemctl is-active --quiet "$SERVICE"; then
      echo
      echo "INSTALAÇÃO CONCLUÍDA."
      echo "O endpoint aceita até 512 KiB somente em ratings_cagematch_stats_scan."
      echo "Todos os demais pedidos continuam limitados a 16 KiB."
      echo "Backup preservado: $BACKUP"
      echo "Nenhum SQL, SQLite, api.py ou tabela foi alterado."
      exit 0
    fi
    sleep 1
  done
fi

echo "ERRO: serviço não ficou ativo. Restaurando backup..." >&2
cp -a "$BACKUP" "$TARGET"
if systemctl restart "$SERVICE"; then
  echo "Rollback concluído; arquivo anterior restaurado." >&2
else
  echo "ATENÇÃO: arquivo restaurado, mas o serviço ainda não iniciou." >&2
fi
exit 1
