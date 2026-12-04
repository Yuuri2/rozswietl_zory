#!/usr/bin/env bash
# Tworzy katalogi gita dla sesji A, B, C (docs/PLAN.md, „Praca równoległa”): ../rz-X na branchu agent/X od main.
# Uruchamia człowiek po commicie [E0] na main. --dry-run tylko wypisuje, co zrobi.
set -euo pipefail

dry=0
[[ "${1:-}" == "--dry-run" ]] && dry=1

root=$(git -C "$(dirname "$0")/.." rev-parse --show-toplevel)
parent=$(dirname "$root")
base=main

run() {
  if [[ $dry -eq 1 ]]; then printf 'DRY: %s\n' "$*"; else "$@"; fi
}

for role in A B C; do
  dir="$parent/rz-$role"
  branch="agent/$role"
  if [[ -e "$dir" ]]; then
    echo "$role: $dir już istnieje — pomijam"
    continue
  fi
  if git -C "$root" show-ref --verify --quiet "refs/heads/$branch"; then
    run git -C "$root" worktree add "$dir" "$branch"
  else
    run git -C "$root" worktree add -b "$branch" "$dir" "$base"
  fi
  echo "$role: katalog $dir, branch $branch"
done

cat <<EOF

Dalej, w każdym katalogu:
  cd ../rz-<X>/frontend && npm ci          # zależności frontu (B, C)
  cd ../rz-<X> && OWNER=<X> claude          # start sesji z rolą (hook owner-only)
Prompt startowy: docs/PLAN.md, „Prompt startowy sesji”.
EOF
