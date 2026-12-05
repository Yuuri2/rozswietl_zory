#!/usr/bin/env bash
# Wspólne zmienne Azure (docs/AZURE.md). Wczytywane przez setup.sh, deploy.sh, qr.sh; ręcznie: source infra/azure/env.sh
# Ustawienia (SUFFIX, LOC, PG, PG_SKU) zapisują się w ~/.rozswietl-azure (poza repo, bez sekretów), żeby nie podawać ich
# co sesję. Zmienna podana w komendzie (np. LOC=francecentral ./setup.sh) wygrywa z plikiem i nadpisuje go.
# Hasło bazy: ~/.rozswietl-pg (poza repo, chmod 600). Żaden skrypt go nie wypisuje.

azure_conf="$HOME/.rozswietl-azure"
conf_keys=(SUFFIX LOC PG PG_SKU VM_LOC)
if [[ -f "$azure_conf" ]]; then
  while IFS='=' read -r key value; do
    [[ " ${conf_keys[*]} " == *" $key "* && -z "${!key:-}" ]] && printf -v "$key" '%s' "$value"
  done < "$azure_conf"
fi
: "${SUFFIX:?Ustaw SUFFIX (raz, np. export SUFFIX=4821), potem uruchom ponownie}"
[[ "$SUFFIX" =~ ^[a-z0-9]{2,8}$ ]] || { echo "SUFFIX: 2–8 małych liter lub cyfr (jest: $SUFFIX)" >&2; exit 2; }

export SUFFIX
# Azure for Students dopuszcza tylko: spaincentral, francecentral, norwayeast, switzerlandnorth, germanywestcentral.
# Grupa zasobów rg-rozswietl-zory powstała w polandcentral (przed odkryciem polityki); zasoby mogą być w innym regionie.
# PostgreSQL Flexible: zablokowany w germanywestcentral, norwayeast, spaincentral; w francecentral create B1ms
# zwrócił SkuNotAvailable (check.sh, 2026-12-05). Pierwszy wybór: switzerlandnorth.
# B1ms (darmowa pula) dał SkuNotAvailable w francecentral i switzerlandnorth: B1ms jest zablokowany dla subskrypcji.
# B2ats_v2 (2 vCPU, 1 GiB) przechodzi w switzerlandnorth.
export LOC="${LOC:-switzerlandnorth}"
export PG_SKU="${PG_SKU:-Standard_B2ats_v2}"
# Wariant VM (infra/vm/, wybrany 2026-12-05): Standard_B2ats_v2 dostępny m.in. w francecentral i switzerlandnorth.
export VM_LOC="${VM_LOC:-francecentral}"
export RG=rg-rozswietl-zory
export ACR="acrrozswietl$SUFFIX"
# Nazwa serwera jest globalna; nieudane tworzenie potrafi ją zająć na jakiś czas, wtedy podaj PG=<inna-nazwa>.
export PG="${PG:-psql-rozswietl-$SUFFIX}"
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

# Zapisuje bieżące ustawienia (bez sekretów) do ~/.rozswietl-azure.
save_conf() {
  local key
  for key in "${conf_keys[@]}"; do printf '%s=%s\n' "$key" "${!key}"; done > "$azure_conf"
}
save_conf

# Przerywa, jeśli dosłowne hasło bazy jest w plikach śledzonych albo w katalogach budowy obrazu. Hasła nie wypisuje.
assert_no_secrets() {
  local root=$1
  if (cd "$root" && { git grep -qF -- "$PG_PASSWORD" || grep -rqF --exclude-dir=node_modules --exclude-dir=build \
      --exclude-dir=dist -- "$PG_PASSWORD" frontend backend contracts Dockerfile infra 2>/dev/null; }); then
    die "hasło bazy znalezione w plikach repo. Usuń je, zanim cokolwiek wyślesz"
  fi
}

step() { printf '\n==> %s\n' "$*"; }
die() { printf '\nBŁĄD: %s\n' "$*" >&2; exit 1; }

require_az() {
  command -v az >/dev/null || die "brak Azure CLI (az)"
  az account show >/dev/null 2>&1 || die "nie jesteś zalogowany: az login"
}

app_fqdn() {
  az containerapp show -g "$RG" -n "$APP" --query properties.configuration.ingress.fqdn -o tsv
}
