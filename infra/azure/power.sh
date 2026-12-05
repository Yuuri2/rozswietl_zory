#!/usr/bin/env bash
# Sterowanie kosztami (budżet 5–10 USD). Uruchamia CZŁOWIEK po `az login`.
# Użycie: ./infra/azure/power.sh <komenda>
#   status    repliki aplikacji i stan bazy
#   demo-on   min 1 replika: brak zimnego startu na prezentację/test w terenie (~0,3–0,5 USD/dobę ponad darmową pulę)
#   demo-off  min 0 replik: aplikacja śpi bez ruchu (zwykły tryb, ~0 USD)
#   pause     demo-off + zatrzymanie bazy (płacisz tylko za dysk); Azure sam uruchamia bazę po 7 dniach
#   resume    start bazy (ok. 1–3 min); aplikacja wstaje przy pierwszym wejściu
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=env.sh
source "$here/env.sh"
require_az

replicas() { az containerapp update -g "$RG" -n "$APP" --min-replicas "$1" --max-replicas 1 -o none; }

case "${1:-status}" in
  status)
    az containerapp show -g "$RG" -n "$APP" \
      --query '{minReplik:properties.template.scale.minReplicas, maxReplik:properties.template.scale.maxReplicas, obraz:properties.template.containers[0].image}' -o table
    az postgres flexible-server show -g "$RG" -n "$PG" --query '{baza:name, stan:state, sku:sku.name}' -o table ;;
  demo-on) replicas 1; echo "Demo ON: min 1 replika. Po demo: ./infra/azure/power.sh demo-off" ;;
  demo-off) replicas 0; echo "Demo OFF: min 0 replik (skalowanie do zera)" ;;
  pause)
    replicas 0
    az postgres flexible-server stop -g "$RG" -n "$PG" -o none
    echo "Pauza: aplikacja min 0, baza zatrzymana. Wznowienie: ./infra/azure/power.sh resume" ;;
  resume)
    az postgres flexible-server start -g "$RG" -n "$PG" -o none
    echo "Baza działa. Aplikacja wstanie przy pierwszym wejściu (~20–40 s)." ;;
  -h|--help) sed -n '2,9p' "$0" ;;
  *) die "nieznana komenda: $1 (status, demo-on, demo-off, pause, resume)" ;;
esac
