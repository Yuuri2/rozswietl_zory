#!/usr/bin/env bash
# Test hooka .claude/hooks/owner-only.sh na pliku OWNERS. Wynik: „OWNER HOOK OK” albo lista błędów i exit 1.
set -u
root=$(cd "$(dirname "$0")/.." && pwd)
hook="$root/.claude/hooks/owner-only.sh"
fails=0

# check <OWNER albo -> <narzędzie> <ścieżka względna> <oczekiwany exit: 0|2>
check() {
  local role="$1" tool="$2" rel="$3" want="$4" got
  local json
  json=$(jq -n --arg t "$tool" --arg f "$root/$rel" --arg c "$root" '{tool_name: $t, tool_input: {file_path: $f}, cwd: $c}')
  if [[ "$role" == "-" ]]; then
    printf '%s' "$json" | env -u OWNER CLAUDE_PROJECT_DIR="$root" "$hook" 2>/dev/null; got=$?
  else
    printf '%s' "$json" | OWNER="$role" CLAUDE_PROJECT_DIR="$root" "$hook" 2>/dev/null; got=$?
  fi
  if [[ "$got" == "$want" ]]; then
    printf 'ok    OWNER=%-2s %-6s %-60s → %s\n' "$role" "$tool" "$rel" "$got"
  else
    printf 'FAIL  OWNER=%-2s %-6s %-60s → %s (oczekiwano %s)\n' "$role" "$tool" "$rel" "$got" "$want"
    fails=$((fails + 1))
  fi
}

J=backend/src/main/java/hackathon/ksse/cmbtb
T=backend/src/test/java/hackathon/ksse/cmbtb

# Kryterium z PLAN: OWNER=B + zapis backend/x → blokada
check B Write backend/x 2
check B Edit  frontend/src/map/GameMap.tsx 0
check B Write frontend/src/state/game.ts 0
check B Write frontend/src/ui/hex/HexPanel.tsx 2
check B Write frontend/src/contracts/types.ts 2
check B Write frontend/package.json 2
check B Write docs/status/B.md 0
check B Write docs/status/A.md 2
check B Write docs/requests/B-do-C-01.md 0

check A Write $J/visit/VisitController.java 0
check A Write $T/visit/VisitTest.java 0
check A Write backend/src/main/resources/db/migration/V1_101__visits.sql 0
check A Write tools/build-hexes.mjs 0
check A Write $J/guild/GuildController.java 2
check A Write $T/ranking/RankingTest.java 2
check A Write backend/src/main/resources/db/migration/V1__schema.sql 2
check A Write backend/src/main/resources/db/migration/V1_201__guilds.sql 2
check A Write $J/contract/Me.java 2
check A Write frontend/src/api/index.ts 2

check C Write $J/guild/GuildController.java 0
check C Write $T/guild/GuildTest.java 0
check C Write $J/ranking/RankingService.java 0
check C Write backend/src/main/resources/db/migration/V1_201__guilds.sql 0
check C Write frontend/src/ui/guild/GuildView.tsx 0
check C Write frontend/vite.config.ts 0
check C Write frontend/src/App.tsx 0
check C Write e2e/game.spec.ts 0
check C Write $J/visit/VisitController.java 2
check C Write frontend/src/map/GameMap.tsx 2
check C Write frontend/src/contracts/game.ts 2
check C Write OWNERS 2
check C Write .claude/settings.json 2

# Sesja główna (bez OWNER) i narzędzia tylko do odczytu
check - Write backend/x 0
check B Read  backend/x 0

if [[ $fails -eq 0 ]]; then
  echo "OWNER HOOK OK"
else
  echo "OWNER HOOK FAIL: $fails"
  exit 1
fi
