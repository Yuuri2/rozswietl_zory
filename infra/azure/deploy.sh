#!/usr/bin/env bash
# Buduje obraz w ACR z bieżącego commita i wdraża go: kroki 7–8 z docs/AZURE.md. Uruchamia CZŁOWIEK po `az login`.
# Użycie: ./infra/azure/deploy.sh [--allow-dirty]
#   --allow-dirty  pozwala wdrożyć niezacommitowane zmiany (tag dostaje sufiks -dirty)
# Przed deployem na main wszystkie testy muszą być zielone (scripts/verify.sh). Flyway migruje bazę przy starcie.
# Wycofanie: az containerapp update -g rg-rozswietl-zory -n ca-rozswietl-zory --image <ACR>.azurecr.io/rozswietl-zory:<poprzedni-TAG>
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
# shellcheck source=env.sh
source "$here/env.sh"

allow_dirty=0
for arg in "$@"; do
  case "$arg" in
    --allow-dirty) allow_dirty=1 ;;
    -h|--help) sed -n '2,6p' "$0"; exit 0 ;;
    *) die "nieznana opcja: $arg (--allow-dirty)" ;;
  esac
done

require_az
cd "$root"
tag=$(git rev-parse --short HEAD)
if [[ -n "$(git status --porcelain)" ]]; then
  [[ "$allow_dirty" == 1 ]] || die "niezacommitowane zmiany (git status). Zacommituj albo użyj --allow-dirty"
  tag="$tag-dirty-$(date +%H%M)"
fi
image_ref="$ACR.azurecr.io/$IMAGE:$tag"

step "Kontrola sekretów w kontekście budowy (hasło bazy nie może trafić do obrazu ani repo)"
# Szuka dosłownego hasła z ~/.rozswietl-pg w plikach śledzonych i w katalogach wysyłanych do ACR. Hasła nie wypisuje.
if git grep -qF -- "$PG_PASSWORD" || grep -rqF --exclude-dir=node_modules --exclude-dir=build --exclude-dir=dist \
    -- "$PG_PASSWORD" frontend backend contracts Dockerfile 2>/dev/null; then
  die "hasło bazy znalezione w plikach repo. Usuń je, zanim cokolwiek wyślesz"
fi
echo "OK"

step "Budowanie obrazu $IMAGE:$tag w ACR (testy frontu + build, ok. 5–8 min)"
az acr build -r "$ACR" -t "$IMAGE:$tag" -t "$IMAGE:latest" "$root"

step "Wdrażanie $image_ref"
az containerapp update -g "$RG" -n "$APP" --image "$image_ref" -o none
az containerapp ingress update -g "$RG" -n "$APP" --target-port 8080 -o none

fqdn=$(app_fqdn)
url="https://$fqdn"
step "Czekam na $url (do 5 min: start JVM i migracje Flyway)"
ok=0
for ((i = 0; i < 60; i++)); do
  api=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$url/api/hexes" || true)
  front=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$url/" || true)
  if [[ "$api" == 200 && "$front" == 200 ]]; then ok=1; break; fi
  sleep 5
done
if [[ "$ok" != 1 ]]; then
  echo "Ostatnie kody: /api/hexes=$api /=$front. Logi:"
  az containerapp logs show -g "$RG" -n "$APP" --tail 60 || true
  die "aplikacja nie odpowiada 200"
fi

echo "200 /api/hexes"
echo "200 /"
step "DEPLOY OK: $tag → $url"
echo "Zapisz w docs/status/AZURE.md: TAG $tag, data $(date '+%Y-%m-%d %H:%M'). Kod QR: ./infra/azure/qr.sh"
