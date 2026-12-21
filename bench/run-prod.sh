#!/usr/bin/env bash
# Повторный прогон только «продовых» замеров (Lighthouse с холодным кэшем + mount на обычной сборке): bench/run-prod.sh <tag>
set -euo pipefail
TAG="$1"; ROOT="$(cd "$(dirname "$0")/.." && pwd)"; WT="/tmp/fgp-$TAG"; OUT="$ROOT/bench/results/$TAG"
rm -rf "$WT"; git -C "$ROOT" worktree add -f "$WT" "$TAG" >/dev/null; ln -s "$ROOT/node_modules" "$WT/node_modules"
( cd "$WT" && npx vite build --outDir dist >/dev/null 2>&1 )
node "$ROOT/bench/lighthouse.mjs" "$WT/dist" "$OUT/lighthouse.json" "$OUT/lh-reports" 5 >/dev/null
node "$ROOT/bench/breakdown.mjs" "$WT/dist" 5 > "$OUT/mount.json"
git -C "$ROOT" worktree remove --force "$WT"; echo "prod done: $TAG"
