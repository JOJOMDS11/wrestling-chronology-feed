#!/usr/bin/env bash
set -Eeuo pipefail

BUNDLE_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
TARGET_DIR="${JOJOVENDAS_DIR:-/opt/jojovendas-api/jojovendas-main}"
SERVICE_NAME="${JOJOVENDAS_SERVICE:-jojovendas-api.service}"

fail() { echo "ERRO: $*" >&2; exit 1; }
[[ "${EUID}" -eq 0 ]] || fail "Execute com sudo/root."
[[ -f "$BUNDLE_DIR/server.js" ]] || fail "server.js não encontrado no pacote."
[[ -f "$BUNDLE_DIR/ppv-coverage.js" ]] || fail "ppv-coverage.js não encontrado no pacote."
[[ -f "$BUNDLE_DIR/20261206_ppv_subscription_coverage.sql" ]] || fail "Migração SQL PPV não encontrada no pacote."
[[ -f "$BUNDLE_DIR/20261206_ppv_hidden_library_events.sql" ]] || fail "Migração de shows excluídos não encontrada no pacote."
[[ -f "$TARGET_DIR/server.js" ]] || fail "Backend não encontrado em $TARGET_DIR."
[[ -f "$TARGET_DIR/db.js" ]] || fail "db.js não encontrado em $TARGET_DIR. Não substitua a instalação errada."

command -v node >/dev/null 2>&1 || fail "Node.js não encontrado."
command -v systemctl >/dev/null 2>&1 || fail "systemd/systemctl não encontrado."
command -v curl >/dev/null 2>&1 || fail "curl não encontrado."

echo "== Pré-verificação do banco JOJOVendas =="
(
  cd "$TARGET_DIR"
  node <<'NODE'
require('dotenv').config();
const db = require('./db');
const required = [
  ['ppv_events', 'event_type'],
  ['ppv_products', 'coverage_rules'],
  ['ppv_entitlements', 'coverage_rules'],
  ['ppv_products', 'access_months']
];
(async () => {
  try {
    const rows = await db.rows("SELECT table_name, column_name FROM information_schema.columns WHERE table_schema='public' AND (table_name, column_name) IN (('ppv_events','event_type'),('ppv_products','coverage_rules'),('ppv_entitlements','coverage_rules'),('ppv_products','access_months'))");
    const present = new Set(rows.map(row => row.table_name + '.' + row.column_name));
    const missing = required.filter(([table, column]) => !present.has(table + '.' + column));
    if (missing.length) {
      console.error('Migração incompleta. Colunas ausentes:');
      missing.forEach(([table, column]) => console.error(' - ' + table + '.' + column));
      process.exitCode = 2;
    } else {
      console.log('OK: colunas necessárias encontradas no PostgreSQL.');
    }
  } catch (error) {
    console.error('Não foi possível verificar o banco:', error.message);
    process.exitCode = 3;
  } finally {
    await db.close().catch(() => {});
  }
})();
NODE
) || fail "O banco não está pronto. Faça backup e execute primeiro 20261206_ppv_subscription_coverage.sql no banco usado pela JOJOVendas."

STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="$TARGET_DIR/backups/ppv-coverage-$STAMP"
mkdir -p "$BACKUP_DIR"
cp -a "$TARGET_DIR/server.js" "$BACKUP_DIR/server.js"
if [[ -f "$TARGET_DIR/ppv-coverage.js" ]]; then
  cp -a "$TARGET_DIR/ppv-coverage.js" "$BACKUP_DIR/ppv-coverage.js"
fi
echo "Backup dos arquivos criado em: $BACKUP_DIR"

echo "== Aplicando migração aditiva de exclusão de shows =="
(
  cd "$TARGET_DIR"
  JOJO_HIDDEN_EVENTS_MIGRATION="$BUNDLE_DIR/20261206_ppv_hidden_library_events.sql" node <<'NODE'
require('dotenv').config();
const fs = require('fs');
const db = require('./db');
(async () => {
  try {
    const path = process.env.JOJO_HIDDEN_EVENTS_MIGRATION;
    if (!path) throw new Error('Arquivo de migração não informado.');
    const sql = fs.readFileSync(path, 'utf8')
      .replace(/^\\s*BEGIN;\\s*$/gmi, '')
      .replace(/^\\s*COMMIT;\\s*$/gmi, '')
      .replace(/^\\s*--.*$/gm, '');
    const statements = sql.split(';').map(value => value.trim()).filter(Boolean);
    if (!statements.length) throw new Error('Migração vazia.');
    await db.tx(async client => {
      for (const statement of statements) await client.query(statement);
    });
    const table = await db.one("SELECT to_regclass('public.ppv_library_hidden_catalog_events') AS name");
    if (!table?.name) throw new Error('Tabela ppv_library_hidden_catalog_events não foi criada.');
    console.log('OK: tabela de exclusão global criada/verificada no PostgreSQL.');
  } catch (error) {
    console.error('Falha na migração de exclusão:', error.message);
    process.exitCode = 2;
  } finally {
    await db.close().catch(() => {});
  }
})();
NODE
) || fail "Não foi possível aplicar 20261206_ppv_hidden_library_events.sql no PostgreSQL da JOJOVENDAS."

ROLLBACK_ON_EXIT=1
rollback_on_exit() {
  local status=$?
  if [[ "$ROLLBACK_ON_EXIT" == "1" ]]; then
    echo "Falha após copiar os arquivos. Restaurando o backup..." >&2
    cp -a "$BACKUP_DIR/server.js" "$TARGET_DIR/server.js" || true
    if [[ -f "$BACKUP_DIR/ppv-coverage.js" ]]; then
      cp -a "$BACKUP_DIR/ppv-coverage.js" "$TARGET_DIR/ppv-coverage.js" || true
    elif [[ -f "$TARGET_DIR/ppv-coverage.js" ]]; then
      rm -f "$TARGET_DIR/ppv-coverage.js" || true
    fi
    systemctl restart "$SERVICE_NAME" || true
  fi
  return "$status"
}
trap rollback_on_exit EXIT

install -m 0644 "$BUNDLE_DIR/server.js" "$TARGET_DIR/server.js"
install -m 0644 "$BUNDLE_DIR/ppv-coverage.js" "$TARGET_DIR/ppv-coverage.js"

echo "== Verificando sintaxe =="
(cd "$TARGET_DIR" && node --check server.js && node --check ppv-coverage.js)

echo "== Reiniciando $SERVICE_NAME =="
systemctl restart "$SERVICE_NAME"
systemctl is-active --quiet "$SERVICE_NAME" || fail "Serviço não ficou ativo."

PORT_VALUE="$(cd "$TARGET_DIR" && node -e "require('dotenv').config(); process.stdout.write(String(process.env.PORT || 3200))")"
[[ "$PORT_VALUE" =~ ^[0-9]+$ ]] || fail "PORT inválida no .env."
HEALTH_URL="http://127.0.0.1:$PORT_VALUE/api/ppv/health"
HEALTH_JSON="$(curl --silent --show-error --fail --max-time 15 "$HEALTH_URL")"
node -e "const x=JSON.parse(process.argv[1]); if(x.success!==true || x.migration!=='ready') process.exit(1)" "$HEALTH_JSON" || fail "Health check PPV não confirmou migration=ready."
ROLLBACK_ON_EXIT=0
trap - EXIT

echo
echo "INSTALAÇÃO CONCLUÍDA."
echo "Serviço: $SERVICE_NAME (ativo)"
echo "Health: $HEALTH_URL"
echo "Backup: $BACKUP_DIR"
echo "O arquivo .env e db.js não foram alterados."
