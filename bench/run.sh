#!/usr/bin/env bash
# Полный прогон измерений для одной версии: bench/run.sh <git-tag> [reps]
# Собирает версию во временном git worktree и пишет результаты в bench/results/<tag>/
set -euo pipefail
TAG="$1"; REPS="${2:-5}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WT="/tmp/fg-$TAG"; OUT="$ROOT/bench/results/$TAG"
rm -rf "$WT"; mkdir -p "$OUT"
git -C "$ROOT" worktree add -f "$WT" "$TAG" >/dev/null
ln -s "$ROOT/node_modules" "$WT/node_modules"
( cd "$WT" && npx vite build --outDir dist >/dev/null && npx vite build --mode profiling --outDir dist-profiling >/dev/null )
node "$ROOT/bench/bundle.mjs" "$WT/dist" "$OUT/bundle.json" > "$OUT/bundle.txt"
node "$ROOT/bench/lighthouse.mjs" "$WT/dist" "$OUT/lighthouse.json" "$OUT/lh-reports" 3 > /dev/null
node "$ROOT/bench/runtime.mjs" "$WT/dist-profiling" "$OUT/runtime.json" "$REPS" > /dev/null
git -C "$ROOT" worktree remove --force "$WT"
echo "done: $OUT"
