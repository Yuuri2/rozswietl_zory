#!/usr/bin/env bash
# Obsługa VM (wariant VM). Uruchamia CZŁOWIEK.
# Użycie: ./infra/vm/vm.sh <komenda>
#   status           stan VM (az) i kontenerów (ssh)
#   ssh              konsola na VM
#   logs [usługa]    ostatnie 100 linii logów (app, db, caddy; domyślnie app)
#   backup           zrzut bazy do ~/rozswietl-backup-<data>.sql.gz (poza repo)
#   rollback <TAG>   powrót do wcześniejszego obrazu (docker images rozswietl-zory na VM)
#   qr               kod QR z adresem aplikacji
#   stop | start     zatrzymanie (deallocate: bez opłaty za CPU, IP i dysk dalej płatne) / start VM
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=env.sh
source "$here/env.sh"

cmd="${1:-status}"
case "$cmd" in
  status)
    require_az
    az vm show -d -g "$RG" -n "$VM_NAME" --query '{vm:name, stan:powerState, rozmiar:hardwareProfile.vmSize, ip:publicIps, dns:fqdns}' -o table
    vm_ssh "cd $REMOTE_DIR && docker compose ps && free -h" ;;
  ssh) vm_ssh ;;
  logs) vm_ssh "cd $REMOTE_DIR && docker compose logs --tail 100 ${2:-app}" ;;
  backup)
    out="$HOME/rozswietl-backup-$(date +%Y%m%d-%H%M).sql.gz"
    # umask 077: plik kopii od początku tylko dla właściciela (nicki, skróty tokenów).
    (umask 077 && vm_ssh "cd $REMOTE_DIR && docker compose exec -T db pg_dump -U rz -d rozswietl" | gzip > "$out")
    echo "Kopia: $out ($(du -h "$out" | cut -f1))" ;;
  rollback)
    tag="${2:?podaj TAG: ./infra/vm/vm.sh rollback <TAG>}"
    vm_ssh "cd $REMOTE_DIR && docker image inspect $IMAGE:$tag >/dev/null && sed -i 's/^APP_TAG=.*/APP_TAG=$tag/' .env && docker compose up -d"
    echo "Aplikacja na $tag" ;;
  qr) "$here/../azure/qr.sh" "https://$DOMAIN" ;;
  stop) require_az; az vm deallocate -g "$RG" -n "$VM_NAME" -o none; echo "VM zatrzymana (deallocated)" ;;
  start) require_az; az vm start -g "$RG" -n "$VM_NAME" -o none; echo "VM działa: https://$DOMAIN" ;;
  -h|--help) sed -n '2,11p' "$0" ;;
  *) die "nieznana komenda: $cmd (status, ssh, logs, backup, rollback, qr, stop, start)" ;;
esac
