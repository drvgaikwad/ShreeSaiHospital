#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
target="${1:-all}"
case "$target" in
  backend)
    python3 -m venv .venv
    . .venv/bin/activate
    pip install -r services/api/requirements.txt
    PYTHONPATH=services/api pytest -q services/api/tests
    ;;
  web)
    cd apps/web
    corepack enable
    pnpm install --no-frozen-lockfile
    pnpm build
    ;;
  android)
    cd apps/android
    gradle assembleDebug
    mkdir -p "$ROOT/dist"
    cp app/build/outputs/apk/debug/app-debug.apk "$ROOT/dist/IndiaPropertyIntelligence-debug.apk"
    ;;
  up) docker compose -f infra/docker-compose.yml up -d ;;
  down) docker compose -f infra/docker-compose.yml down ;;
  clean) rm -rf apps/web/.next apps/web/node_modules apps/android/.gradle apps/android/app/build .venv dist ;;
  all) "$0" backend; "$0" web; "$0" android ;;
  *) echo "Usage: ./build.sh [all|backend|web|android|up|down|clean]" >&2; exit 2 ;;
esac
