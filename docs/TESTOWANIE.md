# Jak przetestować Rozświetl Żory lokalnie

Stan na 2026-12-05: backend (A1–A4, C3), moduły frontu (B1–B4, C1–C3) i integracja C4 są gotowe.
`App.tsx` używa prawdziwych modułów B. Pełną grę sprawdza się w przeglądarce (krok 3) albo w kontenerze (krok 4).

## Szybki start: jedna komenda
```bash
./scripts/dev.sh            # baza dev + backend :8080 + front :5173; Ctrl+C zatrzymuje backend i front
./scripts/dev.sh --smoke    # to samo + test API (scripts/smoke-api.sh)
./scripts/dev.sh --open     # to samo + otwiera przeglądarkę
```
Po „GOTOWE” otwórz http://localhost:5173 i ustaw pozycję GPS (krok 3, Firefox niżej). Logi: `/tmp/rozswietl-zory-dev/`.

## 0. Wymagania
- Docker działa bez `sudo` (`docker info`). Bez aktywnej grupy `docker` poprzedzaj komendy przez `sg docker -c "…"`.
- Node 22 (`node -v`), `curl`, `jq`.
- Port 8080 i 5432 wolne.

## 1. Testy automatyczne (ok. 2 min)
```bash
cd backend && ./gradlew test            # oczekiwane: BUILD SUCCESSFUL, 90 testów w 14 klasach
cd frontend && npx vitest run           # oczekiwane: Test Files 19 passed, Tests 97 passed
cd frontend && npx tsc -b               # typy bez błędów
./scripts/test-owner-hook.sh            # oczekiwane: OWNER HOOK OK
```
Wyniki backendu per klasa: `backend/build/test-results/test/*.xml`, raport HTML: `backend/build/reports/tests/test/index.html`.


## 2. Test funkcjonalny API (pełna pętla gry, ok. 1 min)
Terminal 1:
```bash
docker compose -f docker-compose.dev.yml up -d --wait
cd backend && ./gradlew bootRun          # czekaj na „Started CmbtbApplication”
```
Terminal 2:
```bash
./scripts/smoke-api.sh                   # oczekiwane na końcu: SMOKE OK
```
Skrypt tworzy 2 graczy o losowych nickach i sprawdza 59 punktów:
- dane: siatka 630 heksów res 9, 32 Żorki;
- konto: rejestracja, 409 `NICK_TAKEN`, 400 `INVALID`, 401 bez tokenu;
- 5 eventów;
- wizyta +10, ponowna 0, accuracy 51 → 400, heks spoza Żor → 400 `NOT_IN_CITY`;
- przejęcie (także heksa Żorka), 403 `NOT_PRESENT`, 409 `NOT_FREE`;
- ulepszenie INCOME (koszt 50, 7,5 pkt/h), `PATH_LOCKED`, `NOT_ENOUGH_POINTS`;
- odbiór Żorka +50, `COOLDOWN`, kolekcja;
- atak (porażka, uszkodzenia), `SAME_GUILD`;
- gildia: założenie, dołączenie kodem, `ALREADY_IN_GUILD`, `ownerNick` tylko dla własnej gildii;
- ranking, porzucenie heksa, wyjście z gildii.

Pojedyncze ręczne zapytania:
```bash
TOKEN=$(curl -s -X POST localhost:8080/api/players -H 'Content-Type: application/json' -d '{"nick":"tester1"}' | jq -r .token)
curl -s localhost:8080/api/me -H "X-Player-Token: $TOKEN" | jq
HEX=$(curl -s localhost:8080/api/hexes | jq -r '.cells[100]')
curl -s -X POST localhost:8080/api/visits -H "X-Player-Token: $TOKEN" -H 'Content-Type: application/json' \
  -d "{\"hex\":\"$HEX\",\"accuracy\":20}" | jq
curl -s -X POST localhost:8080/api/hexes/$HEX/claim -H "X-Player-Token: $TOKEN" | jq
```
Zmiana nicku przy ponownym uruchomieniu: nick musi być wolny (3–16 znaków).

Sprzątanie: `Ctrl+C` w terminalu 1, potem `docker compose -f docker-compose.dev.yml down`.
Dane dev zostają w wolumenie `rz-dev-data`. Usunięcie: `down -v` (kasuje bazę dev).

## 3. Pełna pętla w przeglądarce
1. Uruchom backend jak w kroku 2 i w trzecim terminalu `cd frontend && npm run dev` (proxy `/api` → 8080).
2. Otwórz http://localhost:5173 w Chrome i włącz DevTools.
3. W DevTools otwórz Sensors i ustaw Location: lat `50.0430`, lng `18.7050` (wolny heks w centrum).
4. Wpisz nick i zezwól na lokalizację.
5. Sprawdź: mgła znika nad heksem, saldo +10 (do 30 s), panel heksa ma „Przejmij”.
6. Przejmij heks.
7. Ustaw lat `50.0466`, lng `18.6995` (heks Żorka nr 3) i kliknij „Odbierz”: +50 i karta w Kolekcji.
8. Wróć do heksa z kroku 3 i ulepsz go (koszt 50).
9. Druga karta w trybie incognito: drugi gracz, inna gildia, atak na heks pierwszego.

