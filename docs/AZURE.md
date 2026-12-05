# Azure — plan dla osoby odpowiedzialnej za wdrożenie (człowiek)

Wykonuje **człowiek** po `az login`. Sesje AI nie uruchamiają komend `az` (`AGENTS.md`).
Wynik: aplikacja pod `https://<fqdn>` (HTTPS od Azure Container Apps) z bazą PostgreSQL Flexible.

## Architektura
| Zasób | Nazwa | Uwagi |
|---|---|---|
| Grupa zasobów | `rg-rozswietl-zory` | wszystko w jednej grupie |
| Rejestr obrazów | `acrrozswietl<sufiks>` | Basic, nazwa globalnie unikalna (tylko litery i cyfry) |
| Baza | `psql-rozswietl-<sufiks>` | Flexible Server, Burstable B1ms, PostgreSQL 16, baza `rozswietl` |
| Środowisko aplikacji | `cae-rozswietl-zory` | Log Analytics tworzy się automatycznie |
| Aplikacja | `ca-rozswietl-zory` | ingress external, port 8080, 1 replika (min = max = 1) |

Region `switzerlandnorth`: Azure for Students blokuje `polandcentral`; PostgreSQL Flexible jest zablokowany w `germanywestcentral`, `norwayeast`, `spaincentral`, a w `francecentral` B1ms zwrócił `SkuNotAvailable` (`infra/azure/check.sh`). Grupa zasobów została w `polandcentral`, to nie przeszkadza.
**Jedna replika** to świadomy wybór: brak zimnego startu na demo i brak problemów z zadaniami `@Scheduled`.

## Harmonogram na jutro
| Kiedy | Krok | Czas |
|---|---|---|
| Od razu (w trakcie Etapu 0) | 0–4: logowanie, grupa, ACR, **baza (najwolniejsza, start jako pierwsza)**, środowisko | ~20 min |
| Od razu | 5: aplikacja z obrazem testowym → jest adres HTTPS | ~5 min |
| Po S0 (Etap 0 scalony) | 6–7: sekrety bazy, pierwszy prawdziwy obraz | ~15 min |
| S1, S2 | 8: redeploy po każdym scaleniu | ~5 min |
| S3 | 9–10: zamrożenie wersji, kod QR, próba na telefonie | ~15 min |

## Wariant VM (wybrany 2026-12-05): skrypty `infra/vm/`
Powód: na subskrypcji Azure for Students PostgreSQL Flexible B1ms (darmowa pula) jest zablokowany (`SkuNotAvailable`),
a większe rozmiary bazy kosztują ok. 1,4 $/dobę. VM `Standard_B2ats_v2` z Dockerem kosztuje ok. 0,3–0,5 $/dobę
(0 $ za CPU, jeśli obejmuje ją darmowa pula VM) i działa cały czas, bez zimnego startu.

| Element | Ustawienie |
|---|---|
| VM | `vm-rozswietl`, `Standard_B2ats_v2` (2 vCPU, 1 GiB RAM + 2 GiB swap), Ubuntu 24.04, `francecentral` (`VM_LOC`) |
| Dysk | StandardSSD 32 GB (ok. 0,08 $/dobę) |
| Adres | `https://rozswietl-<SUFFIX>.<VM_LOC>.cloudapp.azure.com`, certyfikat Let's Encrypt (Caddy) |
| Kontenery | `infra/vm/docker-compose.yml`: `db` (postgres:16), `app` (obraz gry), `caddy` (80/443) |
| Porty | 22 (SSH tylko kluczem), 80, 443; baza niedostępna z zewnątrz |
| Sekrety | klucz SSH `~/.ssh/rozswietl_vm`, hasło bazy `~/.rozswietl-pg`; na VM `/opt/rozswietl/.env` (chmod 600) |

```bash
./infra/vm/create-vm.sh        # VM + DNS + porty + Docker (cloud-init), ok. 5–8 min
./infra/vm/deploy.sh           # build lokalnie z HEAD → obraz przez SSH → compose up → „DEPLOY OK”
./infra/vm/vm.sh qr            # kod QR z adresem
./infra/vm/vm.sh status|logs|backup|rollback <TAG>|ssh|stop|start
```
- Pamięć sprawdzona lokalnie na tym samym `docker-compose.yml`: app ok. 220 MB, db ok. 50 MB, caddy ok. 20 MB.
- Kopia bazy przed usunięciem czegokolwiek: `./infra/vm/vm.sh backup` → `~/rozswietl-backup-<data>.sql.gz`.
- Usunięcie wszystkiego po hackathonie (nieodwracalne): `az group delete -n rg-rozswietl-zory --yes --no-wait`.
- Kolejne zmiany i deploy z GitHub Actions (workflow „Deploy”, rollback, zdjęcia Żorków): `docs/ZMIANY.md`.

