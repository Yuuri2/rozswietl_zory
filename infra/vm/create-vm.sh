#!/usr/bin/env bash
# Tworzy VM z Dockerem (wariant VM, docs/AZURE.md). Uruchamia CZŁOWIEK po `az login`. Idempotentny.
# Użycie: ./infra/vm/create-vm.sh        (region: VM_LOC, domyślnie francecentral; zapamiętywany w ~/.rozswietl-azure)
# Tworzy: VM Standard_B2ats_v2 (Ubuntu 24.04, dysk StandardSSD 32 GB), publiczne IP z nazwą DNS, porty 22/80/443.
# Logowanie tylko kluczem SSH (~/.ssh/rozswietl_vm, generowany raz, poza repo); hasło SSH wyłączone.
# Potem: ./infra/vm/deploy.sh
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=env.sh
source "$here/env.sh"
require_az

step "Klucz SSH $SSH_KEY"
if [[ -f "$SSH_KEY" ]]; then echo "jest"
else ssh-keygen -t ed25519 -N "" -C "rozswietl-vm" -f "$SSH_KEY" -q && echo "utworzony (zachowaj kopię: bez niego nie wejdziesz na VM)"
fi

step "Grupa zasobów $RG"
if az group show -n "$RG" >/dev/null 2>&1; then echo "jest"; else az group create -n "$RG" -l "$VM_LOC" -o none; fi

step "VM $VM_NAME ($VM_SIZE, $VM_LOC) — ok. 2–4 min"
if az vm show -g "$RG" -n "$VM_NAME" >/dev/null 2>&1; then
  echo "jest"
else
  init=$(mktemp)
  trap 'rm -f "$init"' EXIT
  sed "s/__VM_USER__/$VM_USER/g" "$here/cloud-init.yaml" > "$init"
  az vm create -g "$RG" -n "$VM_NAME" -l "$VM_LOC" \
    --image Ubuntu2404 --size "$VM_SIZE" \
    --admin-username "$VM_USER" --authentication-type ssh --ssh-key-values "$SSH_KEY.pub" \
    --storage-sku StandardSSD_LRS --os-disk-size-gb 32 \
    --os-disk-delete-option Delete --nic-delete-option Delete \
    --public-ip-sku Standard --public-ip-address-dns-name "$VM_DNS" \
    --nsg-rule SSH --custom-data "$init" -o none \
    || echo "az vm create zwrócił błąd; sprawdzam, czy VM mimo to powstała (bywa chwilowe ResourceNotFound)"
  for ((i = 0; i < 12; i++)); do az vm show -g "$RG" -n "$VM_NAME" >/dev/null 2>&1 && break; sleep 10; done
  az vm show -g "$RG" -n "$VM_NAME" >/dev/null 2>&1 || die "VM nie powstała (wyżej błąd z az vm create)"
fi

step "Porty 80 i 443 (HTTP → HTTPS, Caddy)"
az vm open-port -g "$RG" -n "$VM_NAME" --port 80,443 --priority 1010 -o none

step "Czekam na cloud-init (Docker, swap) — ok. 2–5 min"
for ((i = 0; i < 30; i++)); do vm_ssh true 2>/dev/null && break; sleep 10; done
vm_ssh 'cloud-init status --wait >/dev/null; docker --version; docker compose version; free -h | grep -i swap'

step "GOTOWE: VM"
echo "Adres: https://$DOMAIN   (wpisz do docs/status/AZURE.md)"
echo "SSH:   ./infra/vm/vm.sh ssh"
echo "Dalej: ./infra/vm/deploy.sh"
