#!/usr/bin/env bash
set -euo pipefail

ROOT="/opt/jojo-okru-control"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
MODULE="$SCRIPT_DIR/cagematch_event_statistics.py"
INSTALLER="$SCRIPT_DIR/patch_jojo_cagematch_statistics.py"

echo "===== PRÉ-TESTE LOCAL (SEM ACESSAR O CAGEMATCH) ====="
if ! sudo -u ubuntu /usr/bin/python3 -c 'import ast,sys; ast.parse(open(sys.argv[1], encoding="utf-8").read()); print("Módulo Python válido.")' "$MODULE"; then
  echo "INSTALAÇÃO CANCELADA: o módulo local não passou na validação."
  exit 1
fi

echo
echo "===== INSTALAÇÃO DA INTEGRAÇÃO ====="
sudo /usr/bin/python3 "$INSTALLER" --root "$ROOT" --module-source "$MODULE"

echo
echo "===== VALIDAÇÃO E REINÍCIO ====="
sudo /usr/bin/python3 -m py_compile "$ROOT/cagematch_event_statistics.py"
sudo systemctl restart jojo-okru-control-api.service
sudo systemctl is-active jojo-okru-control-api.service
