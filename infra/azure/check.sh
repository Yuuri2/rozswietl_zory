#!/usr/bin/env bash
# Diagnostyka subskrypcji (TYLKO ODCZYT, niczego nie tworzy): co i gdzie da się postawić.
# Uruchamia człowiek po `az login`: ./infra/azure/check.sh   (wynik też w ~/rozswietl-azure-check.txt)
# Sprawdza w każdym regionie dozwolonym przez politykę subskrypcji:
#   - PostgreSQL Flexible: blokada regionu i dostępne rozmiary Burstable (B1ms = darmowa pula),
#   - Container Apps (managedEnvironments) i ACR (registries) w regionie,
#   - małe VM (B1s, B2ats_v2, B2pts_v2, B1ms, B2s): dostępne czy zablokowane dla subskrypcji,
# oraz rejestrację dostawców i zasoby, które już istnieją w grupie rg-rozswietl-zory.
set -uo pipefail
command -v az >/dev/null || { echo "brak az"; exit 1; }
command -v jq >/dev/null || { echo "brak jq (sudo apt install jq)"; exit 1; }
az account show >/dev/null 2>&1 || { echo "nie jesteś zalogowany: az login"; exit 1; }

out="$HOME/rozswietl-azure-check.txt"
exec > >(tee "$out") 2>&1

RG=rg-rozswietl-zory
VM_SIZES='["Standard_B1s","Standard_B2ats_v2","Standard_B2pts_v2","Standard_B1ms","Standard_B2s"]'

echo "### Subskrypcja"
az account show --query name -o tsv

echo; echo "### Dozwolone regiony (polityka)"
regions=$(az policy assignment list --query "[].parameters.listOfAllowedLocations.value[]" -o tsv 2>/dev/null | sort -u | tr '\n' ' ')
[[ -n "$regions" ]] || regions="francecentral switzerlandnorth spaincentral germanywestcentral norwayeast"
echo "$regions"

echo; echo "### Dostawcy zasobów"
for p in Microsoft.App Microsoft.ContainerRegistry Microsoft.DBforPostgreSQL Microsoft.Compute Microsoft.Network Microsoft.OperationalInsights; do
  printf '%-32s %s\n' "$p" "$(az provider show -n "$p" --query registrationState -o tsv 2>/dev/null)"
done

app_locs=$(az provider show -n Microsoft.App --query "resourceTypes[?resourceType=='managedEnvironments'].locations[]" -o json 2>/dev/null)
acr_locs=$(az provider show -n Microsoft.ContainerRegistry --query "resourceTypes[?resourceType=='registries'].locations[]" -o json 2>/dev/null)
all_locs=$(az account list-locations -o json)

for r in $regions; do
  display=$(jq -r --arg r "$r" '.[] | select(.name==$r) | .displayName' <<<"$all_locs")
  echo; echo "### $r ($display)"

  pg=$(az postgres flexible-server list-skus -l "$r" -o json 2>/dev/null)
  pg_reason=$(jq -r '[..|objects|select(has("reason"))|.reason|select(. != null)][0] // ""' <<<"$pg")
  pg_burst=$(jq -r '[..|objects|select(has("supportedServerSkus") and .name=="Burstable")|.supportedServerSkus[]|.name]|unique|join(" ")' <<<"$pg")
  if [[ -n "$pg_reason" ]]; then echo "PostgreSQL:     ZABLOKOWANY — $pg_reason"
  elif [[ -z "$pg_burst" ]]; then echo "PostgreSQL:     brak rozmiarów Burstable"
  else
    b1ms=$([[ " $pg_burst " == *" Standard_B1ms "* ]] && echo "TAK" || echo "NIE")
    echo "PostgreSQL:     B1ms (darmowy): $b1ms | Burstable: $pg_burst"
  fi

  printf 'Container Apps: %s\n' "$(jq -r --arg d "$display" 'if index($d) then "TAK" else "NIE" end' <<<"$app_locs")"
  printf 'ACR:            %s\n' "$(jq -r --arg d "$display" 'if index($d) then "TAK" else "NIE" end' <<<"$acr_locs")"

  vms=$(az vm list-skus -l "$r" --resource-type virtualMachines --all -o json 2>/dev/null)
  echo -n "VM:             "
  jq -r --argjson want "$VM_SIZES" '
    [.[] | select(.name as $n | $want | index($n))
     | ([.restrictions[]? | select(.type=="Location")] | first) as $blk
     | "\(.name)=\(if $blk then "BLOKADA(\($blk.reasonCode))" else "OK" end)"]
    | if length==0 then "brak danych" else join("  ") end' <<<"$vms"
done

echo; echo "### Zasoby w $RG"
az resource list -g "$RG" --query "[].{typ:type, nazwa:name, region:location}" -o table 2>/dev/null || echo "brak grupy"

echo; echo "Wynik zapisany: $out"