## Wariant Container Apps (alternatywa): skrypty `infra/azure/`
Skrypty wykonują kroki niżej. Uruchamia je człowiek po `az login` z katalogu głównego repo:
```bash
az login && az account set --subscription "<nazwa-lub-id>"
export SUFFIX=4821                 # tylko za pierwszym razem; zapisuje się w ~/.rozswietl-azure
./infra/azure/check.sh             # tylko odczyt: co i gdzie da się postawić (regiony, rozmiary)
./infra/azure/setup.sh             # kroki 0–6, idempotentnie (ponowne uruchomienie pomija istniejące zasoby), ~20 min
./infra/azure/deploy.sh            # kroki 7–8: az acr build z HEAD, update, czeka na 200 → „DEPLOY OK”
./infra/azure/qr.sh                # krok 9: kod QR z adresem (wymaga qrencode)
```
- Hasło bazy: `~/.rozswietl-pg` (generowane raz, `chmod 600`, poza repo, skrypty go nie wypisują).
- Region: domyślnie `switzerlandnorth` (Azure for Students dopuszcza tylko: `spaincentral`, `francecentral`, `norwayeast`, `switzerlandnorth`, `germanywestcentral`); inny: `LOC=francecentral ./infra/azure/setup.sh`; PostgreSQL zablokowany w `germanywestcentral` i `norwayeast`.
- `deploy.sh` odmawia przy niezacommitowanych zmianach (`--allow-dirty` wymusza; tag z sufiksem `-dirty`).
- Przy błędzie `deploy.sh` wypisuje ostatnie 60 linii logów aplikacji.
- Wynik zapisz w `docs/status/AZURE.md` (bez sekretów).

### Tryb oszczędny (budżet 5–10 USD)
| Zasób | Ustawienie w skryptach | Koszt orientacyjny |
|---|---|---|
| PostgreSQL | B1ms, 32 GB, bez HA i geo-backupu | 0 USD w darmowej puli (750 h/mies.); bez niej ~0,5 USD/dobę |
| Container Apps | min 0 / max 1 replika, 0,5 vCPU, 1 GiB | ~0 USD (darmowa pula); `demo-on` ~0,3–0,5 USD/dobę |
| Log Analytics | brak (`--logs-destination none`) | 0 USD |
| ACR Basic | jedyny stały koszt | ~0,17 USD/dobę (~5 USD/mies.) |
| `az acr build` | ~8 min na deploy | grosze |

- Na demo: `./infra/azure/power.sh demo-on`, po demo `demo-off`. Przerwa: `pause`, powrót: `resume`.
- Pierwsze wejście po przerwie trwa ~20–40 s (zimny start), bo aplikacja skaluje się do zera.
- Darmową pulę sprawdź w portalu: Subskrypcja → „Free services” (PostgreSQL Flexible Server B1MS).
- Budżet: portal → Cost Management → Budgets → 10 USD, alerty e-mail przy 50% i 90%.
- Po hackathonie usuń grupę zasobów w portalu (robi to tylko człowiek, świadomie); bez tego ACR liczy dalej.

### Sekrety
- Hasło bazy: tylko `~/.rozswietl-pg` (poza repo) i sekret `db-password` w Container App (`secretref`).
  W repo, obrazie i zmiennych środowiskowych w postaci jawnej go nie ma. Zachowaj kopię w menedżerze haseł.
- `deploy.sh` przed budową sprawdza, czy hasło nie trafiło do plików repo, i przerywa, gdy je znajdzie.
- `.gitignore`: `.env*`, `*.pem`, `*.key`, `*.pfx`, `*.p12`, `*.tfstate*`, `.azure/`. `.dockerignore`: `**/.env*`.
- `docs/status/AZURE.md`: tylko adres, TAG i daty.

## Krok 0. Przygotowanie (raz)
```bash
az login
az account list -o table                       # wybierz subskrypcję
az account set --subscription "<nazwa-lub-id>"
az extension add --name containerapp --upgrade
for p in Microsoft.App Microsoft.OperationalInsights Microsoft.DBforPostgreSQL Microsoft.ContainerRegistry; do
  az provider register --namespace "$p"
done
```

Zmienne (wklejaj na początku każdej sesji terminala). Sufiks wymyśl raz, np. 4 cyfry:
```bash
export SUFFIX=4821
export LOC=polandcentral
export RG=rg-rozswietl-zory
export ACR=acrrozswietl$SUFFIX
export PG=psql-rozswietl-$SUFFIX
export CAE=cae-rozswietl-zory
export APP=ca-rozswietl-zory
export PG_USER=rzadmin
```

Hasło do bazy generujesz raz i trzymasz **poza repo** (plik tylko dla Ciebie):
```bash
[ -f ~/.rozswietl-pg ] || (openssl rand -base64 24 | tr -d '/+=' > ~/.rozswietl-pg && chmod 600 ~/.rozswietl-pg)
export PG_PASSWORD=$(cat ~/.rozswietl-pg)
```

## Krok 1. Grupa zasobów
```bash
az group create -n $RG -l $LOC
```

