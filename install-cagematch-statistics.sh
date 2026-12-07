#!/usr/bin/env bash
set -euo pipefail

ROOT="/opt/jojo-okru-control"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
MODULE="$SCRIPT_DIR/cagematch_event_statistics.py"
INSTALLER="$SCRIPT_DIR/patch_jojo_cagematch_statistics.py"

echo "===== PRÉ-TESTE: ACESSO DIRETO AO CAGEMATCH ====="
if ! sudo -u ubuntu /usr/bin/python3 "$MODULE" --probe; then
  echo
  echo "INSTALAÇÃO CANCELADA: a Oracle X3 não conseguiu ler a página pública do CAGEMATCH."
  echo "Nenhuma integração do serviço foi alterada."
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
