#!/usr/bin/env bash
# Pełna weryfikacja przed deployem: testy backendu i frontu → obraz Docker → kontener z bazą dev → curl.
# Wynik: „VERIFY OK” albo exit ≠ 0. Uruchamia kontenery: agent tylko za zgodą człowieka (AGENTS.md).
#   VERIFY_PATHS  ścieżki do sprawdzenia (domyślnie "/ /api/hexes"; przed A1 użyj VERIFY_PATHS=/)
#   VERIFY_PORT   port hosta dla kontenera (domyślnie 18080)
#   SKIP_TESTS=1  pomija testy (tylko obraz i curl)
# Docker bez grupy w sesji: sg docker -c ./scripts/verify.sh
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
paths="${VERIFY_PATHS:-/ /api/hexes}"
port="${VERIFY_PORT:-18080}"
image="rozswietl-zory:verify"
name="rz-verify-$$"
compose=(docker compose -f "$root/docker-compose.dev.yml")

step() { printf '\n==> %s\n' "$*"; }
cleanup() { docker rm -f "$name" >/dev/null 2>&1 || true; }
trap cleanup EXIT

if [[ "${SKIP_TESTS:-0}" != "1" ]]; then
  step "Testy backendu"
  (cd "$root/backend" && ./gradlew test)
  step "Testy i build frontendu"
  (cd "$root/frontend" && npx vitest run && npm run build)
fi

step "Baza dev (docker compose)"
"${compose[@]}" up -d --wait db

step "Obraz $image"
docker build -t "$image" "$root"

step "Kontener na porcie $port"
# Kontener łączy się z bazą dev (rz_main, dev rz/rz). Sieć hosta, bo baza nasłuchuje tylko na 127.0.0.1.
docker run -d --name "$name" --network host -e SERVER_PORT="$port" \
  -e SPRING_DATASOURCE_URL="jdbc:postgresql://localhost:5432/rz_main" \
  -e SPRING_DATASOURCE_USERNAME=rz -e SPRING_DATASOURCE_PASSWORD=rz \
  "$image" >/dev/null

ready=0
for _ in $(seq 1 60); do
  if curl -s -o /dev/null "http://localhost:$port/"; then ready=1; break; fi
  if [[ "$(docker inspect -f '{{.State.Running}}' "$name" 2>/dev/null)" != "true" ]]; then break; fi
  sleep 1
done
if [[ $ready -ne 1 ]]; then
  echo "Aplikacja nie wystartowała. Logi:"; docker logs --tail 80 "$name"; exit 1
fi

failed=0
for p in $paths; do
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:$port$p")
  printf '%s %s\n' "$code" "$p"
  if [[ "$code" == "404" && "$p" == /api/* ]]; then
    echo "    (404: endpoint jeszcze nie istnieje? /api/hexes powstaje w A1; wcześniej użyj VERIFY_PATHS=/)"
  fi
  [[ "$code" == "200" ]] || failed=1
done
if [[ $failed -ne 0 ]]; then
  echo "Nie wszystkie ścieżki zwróciły 200. Logi:"; docker logs --tail 40 "$name"; exit 1
fi

echo "VERIFY OK"
