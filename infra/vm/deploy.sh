#!/usr/bin/env bash
# Buduje obraz lokalnie z HEAD i wdraża go na VM (wariant VM). Uruchamia CZŁOWIEK. Bez ACR: obraz idzie przez SSH.
# Użycie: ./infra/vm/deploy.sh [--allow-dirty]
#   --allow-dirty  pozwala wdrożyć niezacommitowane zmiany (tag z sufiksem -dirty)
# Kroki: kontrola sekretów → docker build → docker save | ssh docker load → .env na VM (chmod 600) → compose up → curl 200.
# Wycofanie: ./infra/vm/vm.sh rollback <poprzedni-TAG>   (obrazy z ostatnich wdrożeń zostają na VM)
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

cd "$root"
tag=$(git rev-parse --short HEAD)
if [[ -n "$(git status --porcelain)" ]]; then
  [[ "$allow_dirty" == 1 ]] || die "niezacommitowane zmiany (git status). Zacommituj albo użyj --allow-dirty"
  tag="$tag-dirty-$(date +%H%M)"
fi

step "Kontrola sekretów (hasło bazy nie może trafić do obrazu ani repo)"
assert_no_secrets "$root"
echo "OK"

step "Budowanie obrazu $IMAGE:$tag lokalnie (testy frontu + build, ok. 3–6 min)"
dk build -t "$IMAGE:$tag" "$root"

step "Wysyłanie obrazu na VM ($DOMAIN)"
if docker info >/dev/null 2>&1; then
  docker save "$IMAGE:$tag" | gzip -1 | vm_ssh 'gunzip | docker load'
else
  sg docker -c "docker save $IMAGE:$tag" | gzip -1 | vm_ssh 'gunzip | docker load'
fi

step "Pliki compose i konfiguracja"
scp -q -i "$SSH_KEY" -o StrictHostKeyChecking=accept-new \
  "$here/docker-compose.yml" "$here/Caddyfile" "$VM_USER@$DOMAIN:$REMOTE_DIR/"
# Hasło idzie przez stdin SSH (nie w argumentach ani w logach); plik tylko dla właściciela.
printf 'POSTGRES_PASSWORD=%s\nDOMAIN=%s\nAPP_TAG=%s\n' "$PG_PASSWORD" "$DOMAIN" "$tag" \
  | vm_ssh "umask 077 && cat > $REMOTE_DIR/.env"

step "Uruchamianie (docker compose up)"
vm_ssh "cd $REMOTE_DIR && docker compose up -d --remove-orphans"
# Zostawia 3 ostatnie obrazy aplikacji (do wycofania), starsze usuwa.
vm_ssh "docker images $IMAGE --format '{{.CreatedAt}}|{{.Tag}}' | sort -r | tail -n +4 | cut -d'|' -f2 | xargs -r -I{} docker rmi $IMAGE:{} >/dev/null 2>&1 || true"

url="https://$DOMAIN"
step "Czekam na $url (start JVM, migracje Flyway, certyfikat HTTPS; do 5 min)"
ok=0
for ((i = 0; i < 60; i++)); do
  api=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$url/api/hexes" || true)
  front=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$url/" || true)
  if [[ "$api" == 200 && "$front" == 200 ]]; then ok=1; break; fi
  sleep 5
done
if [[ "$ok" != 1 ]]; then
  echo "Ostatnie kody: /api/hexes=$api /=$front. Logi:"
  vm_ssh "cd $REMOTE_DIR && docker compose ps && docker compose logs --tail 40 app caddy" || true
  die "aplikacja nie odpowiada 200"
fi
echo "200 /api/hexes"
echo "200 /"
step "DEPLOY OK: $tag → $url"
echo "Zapisz w docs/status/AZURE.md: TAG $tag, data $(date '+%Y-%m-%d %H:%M'). Kod QR: ./infra/vm/vm.sh qr"
