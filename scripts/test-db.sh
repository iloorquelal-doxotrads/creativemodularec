#!/usr/bin/env bash
# Prueba las migraciones de Supabase en un PostgreSQL temporal (sin Docker).
# Requiere PostgreSQL instalado (initdb, pg_ctl, psql). Lo usa la integración
# continua de GitHub; en tu computadora es opcional.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN="${PGBIN:-$(dirname "$(command -v pg_ctl 2>/dev/null || ls -d /usr/lib/postgresql/*/bin/pg_ctl | tail -1)")}"
TMP="$(mktemp -d)"
PORT="${PGPORT_TEST:-54329}"
RUN_AS=()
if [ "$(id -u)" = "0" ]; then
  # PostgreSQL no se ejecuta como root
  id -u postgres >/dev/null 2>&1 || useradd -r postgres
  chown -R postgres "$TMP"
  RUN_AS=(runuser -u postgres --)
fi

cleanup() { "${RUN_AS[@]}" "$PGBIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"; }
trap cleanup EXIT

"${RUN_AS[@]}" "$PGBIN/initdb" -D "$TMP/data" -U postgres -A trust >/dev/null
"${RUN_AS[@]}" "$PGBIN/pg_ctl" -D "$TMP/data" -o "-p $PORT -k $TMP -c listen_addresses=''" -l "$TMP/log" -w start >/dev/null

PSQL=("$PGBIN/psql" -h "$TMP" -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -f "$ROOT/tests/db/local-stubs.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "Aplicando migración: $(basename "$f")"
  "${PSQL[@]}" -f "$f"
done
for f in "$ROOT"/tests/db/*.test.sql; do
  echo "Ejecutando prueba: $(basename "$f")"
  "${PSQL[@]}" -f "$f"
done
echo "Base de datos: todas las pruebas pasaron."
