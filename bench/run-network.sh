#!/usr/bin/env bash
# bench/run-network.sh <tag> — загрузка при замедленной сети
set -euo pipefail
TAG="$1"; ROOT="$(cd "$(dirname "$0")/.." && pwd)"; WT="/tmp/fgn-$TAG"; OUT="$ROOT/bench/results/$TAG"
rm -rf "$WT"; git -C "$ROOT" worktree add -f "$WT" "$TAG" >/dev/null; ln -s "$ROOT/node_modules" "$WT/node_modules"
( cd "$WT" && npx vite build --outDir dist >/dev/null 2>&1 )
node "$ROOT/bench/network.mjs" "$WT/dist" "$OUT/network.json" 5
git -C "$ROOT" worktree remove --force "$WT"
