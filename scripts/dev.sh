#!/usr/bin/env bash
# Jedna komenda do ręcznych testów w przeglądarce: baza dev → backend (8080) → frontend (5173).
# Użycie: ./scripts/dev.sh [--smoke] [--open]
#   --smoke  po starcie uruchamia scripts/smoke-api.sh (test API, tworzy 2 graczy testowych)
#   --open   otwiera http://localhost:5173 w domyślnej przeglądarce
# Ctrl+C zatrzymuje backend i frontend. Baza dev zostaje (stop: docker compose -f docker-compose.dev.yml down).
# Działający już backend na 8080 albo front na 5173 jest używany ponownie i nie jest zatrzymywany.
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
logs="${TMPDIR:-/tmp}/rozswietl-zory-dev"
backend_url="http://localhost:8080"
front_url="http://localhost:5173"
smoke=0
open=0
for arg in "$@"; do
  case "$arg" in
    --smoke) smoke=1 ;;
    --open) open=1 ;;
    -h|--help) sed -n '2,7p' "$0"; exit 0 ;;
    *) echo "Nieznana opcja: $arg (--smoke, --open)"; exit 2 ;;
  esac
done

step() { printf '\n==> %s\n' "$*"; }
die() { printf '\nBŁĄD: %s\n' "$*" >&2; exit 1; }
port_busy() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }
http_code() { curl -s -o /dev/null -w '%{http_code}' --max-time 3 "$1" || true; }

pids=()
cleanup() {
  trap - EXIT INT TERM
  if [[ ${#pids[@]} -gt 0 ]]; then
    step "Zatrzymuję backend i frontend"
    for pid in "${pids[@]}"; do kill -TERM -- "-$pid" 2>/dev/null || true; done
    sleep 2
    for pid in "${pids[@]}"; do kill -KILL -- "-$pid" 2>/dev/null || true; done
  fi
  echo "Baza dev działa dalej. Stop: docker compose -f docker-compose.dev.yml down"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

# wait_for URL NAZWA PID LOG SEKUNDY
wait_for() {
  local url=$1 name=$2 pid=$3 log=$4 limit=$5
  for ((i = 0; i < limit; i++)); do
    [[ "$(http_code "$url")" == "200" ]] && { echo "$name gotowy (${i} s)"; return 0; }
    kill -0 "$pid" 2>/dev/null || { tail -40 "$log"; die "$name nie wystartował (log: $log)"; }
    sleep 1
  done
  tail -40 "$log"; die "$name nie odpowiada po $limit s (log: $log)"
}

step "Sprawdzam narzędzia"
for cmd in docker curl node npx; do command -v "$cmd" >/dev/null || die "brak komendy: $cmd"; done
if docker info >/dev/null 2>&1; then
  docker_cmd=(docker)
elif command -v sg >/dev/null && sg docker -c "docker info" >/dev/null 2>&1; then
  docker_cmd=(sg docker -c)
  echo "Docker przez 'sg docker' (grupa docker nieaktywna w tej sesji)"
else
  die "Docker nie działa (docker info). Uruchom Dockera albo dodaj się do grupy docker."
fi
node_major=$(node -p 'process.versions.node.split(".")[0]')
[[ "$node_major" -ge 22 ]] || die "potrzebny Node 22+, jest $(node -v)"
mkdir -p "$logs"

step "Baza dev (PostgreSQL, docker compose)"
if [[ "${docker_cmd[0]}" == "sg" ]]; then
  sg docker -c "docker compose -f '$root/docker-compose.dev.yml' up -d --wait db"
else
  docker compose -f "$root/docker-compose.dev.yml" up -d --wait db
fi

step "Backend $backend_url"
if port_busy 8080; then
  [[ "$(http_code "$backend_url/api/hexes")" == "200" ]] || die "port 8080 zajęty przez coś innego niż backend gry"
  echo "Backend już działa: używam go (nie zatrzymam go przy wyjściu)"
else
  echo "Start: ./gradlew bootRun (pierwszy raz do ~2 min), log: $logs/backend.log"
  (cd "$root/backend" && exec setsid ./gradlew --no-daemon --console=plain bootRun) >"$logs/backend.log" 2>&1 &
  pids+=($!)
  wait_for "$backend_url/api/hexes" "Backend" "$!" "$logs/backend.log" 240
fi

step "Frontend $front_url"
if port_busy 5173; then
  [[ "$(http_code "$front_url/")" == "200" ]] || die "port 5173 zajęty przez coś innego niż front"
  echo "Front już działa: używam go (nie zatrzymam go przy wyjściu)"
else
  if [[ ! -d "$root/frontend/node_modules" ]]; then
    echo "Instaluję zależności (npm ci)"
    (cd "$root/frontend" && npm ci)
  fi
  (cd "$root/frontend" && exec setsid npx vite --port 5173 --strictPort) >"$logs/frontend.log" 2>&1 &
  pids+=($!)
  wait_for "$front_url/" "Frontend" "$!" "$logs/frontend.log" 60
fi
[[ "$(http_code "$front_url/api/hexes")" == "200" ]] || die "proxy /api z frontu do backendu nie działa"

if [[ $smoke -eq 1 ]]; then
  step "Test API (smoke-api.sh)"
  "$root/scripts/smoke-api.sh" "$backend_url" | tail -3 || echo "UWAGA: smoke-api.sh zgłosił błędy (wyżej)"
fi

if [[ $open -eq 1 ]]; then
  command -v xdg-open >/dev/null && xdg-open "$front_url" >/dev/null 2>&1 &
fi

cat <<EOF

========================================================================
  GOTOWE: otwórz $front_url
  API: $backend_url/api   Logi: $logs/{backend,frontend}.log

  Pozycja GPS w Firefoksie (about:config, szczegóły: docs/TESTOWANIE.md):
    geo.provider.testing = true
    geo.provider.use_geoclue = false        (Linux)
    geo.provider.network.url =
      data:application/json,{"location":{"lat":50.0430,"lng":18.7050},"accuracy":20}
    zmiana pozycji: edytuj lat/lng i odśwież stronę (F5)
    heks Żorka nr 3: "lat":50.0466,"lng":18.6995

  Drugi gracz: okno prywatne (Ctrl+Shift+P) albo inny profil.
  Ctrl+C: zatrzymuje backend i frontend.
========================================================================
EOF

# Czekamy, aż któryś z uruchomionych procesów padnie albo przyjdzie Ctrl+C.
if [[ ${#pids[@]} -gt 0 ]]; then
  wait -n "${pids[@]}" || true
  echo "Jeden z procesów się zakończył. Ostatnie linie logów:"
  tail -5 "$logs/backend.log" "$logs/frontend.log" 2>/dev/null || true
else
  echo "Nic nie uruchomiłem (wszystko już działało). Kończę."
fi
