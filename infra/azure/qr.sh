#!/usr/bin/env bash
# Kod QR z adresem aplikacji (krok 9 z docs/AZURE.md): w terminalu i jako PNG.
# Użycie: ./infra/azure/qr.sh [URL] [plik.png]
#   bez URL adres pobiera z Azure (wymaga az login); PNG domyślnie: ~/rozswietl-zory-qr.png (poza repo)
# Wymaga qrencode (Debian/Ubuntu: sudo apt install qrencode).
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)

url="${1:-}"
png="${2:-$HOME/rozswietl-zory-qr.png}"
if [[ -z "$url" ]]; then
  # shellcheck source=env.sh
  source "$here/env.sh"
  require_az
  url="https://$(app_fqdn)"
fi

echo "Adres: $url"
if ! command -v qrencode >/dev/null; then
  echo "Brak qrencode (sudo apt install qrencode). Wygeneruj kod QR z adresu powyżej dowolnym generatorem."
  exit 0
fi
qrencode -t ANSIUTF8 "$url"
qrencode -s 10 -m 2 -o "$png" "$url"
echo "PNG: $png"