## Krok 2. Baza PostgreSQL (start jako pierwsza, trwa 5–10 min)
```bash
az postgres flexible-server create -g $RG -n $PG -l $LOC \
  --tier Burstable --sku-name Standard_B1ms --storage-size 32 --version 16 \
  --admin-user $PG_USER --admin-password "$PG_PASSWORD" \
  --public-access 0.0.0.0 --yes
az postgres flexible-server db create -g $RG -s $PG -d rozswietl
```
`--public-access 0.0.0.0` wpuszcza tylko usługi Azure (w tym aplikację). Dostęp z laptopa do debugowania (opcjonalnie):
`az postgres flexible-server firewall-rule create -g $RG -n $PG -r laptop --start-ip-address <twoje-IP> --end-ip-address <twoje-IP>`.

## Krok 3. Rejestr obrazów
```bash
az acr create -g $RG -n $ACR -l $LOC --sku Basic
```

## Krok 4. Środowisko Container Apps
```bash
az containerapp env create -g $RG -n $CAE -l $LOC
```

## Krok 5. Aplikacja z obrazem testowym (adres HTTPS od razu)
```bash
az containerapp create -g $RG -n $APP --environment $CAE \
  --image mcr.microsoft.com/k8se/quickstart:latest \
  --target-port 80 --ingress external --min-replicas 1 --max-replicas 1 \
  --system-assigned
export FQDN=$(az containerapp show -g $RG -n $APP --query properties.configuration.ingress.fqdn -o tsv)
echo "https://$FQDN"
```
Sprawdzenie: strona otwiera się na telefonie przez HTTPS. Adres wpisz do `docs/status/AZURE.md` (bez sekretów).

## Krok 6. Dostęp do rejestru, sekrety i konfiguracja bazy (po S0)
```bash
az containerapp registry set -g $RG -n $APP --server $ACR.azurecr.io --identity system
az containerapp secret set -g $RG -n $APP --secrets db-password="$PG_PASSWORD"
az containerapp update -g $RG -n $APP --set-env-vars \
  SPRING_DATASOURCE_URL="jdbc:postgresql://$PG.postgres.database.azure.com:5432/rozswietl?sslmode=require" \
  SPRING_DATASOURCE_USERNAME=$PG_USER \
  SPRING_DATASOURCE_PASSWORD=secretref:db-password
az containerapp ingress update -g $RG -n $APP --target-port 8080
```
Gdy `registry set --identity system` zwróci błąd uprawnień: `az acr update -n $ACR --admin-enabled true` i
`az containerapp registry set -g $RG -n $APP --server $ACR.azurecr.io --username $ACR --password "$(az acr credential show -n $ACR --query 'passwords[0].value' -o tsv)"`.

## Krok 7. Pierwszy prawdziwy obraz (po S0)
Budowanie w chmurze, bez lokalnego Dockera, z katalogu głównego repo na `main`:
```bash
export TAG=$(git rev-parse --short HEAD)
az acr build -r $ACR -t rozswietl-zory:$TAG .
az containerapp update -g $RG -n $APP --image $ACR.azurecr.io/rozswietl-zory:$TAG
curl -s -o /dev/null -w '%{http_code}\n' https://$FQDN/api/hexes      # oczekiwane: 200
```
Logi przy problemach: `az containerapp logs show -g $RG -n $APP --tail 100`.
Najczęstsze błędy: brak połączenia z bazą (sprawdź `SPRING_DATASOURCE_URL`, `sslmode=require`), port inny niż 8080.

## Krok 8. Redeploy po każdym scaleniu (S1, S2)
Te same dwie komendy co w kroku 7 (nowy `TAG`). Przed deployem na `main` wszystkie testy muszą być zielone.
Migracje Flyway uruchamiają się same przy starcie aplikacji.

Wycofanie do poprzedniej wersji:
```bash
az containerapp revision list -g $RG -n $APP -o table
az containerapp update -g $RG -n $APP --image $ACR.azurecr.io/rozswietl-zory:<poprzedni-TAG>
```

## Krok 9. Wersja demo (S3)
- `git tag demo-rc` na wdrożonym commicie; od tej chwili deploy tylko poprawek.
- Kod QR z adresem `https://$FQDN` (dowolny generator albo `qrencode -o qr.png "https://$FQDN"`).
- Telefon z Androidem i Chrome: wejście z QR → nick → zgoda na lokalizację → mapa. Przećwicz fake GPS.
- `curl` po 30 min bez ruchu odpowiada < 2 s (min. replik = 1, więc bez zimnego startu).

## Krok 10. Po hackathonie (koszty)
- Zatrzymanie bazy, gdy nikt nie gra: `az postgres flexible-server stop -g $RG -n $PG` (płacisz tylko za dysk).
- Usunięcie wszystkiego: grupa zasobów w portalu Azure. Robi to tylko człowiek, świadomie.
- Orientacyjny koszt przy działaniu: baza ~15–25 USD/mies., Container Apps z 1 repliką ~15–30 USD/mies., ACR Basic ~5 USD/mies.

## Czego potrzebujesz od sesji AI
- **Etap 0:** `Dockerfile` (aplikacja na porcie 8080, konfiguracja bazy ze zmiennych `SPRING_DATASOURCE_*`),
  `.dockerignore` (bez `node_modules`, `build`, `.git`), żeby `az acr build` wysyłał mało danych.
- **Po każdym S:** informacja od sesji głównej, który commit jest gotowy do wdrożenia.
