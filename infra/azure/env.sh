#!/usr/bin/env bash
# Wspólne zmienne Azure (docs/AZURE.md). Wczytywane przez setup.sh, deploy.sh, qr.sh; ręcznie: source infra/azure/env.sh
# SUFFIX (4 cyfry, wymyślony raz) zapisuje się w ~/.rozswietl-azure, żeby nie podawać go co sesję.
# Hasło bazy: ~/.rozswietl-pg (poza repo, chmod 600). Żaden skrypt go nie wypisuje.

azure_conf="$HOME/.rozswietl-azure"
if [[ -z "${SUFFIX:-}" && -f "$azure_conf" ]]; then
  # shellcheck disable=SC1090
  source "$azure_conf"
fi
: "${SUFFIX:?Ustaw SUFFIX (raz, np. export SUFFIX=4821), potem uruchom ponownie}"
[[ "$SUFFIX" =~ ^[a-z0-9]{2,8}$ ]] || { echo "SUFFIX: 2–8 małych liter lub cyfr (jest: $SUFFIX)" >&2; exit 2; }
[[ -f "$azure_conf" ]] || printf 'SUFFIX=%s\n' "$SUFFIX" > "$azure_conf"

export SUFFIX
export LOC="${LOC:-polandcentral}"
export RG=rg-rozswietl-zory
export ACR="acrrozswietl$SUFFIX"
export PG="psql-rozswietl-$SUFFIX"
export PG_DB=rozswietl
export CAE=cae-rozswietl-zory
export APP=ca-rozswietl-zory
export PG_USER=rzadmin
export IMAGE=rozswietl-zory

# Hasło bazy: generowane raz, nigdy w repo ani na ekranie.
pg_password_file="$HOME/.rozswietl-pg"
if [[ ! -f "$pg_password_file" ]]; then
  (umask 077 && openssl rand -base64 24 | tr -d '/+=' > "$pg_password_file")
fi
PG_PASSWORD=$(cat "$pg_password_file")
export PG_PASSWORD

step() { printf '\n==> %s\n' "$*"; }
die() { printf '\nBŁĄD: %s\n' "$*" >&2; exit 1; }

require_az() {
  command -v az >/dev/null || die "brak Azure CLI (az)"
  az account show >/dev/null 2>&1 || die "nie jesteś zalogowany: az login"
}

app_fqdn() {
  az containerapp show -g "$RG" -n "$APP" --query properties.configuration.ingress.fqdn -o tsv
}
