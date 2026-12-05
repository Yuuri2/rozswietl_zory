#!/usr/bin/env bash
# Zmienne wariantu VM (docs/AZURE.md, „Wariant VM”). Bazuje na infra/azure/env.sh (SUFFIX, RG, hasło bazy, funkcje).
# Klucz SSH: ~/.ssh/rozswietl_vm (poza repo). Hasło bazy: ~/.rozswietl-pg; na VM tylko w /opt/rozswietl/.env (chmod 600).
here_vm=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=../azure/env.sh
source "$here_vm/../azure/env.sh"

export VM_NAME=vm-rozswietl
export VM_SIZE="${VM_SIZE:-Standard_B2ats_v2}"   # 2 vCPU, 1 GiB RAM (+2 GiB swap z cloud-init)
export VM_USER=rz
export VM_DNS="rozswietl-$SUFFIX"
export DOMAIN="$VM_DNS.$VM_LOC.cloudapp.azure.com"
export SSH_KEY="$HOME/.ssh/rozswietl_vm"
export REMOTE_DIR=/opt/rozswietl

vm_ssh() {
  ssh -i "$SSH_KEY" -o StrictHostKeyChecking=accept-new -o ConnectTimeout=15 "$VM_USER@$DOMAIN" "$@"
}

# Docker lokalnie: bezpośrednio albo przez `sg docker`, gdy grupa docker nie jest aktywna w sesji.
dk() {
  if docker info >/dev/null 2>&1; then docker "$@"
  else sg docker -c "docker $(printf '%q ' "$@")"
  fi
}
