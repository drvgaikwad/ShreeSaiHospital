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
    (cd services/api && pytest -q)
    ;;
  web)
    cd apps/web
    corepack enable
    pnpm install
    pnpm build
    ;;
  android)
    cd apps/android
    if [ -x ./gradlew ]; then ./gradlew assembleDebug
    elif command -v gradle >/dev/null 2>&1; then gradle assembleDebug
    else echo "Gradle 8.13+ or a Gradle wrapper is required" >&2; exit 2; fi
    mkdir -p "$ROOT/dist"
    cp app/build/outputs/apk/debug/app-debug.apk "$ROOT/dist/IndiaPropertyIntelligence-debug.apk"
    ;;
  up) docker compose -f infra/docker-compose.yml up -d ;;
  down) docker compose -f infra/docker-compose.yml down ;;
  clean) rm -rf apps/web/.next apps/web/node_modules apps/android/.gradle apps/android/app/build .venv dist ;;
  all)
    "$0" backend
    "$0" web
    "$0" android
    ;;
  *) echo "Usage: ./build.sh [all|backend|web|android|up|down|clean]" >&2; exit 2 ;;
esac
