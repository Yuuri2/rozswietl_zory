#!/usr/bin/env bash
# Tworzy infrastrukturę Azure: kroki 0–6 z docs/AZURE.md. Uruchamia CZŁOWIEK po `az login` (agent nie uruchamia az).
# Idempotentny: istniejące zasoby są pomijane, więc po błędzie można uruchomić go ponownie.
# Użycie: export SUFFIX=4821 (tylko za pierwszym razem); ./infra/azure/setup.sh
# Potem: ./infra/azure/deploy.sh (pierwszy prawdziwy obraz).
# Tryb oszczędny (budżet 5–10 USD): baza B1ms + 32 GB (darmowa pula 750 h/mies. na kontach studenckich/free),
# aplikacja skalowana do zera (min 0, mieści się w darmowej puli Container Apps), bez Log Analytics.
# Na czas demo: ./infra/azure/power.sh demo-on (bez zimnego startu), potem power.sh demo-off.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=env.sh
source "$here/env.sh"
require_az

exists() { "$@" >/dev/null 2>&1; }

step "0. Subskrypcja, rozszerzenie containerapp, dostawcy zasobów"
az account show --query '{subskrypcja:name, id:id}' -o table
az extension add --name containerapp --upgrade --only-show-errors
for p in Microsoft.App Microsoft.OperationalInsights Microsoft.DBforPostgreSQL Microsoft.ContainerRegistry; do
  az provider register --namespace "$p" --wait --only-show-errors
done

step "1. Grupa zasobów $RG ($LOC)"
if exists az group show -n "$RG"; then echo "jest"; else az group create -n "$RG" -l "$LOC" -o none; fi

step "2. PostgreSQL $PG ($PG_SKU, $LOC; pierwsze utworzenie trwa 5–10 min)"
if exists az postgres flexible-server show -g "$RG" -n "$PG"; then
  echo "jest"
else
  az postgres flexible-server create -g "$RG" -n "$PG" -l "$LOC" \
    --tier Burstable --sku-name "$PG_SKU" --storage-size 32 --version 16 \
    --zonal-resiliency Disabled --geo-redundant-backup Disabled --backup-retention 7 \
    --admin-user "$PG_USER" --admin-password "$PG_PASSWORD" \
    --public-access 0.0.0.0 --yes -o none \
    || die "baza nie powstała. SkuNotAvailable: inny rozmiar (PG_SKU=...); 'name is already used': inna nazwa (PG=psql-rz-$SUFFIX-2)"
fi
if exists az postgres flexible-server db show -g "$RG" -s "$PG" -d "$PG_DB"; then
  echo "baza $PG_DB jest"
else
  az postgres flexible-server db create -g "$RG" -s "$PG" -d "$PG_DB" -o none
fi

step "3. Rejestr obrazów $ACR"
if exists az acr show -n "$ACR"; then echo "jest"; else az acr create -g "$RG" -n "$ACR" -l "$LOC" --sku Basic -o none; fi

step "4. Środowisko Container Apps $CAE"
if exists az containerapp env show -g "$RG" -n "$CAE"; then
  echo "jest"
else
  # Bez Log Analytics (opłata za GB logów). `az containerapp logs show` dalej działa (strumień na żywo).
  az containerapp env create -g "$RG" -n "$CAE" -l "$LOC" --logs-destination none -o none
fi

step "5. Aplikacja $APP (obraz testowy, adres HTTPS)"
if exists az containerapp show -g "$RG" -n "$APP"; then
  echo "jest"
else
  az containerapp create -g "$RG" -n "$APP" --environment "$CAE" \
    --image mcr.microsoft.com/k8se/quickstart:latest \
    --target-port 80 --ingress external --min-replicas 0 --max-replicas 1 \
    --cpu 0.5 --memory 1.0Gi --system-assigned -o none
fi

step "6. Dostęp do rejestru, sekret bazy, zmienne środowiskowe"
if ! az containerapp registry set -g "$RG" -n "$APP" --server "$ACR.azurecr.io" --identity system -o none; then
  echo "Tożsamość zarządzana nie zadziałała (brak uprawnień do przypisania roli): używam konta admina ACR"
  az acr update -n "$ACR" --admin-enabled true -o none
  az containerapp registry set -g "$RG" -n "$APP" --server "$ACR.azurecr.io" --username "$ACR" \
    --password "$(az acr credential show -n "$ACR" --query 'passwords[0].value' -o tsv)" -o none
fi
az containerapp secret set -g "$RG" -n "$APP" --secrets db-password="$PG_PASSWORD" -o none
az containerapp update -g "$RG" -n "$APP" -o none --set-env-vars \
  SPRING_DATASOURCE_URL="jdbc:postgresql://$PG.postgres.database.azure.com:5432/$PG_DB?sslmode=require" \
  SPRING_DATASOURCE_USERNAME="$PG_USER" \
  SPRING_DATASOURCE_PASSWORD=secretref:db-password

fqdn=$(app_fqdn)
step "GOTOWE: infrastruktura"
echo "Adres aplikacji: https://$fqdn   (wpisz do docs/status/AZURE.md)"
echo "Port 8080 ustawi deploy.sh razem z pierwszym prawdziwym obrazem. Dalej: ./infra/azure/deploy.sh"
echo "Koszty: aplikacja skaluje się do zera (pierwsze wejście po przerwie ~20–40 s). Demo: ./infra/azure/power.sh demo-on"