### Panel administratora wydarzeń
Ustaw `ADMIN_USERNAME` i `ADMIN_PASSWORD` w środowisku backendu przed uruchomieniem (hasło ma co najmniej 12 znaków);
gdy obie wartości są puste, konto administratora nie jest tworzone. Nie wpisuj poświadczeń do repozytorium ani logów.
W PowerShell ustaw je tylko w bieżącym terminalu przed `./gradlew bootRun`:
`$env:ADMIN_USERNAME='admin'; $env:ADMIN_PASSWORD='<hasło>'`. Dla produkcyjnego kontenera VM dodaj je do
`/opt/rozswietl/.env` poza repozytorium.
Otwórz http://localhost:5173/admin, zaloguj się i kliknij heks, aby ustawić lokalizację wydarzenia. Daty w panelu
pokazywane i wprowadzane są w `Europe/Warsaw`; interfejs przesyła czasy UTC. Utwórz wydarzenie z tytułem, opisem,
nagrodą i ramami czasu, a następnie sprawdź je na mapie gracza. Każdy gracz otrzymuje stałą nagrodę tylko raz za
pierwszą poprawną wizytę podczas danego wydarzenia. Zaplanowane wydarzenia można edytować, a zaplanowane i aktywne
anulować. Aktywne wydarzenia systemowe pozostają niezależne.

### Tryb demonstracyjny: symulowana lokalizacja
Uruchom frontend z flagą `VITE_DEMO_LOCATION=1` (bez flagi działa zwykły GPS):
```powershell
$env:VITE_DEMO_LOCATION = '1'; npm run dev
```
W Bash użyj `VITE_DEMO_LOCATION=1 npm run dev`.
W buildzie demo symulacja jest aktywna domyślnie, więc przeglądarka nie pyta o GPS. Zarejestruj gracza, steruj
pozycją strzałkami, a suwakiem ustaw prędkość 1–100 km/h (domyślnie 100 km/h). Znacznik startuje w centrum mapy
i zatrzymuje się na granicy siatki Żor. Panel pozwala przełączyć się na prawdziwy GPS; ponowne wybranie symulacji
wznawia jej ostatnią pozycję. Strzałki nie sterują symulatorem, gdy fokus jest na kontrolce formularza.

### Firefox: udawana pozycja GPS (Firefox nie ma panelu Sensors)
Najlepiej w osobnym profilu (`firefox -P`), bo ustawienia działają dla wszystkich stron.
1. Wpisz w pasku adresu `about:config` i zaakceptuj ostrzeżenie.
2. Ustaw `geo.provider.testing` na `true`, a na Linuksie dodatkowo `geo.provider.use_geoclue` na `false`.
3. Ustaw `geo.provider.network.url` (typ String) na:
   `data:application/json,{"location":{"lat":50.0430,"lng":18.7050},"accuracy":20}`
4. Otwórz http://localhost:5173 i zezwól na lokalizację.
5. Zmiana pozycji: zmień `lat`/`lng` w `geo.provider.network.url` i odśwież stronę (F5).
   Heks Żorka nr 3: `"lat":50.0466,"lng":18.6995`. `accuracy` > 50 → wizyta odrzucona (R4).
6. Po testach przywróć te 3 ustawienia przyciskiem „Resetuj” (strzałka) w `about:config`.

Lista testów manualnych na telefonie: `docs/SPEC.md`, „Testy manualne”.

## 3a. Test E2E (Playwright, ok. 15 s)
Jednorazowo: `cd e2e && npm install && npx playwright install chromium` (Chromium ~125 MB w `~/.cache/ms-playwright`).
```bash
./scripts/dev.sh                          # w osobnym terminalu, czekaj na „GOTOWE”
cd e2e && npx playwright test             # oczekiwane: 2 passed
E2E_BASE_URL=http://localhost:18080 npx playwright test   # to samo na kontenerze z kroku 4
```
- Pętla gry na emulowanym telefonie (Pixel 7) z udawanym GPS: nick → odkrycie +10 → przejęcie → heks Żorka +10 →
  „Odbierz” +50 i cooldown → Kolekcja 1 / 32 → ulepszenie Przychodu (koszt 50, 7,5 pkt/h).
- Brak zgody na lokalizację → baner z instrukcją; konto zostaje po odświeżeniu.
- Test sam wybiera wolny heks i Żorka z bieżącego stanu bazy (baza dev jest trwała) i tworzy graczy `e2e…`.
- Raport po błędzie: `npx playwright show-report` (zrzut ekranu i trace).

## 4. Obraz produkcyjny (jak na Azure)
```bash
./scripts/verify.sh                      # testy → docker build → kontener na 18080 → curl; oczekiwane: VERIFY OK
```
Ręcznie po zbudowaniu obrazu (baza dev musi działać):
```bash
docker run --rm -p 18080:8080 --add-host=host.docker.internal:host-gateway \
  -e SPRING_DATASOURCE_URL=jdbc:postgresql://host.docker.internal:5432/rz_main \
  -e SPRING_DATASOURCE_USERNAME=rz -e SPRING_DATASOURCE_PASSWORD=rz rozswietl-zory:verify
./scripts/smoke-api.sh http://localhost:18080   # API w kontenerze
```
Front z kontenera: http://localhost:18080. Geolokalizacja w Chrome działa na `localhost` bez HTTPS.
