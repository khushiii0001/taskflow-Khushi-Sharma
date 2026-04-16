#!/usr/bin/env bash
# Terminal 2 — UI on :5173 (proxies /api → http://127.0.0.1:8080).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT}/frontend"

if [[ ! -d node_modules ]]; then
  npm install
fi

exec npm run dev
