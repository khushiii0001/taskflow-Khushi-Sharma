#!/usr/bin/env bash
# Terminal 1 — API on :8080 (Homebrew PostgreSQL 16 on Mac).
set -euo pipefail

export PATH="/opt/homebrew/opt/postgresql@16/bin:/usr/local/opt/postgresql@16/bin:${PATH}"

brew services start postgresql@16 &>/dev/null || true

ready=0
for _ in 1 2 3 4 5 6 7 8 9 10; do
  if pg_isready -h localhost -p 5432 -q 2>/dev/null; then
    ready=1
    break
  fi
  sleep 1
done

if [[ "${ready}" -ne 1 ]]; then
  echo "ERROR: PostgreSQL did not become ready after 10 attempts (localhost:5432)." >&2
  echo "Run: brew services start postgresql@16" >&2
  echo "Then verify: pg_isready -h localhost -p 5432" >&2
  exit 1
fi

createdb taskflow 2>/dev/null || true

export DATABASE_URL="postgres://$(whoami)@localhost:5432/taskflow?sslmode=disable"
export JWT_SECRET="dev-secret-change-in-production"
export PORT="8080"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT}/backend"
exec npm start
