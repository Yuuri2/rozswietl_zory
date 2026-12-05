#!/usr/bin/env bash
# Jednorazowo: klucz SSH dla GitHub Actions (deploy z workflowu .github/workflows/deploy.yml). Uruchamia CZŁOWIEK.
# Użycie: ./infra/vm/setup-deploy-key.sh
# Tworzy ~/.ssh/rozswietl_deploy (poza repo), wgrywa deploy-hook.sh na VM i dodaje klucz do authorized_keys
# z ograniczeniem `command=…,restrict` (bez powłoki i tuneli). Na końcu mówi, jakie 3 sekrety dodać w GitHub.
# Klucza prywatnego nie wypisuje. Hasło bazy zostaje tylko na VM (.env) — GitHub go nie dostaje.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=env.sh
source "$here/env.sh"

ci_key="$HOME/.ssh/rozswietl_deploy"
step "Klucz CI $ci_key"
if [[ -f "$ci_key" ]]; then echo "jest"; else ssh-keygen -t ed25519 -N "" -C "rozswietl-ci" -f "$ci_key" -q && echo "utworzony"; fi
pub=$(cat "$ci_key.pub")
line="command=\"$REMOTE_DIR/deploy-hook.sh\",restrict $pub"

step "Hook na VM ($DOMAIN)"
scp -q -i "$SSH_KEY" -o StrictHostKeyChecking=accept-new "$here/deploy-hook.sh" "$VM_USER@$DOMAIN:$REMOTE_DIR/deploy-hook.sh"
vm_ssh "chmod 755 $REMOTE_DIR/deploy-hook.sh"
# Idempotentnie: najpierw usuwa stary wpis tego klucza, potem dopisuje aktualny.
key_body=$(cut -d' ' -f2 <<<"$pub")
vm_ssh "touch ~/.ssh/authorized_keys && grep -vF '$key_body' ~/.ssh/authorized_keys > ~/.ssh/ak.tmp; echo '$line' >> ~/.ssh/ak.tmp && mv ~/.ssh/ak.tmp ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"
echo "klucz CI dodany z ograniczeniem restrict"

step "Test klucza CI (status; powłoka ma być zablokowana)"
ci_ssh() { ssh -i "$ci_key" -o StrictHostKeyChecking=accept-new -o IdentitiesOnly=yes "$VM_USER@$DOMAIN" "$@"; }
ci_ssh status
if ci_ssh 'id' >/dev/null 2>&1; then die "klucz CI wykonał dowolną komendę — ograniczenie nie działa"; fi
echo "OK: dowolne komendy odrzucone"

known=$(ssh-keyscan -t ed25519 "$DOMAIN" 2>/dev/null)
step "Dodaj sekrety w GitHub: Settings → Environments → New environment „production” → Environment secrets"
cat <<INFO
  VM_HOST         $DOMAIN
  VM_KNOWN_HOSTS  $known
  VM_SSH_KEY      zawartość pliku $ci_key (cały, z liniami BEGIN/END)
                  skopiuj do schowka: xclip -sel clip < $ci_key   (albo: wl-copy < $ci_key)
                  i wyczyść schowek po wklejeniu. Nie wklejaj klucza nigdzie indziej.
Potem: Actions → Deploy → Run workflow.
INFO
