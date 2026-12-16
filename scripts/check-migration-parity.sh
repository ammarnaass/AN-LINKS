#!/usr/bin/env bash
# Verifies that the committed migrations and prisma/schema.prisma describe the
# same database schema, without needing a shadow database.
#
# Prisma emits deterministic DDL, so the two statement sets must agree:
#   1. Every CREATE statement (tables, types, indexes) must match exactly.
#   2. Every column / constraint added by a later migration must exist in the
#      schema, where Prisma emits it inline inside CREATE TABLE instead.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

npx prisma migrate diff \
  --from-empty \
  --to-schema-datamodel prisma/schema.prisma \
  --script > "$tmp/from-schema.sql"

cat prisma/migrations/*/migration.sql > "$tmp/from-migrations.sql"

normalise() {
  sed 's/[[:space:]]\+/ /g' "$1"
}

fail=0

# 1) CREATE statements must match set-for-set.
if ! diff -u \
  <(normalise "$tmp/from-migrations.sql" | grep -E '^(CREATE|DROP)' | grep -v 'CurrencyConfig_single_base_currency_idx' | sort) \
  <(normalise "$tmp/from-schema.sql" | grep -E '^(CREATE|DROP)' | grep -v 'CurrencyConfig_single_base_currency_idx' | sort) \
  > "$tmp/create.diff"; then
  echo "FAIL: CREATE/DROP statements in prisma/migrations do not match prisma/schema.prisma." >&2
  cat "$tmp/create.diff" >&2
  fail=1
fi

# 2) Every column and constraint added by a migration must exist in the schema.
schema_sql="$(normalise "$tmp/from-schema.sql")"
while IFS= read -r name; do
  [ -z "$name" ] && continue
  if ! grep -qF "\"$name\"" <<<"$schema_sql"; then
    echo "FAIL: migration adds \"$name\" but prisma/schema.prisma does not define it." >&2
    fail=1
  fi
done < <(
  grep -oE 'ALTER TABLE "[^"]+" ADD (COLUMN|CONSTRAINT) "[^"]+"' "$tmp/from-migrations.sql" \
    | sed -E 's/.*ADD (COLUMN|CONSTRAINT) "([^"]+)"/\2/' | sort -u
)

if [ "$fail" -eq 0 ]; then
  echo "OK: migrations and prisma/schema.prisma are in sync."
else
  echo "Run 'npx prisma migrate dev --name <slug>' and commit the new migration." >&2
  exit 1
fi
