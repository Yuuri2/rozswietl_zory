# Rozświetl Żory — plan implementacji (3 osoby, jeden branch)

Źródło wymagań: `docs/SPEC.md` (R1–R22). Ten plan niczego w SPEC nie zmienia; doprecyzowuje technikę.

## Decyzje techniczne (dopełnienie SPEC)
| Temat | Decyzja |
|---|---|
| Układ repo | `backend/` (Gradle, Spring Boot 4, Java 25), `frontend/` (Vite + React + TS), `tools/` (skrypty Node generujące dane) |
| Build | Wieloetapowy `Dockerfile`: etap `frontend` (npm ci, vitest, vite build) → etap `backend` (gradlew build z testami) → obraz runtime JRE 25 |
| Serwowanie | Jeden kontener: Spring serwuje API, `/photos/**` z classpath i zbudowany front z `file:/app/public/` (`spring.web.resources.static-locations`) |
| Routing frontu | Bez routera: stan widoku `map` / `collection` w `App.tsx` (brak potrzeby SPA-fallbacku) |
| Hosting | Azure Container Apps (HTTPS i adres `*.azurecontainerapps.io` od Azure), rejestr ACR, rewizje do wycofywania |
| CI/CD | `.github/workflows/ci.yml` (push: testy + docker build), `.github/workflows/deploy.yml` (ręczny `workflow_dispatch`, logowanie OIDC) |
| JDK lokalnie | Plugin `org.gradle.toolchains.foojay-resolver-convention` w `backend/settings.gradle` — Gradle sam pobiera JDK 25 |
| Testy | Backend: JUnit 5 + MockMvc. Frontend: Vitest + Testing Library (jsdom). E2E: Playwright z `context.setGeolocation` |
| Nazwy pól | W kodzie angielskie (`name`, `funFact`, `hint`…) — mapowanie na pola z R18 w `docs/CONTRACTS.md` |

## Podział własności (każda ścieżka = jedna osoba)
Zasada: plik należy do dokładnie jednej osoby. Testy leżą obok kodu właściciela (`*.test.ts(x)`, `backend/src/test/**`).

| Osoba | Ścieżka | Własność (wyłącznie) |
|---|---|---|
| **A** | Backend + dane + logika geo + kolekcja | `backend/**` (w tym `build.gradle`, `settings.gradle`, `application.yaml`, `data/*.json`, zdjęcia), `tools/**`, `frontend/src/geo/**`, `frontend/src/api/**`, `frontend/src/ui/collection/**` |
| **B** | Mapa i rozgrywka | `frontend/src/map/**`, `frontend/src/gps/**`, `frontend/src/state/**` |
| **C** | Szkielet, integracja, UI nakładek, infra | `Dockerfile`, `.dockerignore`, `.github/**`, `infra/**`, `scripts/**`, `e2e/**`, `contracts/**`, `docs/**`, `CLAUDE.md`, `README.md`, `MVP.md`, `OWNERS`, `.gitignore`, `.gitattributes`, wszystkie pliki leżące bezpośrednio w `frontend/` (`package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig*.json`, `index.html`, `eslint.config.js`…), `frontend/public/**`, wszystkie pliki leżące bezpośrednio w `frontend/src/` (`main.tsx`, `App.tsx`, `vite-env.d.ts`, `index.css`…), `frontend/src/contracts/**`, `frontend/src/texts/**`, `frontend/src/styles/**`, `frontend/src/ui/overlays/**` |

**Pliki wspólne** (zależności, konfiguracja frontu, kontrakty, teksty UI, dokumenty) ma C. Pozostali zgłaszają potrzebę
zmiany C (wiadomość z gotowym fragmentem/diffem); C wprowadza ją w ciągu ~30 min. `backend/build.gradle` należy do A.

**Obciążenie (szacunek):** A ≈ 10 h + praca w terenie (zdjęcia), B ≈ 10 h, C ≈ 11 h (w tym Etap 0, który blokuje resztę).
Nierówności i wyrównanie:
- C jest przeciążony na starcie (Etap 0) → A i B w tym czasie robią pracę bez konfliktów: A — `tools/**` (import danych, granica miasta), B — prototyp mgły poza repo.
- A ma dużo pracy w terenie (32 zdjęcia) → zdjęcia może robić każdy, ale commituje je tylko A (B i C przekazują pliki).
- Jeśli któraś ścieżka się spóźnia, C (właściciel PLAN.md) przepisuje własność całego katalogu na inną osobę i zapisuje to tutaj — nigdy nie dzielimy jednego pliku.

## Kontrakty (powstają w Etapie 0, potem zmienia je tylko C)
1. **`docs/CONTRACTS.md`** — opis wszystkiego poniżej + mapowanie pól na R18.
2. **REST API** (prefiks `/api`, JSON, UTF-8, tylko GET):
   - `GET /api/zorki` → `200 Zorek[]` (32 elementy, sortowane po `nr`)
   - `GET /api/hexes` → `200 { "resolution": 9, "cells": string[] }` (komórki H3 v4 w granicach Żor)
   - `GET /photos/{plik}` → JPEG/SVG; `Zorek.photo` to ścieżka względna, np. `/photos/01.jpg`, lub `null`
3. **Typ `Zorek`**:
   `{ id: string /* "zorek-01" */, nr: number, name: string, installed: string /* "2012-02" */, location: string,
      lat: number, lng: number, description: string, funFact: string, hint: string, photo: string | null,
      circle100: { lat: number, lng: number }, circle40: { lat: number, lng: number } }`
4. **Przykładowe dane** `contracts/examples/zorki.sample.json` (3 Żorki) i `contracts/examples/hexes.sample.json`.
   Ten sam plik czytają: test backendu (deserializacja do rekordów Java, brak nieznanych pól) i tryb mock frontu → test kontraktu po obu stronach.
5. **Postęp w localStorage** — klucz `rozswietl-zory:progress`:
   `{ version: 1, discoveredHexes: string[], collected: Record<ZorekId, number /* Date.now() */>, hints: Record<ZorekId, 0|1|2> }`
6. **Typy i sygnatury frontu** w `frontend/src/contracts/types.ts` (C) — `LatLng`, `Zorek`, `HexGrid`, `Progress`,
   `PositionReading { lat, lng, accuracy, timestamp }`, `GpsStatus = 'pending'|'granted'|'denied'|'unavailable'`,
   `CollectState = 'ok'|'too-far'|'weak-signal'|'no-gps'`.
7. **Interfejsy modułów** (pliki-zaślepki tworzy Etap 0 w katalogu właściciela, z naiwną, ale działającą implementacją):
   - `frontend/src/geo/index.ts` (A): stałe `H3_RES=9, MAX_ACCURACY_M=50, COLLECT_BASE_M=20, COLLECT_ACC_BONUS_MAX_M=20, R_WIDE_M=100, R_NARROW_M=40`;
     `distanceMeters(a,b)`, `collectState(distanceM, accuracyM): CollectState`, `hexForReading(r, cityCells: Set<string>): string|null`,
     `hexBoundary(cell): LatLng[]`, `activeCircle(z: Zorek, hintLevel): { center: LatLng, radiusM: number }`
   - `frontend/src/api/index.ts` (A): `fetchZorki(): Promise<Zorek[]>`, `fetchHexes(): Promise<HexGrid>`; `VITE_API_MOCK=1` → dane z `contracts/examples`
   - `frontend/src/state/progress.ts` (B): `useProgress(): { progress, discoverHex(cell), collect(id), useHint(id) }` (hint 2 tylko po 1)
   - `frontend/src/gps/usePosition.ts` (B): `usePosition(): { status: GpsStatus, reading?: PositionReading }`
   - `frontend/src/map/GameMap.tsx` (B): props `{ zorki, hexes, progress, reading?, selectedId?, onSelect(id) }`
   - `frontend/src/ui/overlays/*` (C): `LocationBanner {status}`, `HintPanel {zorek, hintLevel, onUseHint}`,
     `CollectButton {state, onCollect}`, `CongratsModal {zorek, onClose}`
   - `frontend/src/ui/collection/CollectionScreen.tsx` (A): props `{ zorki, progress, onBack }`
8. **Teksty UI** — `frontend/src/texts/pl.ts` (C) z kluczami dla wszystkich ekranów ze SPEC (R22).
9. **Zmienne**: `VITE_API_MOCK` (front, dev), `SPRING_WEB_RESOURCES_STATIC_LOCATIONS` (obraz), sekrety GitHub
   `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`; zmienne repo `ACR_NAME`, `ACA_APP`, `ACA_RG`.

---

## Etap 0 — szkielet i kontrakty (właściciel: C; A i B w tym czasie: środowisko + praca w swoich katalogach)
- **Cel:** repo w docelowej strukturze, jedna komenda `./scripts/verify.sh` przechodzi, wszystkie kontrakty i zaślepki są w repo, więc każdy może pracować równolegle.
- **Zakres:**
  - `git mv` szkieletu Gradle do `backend/` (`build.gradle`, `settings.gradle`, `gradlew*`, `gradle/`, `src/`); w `settings.gradle` plugin foojay; zależność starter web MVC dla Boot 4 (sprawdzić nazwę: `spring-boot-starter-webmvc`, ew. `spring-boot-starter-web`) + starter testowy MockMvc.
  - Backend-zaślepka: rekordy `Zorek`, `HexGrid`; kontroler `/api/zorki`, `/api/hexes` czytający `data/zorki.json` i `data/hexes.json` (na start kopie z `contracts/examples`); `application.yaml` ze `static-locations`.
  - `frontend/`: Vite + React + TS, zależności (`react`, `leaflet`, `react-leaflet`, `h3-js`, `vitest`, `@testing-library/react`, `jsdom`, `eslint`), proxy `/api` i `/photos` → `localhost:8080`, zaślepki wszystkich modułów z punktu 7 kontraktów, `App.tsx` składający widoki, `texts/pl.ts`, `contracts/types.ts`.
  - `contracts/examples/*.json`, `docs/CONTRACTS.md`, `CLAUDE.md` (zasady współpracy + tabela własności), plik `OWNERS` (ścieżka → osoba) i `scripts/check-owner.sh` (hook pre-commit: ostrzega, gdy zmieniasz cudzy plik; osoba ustawia `export OWNER=A|B|C`).
  - `Dockerfile` (3 etapy), `.dockerignore`, `.gitignore` (+`node_modules`, `dist`), `scripts/verify.sh`, `.github/workflows/ci.yml`.
- **Poza zakresem:** prawdziwe dane, mapa, logika gry, Azure.
- **Zależy od:** nic.
- **Gotowe gdy:** `./scripts/verify.sh` kończy się `VERIFY OK` (docker build z testami backendu i frontu → uruchomienie kontenera → `curl /` = 200, `/api/zorki` zwraca tablicę 3 elementów, `/api/hexes` ma `"resolution":9`) oraz pierwszy run `ci.yml` na GitHub jest zielony.
- **Ryzyka:** nazwy starterów w Spring Boot 4; obraz `eclipse-temurin:25` (fallback: inny dystrybutor JDK 25); wolny Gradle w Dockerze → cache mount `--mount=type=cache`.
- **Wycofanie:** `git revert` commitów `[C0]`.
- **A i B w tym czasie:** instalacja Docker + Node 22 (+ opcjonalnie JDK 25 albo zostawić to foojay); A zaczyna A1/A3 w `tools/**`; B prototypuje mgłę ~600 heksów w Leaflet poza repo (sprawdza wydajność renderera canvas vs SVG).

---

## Ścieżka A — backend, dane, geo, kolekcja

**A1. Import Żorków**
- Cel: `backend/src/main/resources/data/zorki.json` ma 32 Żorki z tabeli Wikipedii (nr, nazwa, data, lokalizacja, lat/lng) i placeholdery tekstów (R18, R19).
- Zakres: `tools/package.json`, `tools/import-zorki.mjs`, `tools/data/zorki.base.json`, `backend/src/main/resources/data/zorki.json`, `backend/src/test/java/**/ZorkiDataTest.java`.
- Poza zakresem: okręgi, zdjęcia, prawdziwe opisy.
- Zależy od: kontrakt `Zorek` (Etap 0). `tools/**` można zacząć w trakcie Etapu 0.
- Gotowe gdy: `cd backend && ./gradlew test --tests '*ZorkiDataTest'` → zielone (32 unikalne id i nr, współrzędne w bbox 50.02–50.05 N / 18.62–18.73 E, pola wymagane niepuste).
- Ryzyka: format współrzędnych na Wikipedii (przecinek dziesiętny); przeniesione figurki (nr 1, 2).

**A2. Okręgi z przesuniętym środkiem**
- Cel: każdy Żorek ma stałe `circle100`, `circle40`; figurka zawsze wewnątrz (R7, R8).
- Zakres: `tools/build-circles.mjs` (deterministyczny PRNG z seedem, przesunięcie ≤ 0,8·r), aktualizacja `zorki.json`, `CirclesDataTest.java`.
- Zależy od: A1.
- Gotowe gdy: `./gradlew test --tests '*CirclesDataTest'` → zielone (haversine(center, figurka) ≤ r dla obu promieni, 32/32); ponowne uruchomienie skryptu nie zmienia pliku (`git diff --exit-code`).
- Ryzyka: okrąg 40 m wypadający w całości na budynku — sprawdzić wizualnie w terenie (A7).

**A3. Siatka heksów miasta**
- Cel: `data/hexes.json` z komórkami H3 res 9, których środek leży w granicy Żor (R2).
- Zakres: `tools/fetch-boundary.mjs` → `tools/data/zory-boundary.geojson` (z OSM, atrybucja ODbL), `tools/build-hexes.mjs` (`polygonToCells`), `backend/src/main/resources/data/hexes.json`, `HexesDataTest.java`.
- Zależy od: nic poza Etapem 0 (można zacząć równolegle z nim).
- Gotowe gdy: `./gradlew test --tests '*HexesDataTest'` → zielone (500–800 unikalnych komórek, wszystkie res 9, wszystkie 32 Żorki leżą w komórkach z listy).
- Ryzyka: Overpass/Nominatim niedostępny → granicę zapisać w repo raz, ręcznie z eksportu OSM.

**A4. API backendu**
- Cel: `GET /api/zorki`, `GET /api/hexes`, `/photos/**` działają na prawdziwych danych, z nagłówkami cache (R17).
- Zakres: `backend/src/main/java/**` (kontroler, ładowanie JSON przy starcie, walidacja), `backend/src/main/resources/static/photos/placeholder.svg`, `ApiTest.java` (MockMvc) + test kontraktu na `contracts/examples/zorki.sample.json`.
- Zależy od: A1–A3.
- Gotowe gdy: `cd backend && ./gradlew test` → zielone; `./scripts/verify.sh` → `VERIFY OK`, a `curl -s localhost:8080/api/zorki | grep -o '"nr"' | wc -l` = 32.

**A5. Biblioteka geo (front)**
- Cel: czysta logika z SPEC: haversine, reguła zbierania, wybór heksa, aktywny okrąg (R4, R5, R9, R10, R11, R8).
- Zakres: `frontend/src/geo/index.ts`, `frontend/src/geo/*.test.ts`.
- Zależy od: kontrakt `geo` (Etap 0).
- Gotowe gdy: `cd frontend && npx vitest run src/geo` → zielone, w tym przypadki brzegowe: 20 m / acc 0 → ok; 40 m / acc 20 → ok; 41 m / acc 20 → too-far; acc 51 → weak-signal; odczyt z acc > 50 → brak heksa; komórka spoza listy miasta → `null`; hintLevel 2 → r = 40.

**A6. Ekran kolekcji**
- Cel: 32 karty, zebrane w kolorze, brakujące przyciemnione, licznik X/32, karta z opisem i ciekawostką (R13–R15).
- Zakres: `frontend/src/ui/collection/**` (+ testy).
- Zależy od: kontrakty `Progress`, `Zorek`, teksty w `texts/pl.ts` (klucze z Etapu 0; nowe → zgłoszenie do C).
- Gotowe gdy: `npx vitest run src/ui/collection` → zielone (2 zebrane z 32 → licznik „2 / 32”, 30 kart przyciemnionych, ciekawostka tylko na zebranych).

**A7. Treści i zdjęcia**
- Cel: prawdziwe opisy, ciekawostki, podpowiedzi i 32 własne zdjęcia; zweryfikowane współrzędne (R19, R20).
- Zakres: `backend/src/main/resources/data/zorki.json`, `backend/src/main/resources/static/photos/*.jpg` (≤ 200 KB, dłuższy bok 1000 px), poprawki współrzędnych.
- Zależy od: A4. Teksty pisze cały zespół, commituje A.
- Gotowe gdy: `./gradlew test` → zielone z włączoną asercją „każdy `photo` istnieje na classpath”, a `grep -c 'PLACEHOLDER' backend/src/main/resources/data/zorki.json` = 0 (cel minimum na demo: 12 Żorków ze Śródmieścia).
- Ryzyka: czas obchodu miasta (Rogoźna, Rój, Kleszczów) — zacząć od dnia 1.

## Ścieżka B — mapa i rozgrywka

**B1. Mapa bazowa**
- Cel: pełnoekranowa mapa OSM wycentrowana na Żorach, z atrybucją (R1).
- Zakres: `frontend/src/map/GameMap.tsx`, `frontend/src/map/*.test.tsx`.
- Zależy od: Etap 0 (zaślepki, tryb mock).
- Gotowe gdy: `npx vitest run src/map` → zielone (render zawiera „© OpenStreetMap contributors”); `VITE_API_MOCK=1 npm run dev` pokazuje mapę.

**B2. Mgła heksów**
- Cel: nieodkryte komórki miasta przykryte półprzezroczystą mgłą, odkryte przezroczyste, poza granicą brak mgły (R3).
- Zakres: `frontend/src/map/FogLayer.tsx` (+ test), renderer canvas Leaflet.
- Zależy od: B1; `geo.hexBoundary` (zaślepka z Etapu 0 wystarcza: `h3-js.cellToBoundary`).
- Gotowe gdy: `npx vitest run src/map` → zielone (3 komórki, 1 odkryta → 2 wielokąty mgły); ręcznie: 800 komórek przesuwa się płynnie na Androidzie.
- Ryzyka: wydajność SVG przy ~600–800 wielokątach → canvas.

**B3. Okręgi i pinezki Żorków**
- Cel: okrąg 100/40 m zależnie od podpowiedzi, zawsze nad mgłą; po zebraniu pinezka z miniaturą w dokładnym miejscu; tap → `onSelect` (R7, R8, R12).
- Zakres: `frontend/src/map/ZorekMarkers.tsx` (+ test).
- Zależy od: B1, `geo.activeCircle` (zaślepka/A5).
- Gotowe gdy: `npx vitest run src/map` → zielone (hint 0 → r 100, hint 2 → r 40, zebrany → marker zdjęcia zamiast okręgu).

**B4. Stan postępu**
- Cel: wersjonowany postęp w localStorage, odporny na uszkodzone dane; podpowiedzi tylko sekwencyjnie (R8, R21).
- Zakres: `frontend/src/state/progress.ts` (+ test).
- Zależy od: kontrakt `Progress`.
- Gotowe gdy: `npx vitest run src/state` → zielone (zapis/odczyt, brak klucza → pusty stan, uszkodzony JSON → pusty stan bez wyjątku, `useHint` 0→1→2 i nie dalej, `collect` zapisuje `Date.now()`, w storage nie ma współrzędnych).

**B5. GPS i Wake Lock**
- Cel: `watchPosition` z `enableHighAccuracy`, statusy zgody, Wake Lock przy aktywnej sesji (R4, R6, R16).
- Zakres: `frontend/src/gps/usePosition.ts`, `frontend/src/gps/wakeLock.ts` (+ testy z atrapą `navigator.geolocation`).
- Zależy od: kontrakt `GpsStatus`, `PositionReading`.
- Gotowe gdy: `npx vitest run src/gps` → zielone (odmowa → `denied`, błąd pozycji → `unavailable`, odczyt → `granted` + `reading`; brak API Wake Lock nie rzuca wyjątku).

**B6. Odkrywanie i marker gracza**
- Cel: każdy odczyt z acc ≤ 50 m odkrywa heks pod graczem; marker gracza z kółkiem dokładności (R4, R5).
- Zakres: `frontend/src/state/useDiscovery.ts`, `frontend/src/map/PlayerMarker.tsx` (+ testy).
- Zależy od: B4, B5, A5 (do tego czasu zaślepka geo).
- Gotowe gdy: `npx vitest run src/state src/map` → zielone (odczyt acc 30 w mieście → komórka dopisana; acc 80 → bez zmian; poza miastem → bez zmian).

**B7. Tryb demo — tylko jeśli zostanie wybrany przy S3**
- Cel: wybrana metoda fake GPS działa na sali. Chrome DevTools → Sensors i aplikacja „mock location” na Androidzie nie wymagają kodu; kod tylko gdy wybierzemy symulację w aplikacji.
- Zakres: `frontend/src/gps/**`.
- Zależy od: decyzja przy S3.
- Gotowe gdy: `npx vitest run src/gps` → zielone (atrapa źródła pozycji włącza się tylko z flagą demo, w buildzie produkcyjnym bez flagi jest nieaktywna) + próba generalna z S3.

## Ścieżka C — integracja, nakładki UI, infra

**C1. Azure Container Apps — pierwsze wdrożenie**
- Cel: szkielet z Etapu 0 działa pod publicznym HTTPS; telefon pokazuje prośbę o lokalizację.
- Zakres: `infra/azure/setup.sh` (resource group, ACR, środowisko ACA, aplikacja z ingress external na port 8080, tożsamość OIDC dla GitHub z rolą na RG), `infra/azure/teardown.sh`, `infra/README.md`.
- Zależy od: Etap 0.
- Gotowe gdy: `curl -s -o /dev/null -w '%{http_code}' https://<fqdn>/api/zorki` → `200`.
- Ryzyka: uprawnienia w subskrypcji (tworzenie aplikacji w Entra ID dla OIDC) → fallback: sekret service principal.
- Wycofanie: `infra/azure/teardown.sh` (`az group delete -n $ACA_RG --yes`) usuwa wszystko; repo bez zmian.

**C2. Workflow wdrożenia**
- Cel: ręczny `deploy.yml` buduje obraz w ACR (tag = SHA commita) i aktualizuje aplikację; parametr `min_replicas`.
- Zakres: `.github/workflows/deploy.yml`.
- Zależy od: C1.
- Gotowe gdy: uruchomienie „Run workflow” w GitHub kończy się sukcesem, a `curl -s https://<fqdn>/api/zorki` zwraca dane z bieżącego commita.
- Wycofanie: `az containerapp revision list -n $ACA_APP -g $ACA_RG -o table`, potem `az containerapp update -n $ACA_APP -g $ACA_RG --image $ACR_NAME.azurecr.io/rozswietl-zory:<poprzedni-sha>` (lub przełączenie ruchu na poprzednią rewizję w portalu).

**C3. Nakładki UI**
- Cel: baner braku GPS z instrukcją dla Chrome na Androidzie, panel podpowiedzi (sekwencyjny), przycisk „Zbierz” w stanach ok / za daleko / „Czekam na lepszy sygnał GPS”, ekran gratulacji, nawigacja Mapa ↔ Kolekcja, krótki onboarding („nie wygaszaj ekranu”) (R8, R9, R10, R12, R16, R22).
- Zakres: `frontend/src/ui/overlays/**` (+ testy), `frontend/src/texts/pl.ts`, `frontend/src/styles/**`.
- Zależy od: kontrakty `CollectState`, `GpsStatus`.
- Gotowe gdy: `npx vitest run src/ui/overlays` → zielone (`weak-signal` → przycisk wyłączony z tekstem z `pl.ts`; podpowiedź 2 niewidoczna przed 1; `denied` → baner z instrukcją).

**C4. Integracja App**
- Cel: `App.tsx` używa prawdziwych modułów A i B zamiast zaślepek; pełna pętla: wybór Żorka → podpowiedzi → zbieranie → gratulacje → kolekcja.
- Zakres: `frontend/src/App.tsx`, `frontend/src/main.tsx`.
- Zależy od: A4, A5, B3, B4, B5, B6, C3 (do tego czasu działa na zaślepkach).
- Gotowe gdy: `./scripts/verify.sh` → `VERIFY OK` i E2E z C5 zielone.

**C5. Test E2E**
- Cel: automatyczny scenariusz gry bez wychodzenia z domu.
- Zakres: `e2e/package.json`, `e2e/playwright.config.ts`, `e2e/game.spec.ts`; job E2E w `ci.yml` (na kontenerze z `docker build`).
- Zależy od: C4.
- Gotowe gdy: `cd e2e && npx playwright test` → zielone: geolokalizacja ustawiona na Żorka nr 1 (acc 10) → heks odkryty → „Zbierz” aktywny → gratulacje → kolekcja „1 / 32” → po przeładowaniu stan zachowany; geolokalizacja z acc 80 → przycisk wyłączony; brak zgody → baner.

**C6. Gotowość do demo**
- Cel: stabilna wersja na Azure, `min_replicas=1`, kod QR, wybrana i przećwiczona metoda fake GPS.
- Zakres: `docs/DEMO.md` (scenariusz + checklista), tag `demo-rc`.
- Zależy od: S3.
- Gotowe gdy: `curl` po 30 min bez ruchu odpowiada < 2 s (brak zimnego startu); przejście checklisty z `docs/DEMO.md` na Androidzie.
- Wycofanie: deploy poprzedniego tagu przez `deploy.yml`.

---

## Punkty synchronizacji
| # | Kiedy | Co łączymy | Odpowiada | Test |
|---|---|---|---|---|
| S0 | Koniec Etapu 0 | Wszyscy robią `git pull`, ustawiają `OWNER`, hook pre-commit | C | `./scripts/verify.sh` → `VERIFY OK` u każdej osoby |
| S1 | A4 + B3 + C1 gotowe | Prawdziwe dane na mapie na Azure | C (deploy), B (sprawdzenie) | Na telefonie pod adresem ACA: mapa, mgła, 32 okręgi |
| S2 | A5 + A6 + B6 + C3 + C4 | Pełna pętla gry | B | `cd e2e && npx playwright test` zielone + ręczny scenariusz z DevTools → Sensors |
| S3 | A7 (min. Śródmieście) + C5 | Wersja do demo, test w terenie | A (teren), C (wdrożenie) | Testy manualne 1–7 z SPEC „Jak sprawdzimy” na Androidzie w Śródmieściu; decyzja o fake GPS |

## Macierz zależności (wiersz wymaga kolumny)
| Etap | Wymaga | Blokuje? | Atrapa, żeby nie czekać |
|---|---|---|---|
| A1–A3, A5, A6 | Etap 0 | — | `tools/**` można zacząć w trakcie Etapu 0 |
| B1–B5 | Etap 0 | — | Tryb `VITE_API_MOCK=1` + `contracts/examples` |
| B2, B3, B6 | A5 (`geo`) | tak | Zaślepka `geo/index.ts` z Etapu 0 (h3-js + prosta haversine) |
| B6 | B4, B5 | wewnątrz B | — |
| A6 | B4 (format `Progress`) | nie | Kontrakt `Progress` + ręcznie zbudowany obiekt w teście |
| C3 | A5 (`collectState`) | nie | Komponenty dostają `CollectState` przez props |
| C1, C2 | Etap 0 (Dockerfile) | — | Wdrażamy szkielet |
| C4 | A4, A5, B3–B6, C3 | **tak** | Do czasu gotowości `App.tsx` używa zaślepek; podmiana po kolei, moduł po module |
| C5 | C4 | tak | Spec E2E pisany wcześniej na zaślepkach, włączany w CI po C4 |
| A7 | A4 | nie | Placeholdery tekstów i `placeholder.svg` |
| S1 | A4, B3, C1 | — | — |

## Pokrycie wymagań SPEC
| Wymaganie | Etapy |
|---|---|
| R1 | B1 |
| R2 | A3 |
| R3 | B2 |
| R4, R5 | A5, B5, B6 |
| R6 | B5, C3 (onboarding) |
| R7 | A2, B3 |
| R8 | A2, A5, B3, B4, C3 |
| R9, R10 | A5, C3 |
| R11 | A5 |
| R12 | B3, C3 |
| R13–R15 | A6 |
| R16 | B5, C3 |
| R17 | Etap 0, A4 |
| R18 | Etap 0 (kontrakt), A1, A2 |
| R19, R20 | A7 |
| R21 | B4 |
| R22 | Etap 0, C3 |
| „Jak sprawdzimy” (automatyczne) | A1–A5, B4, C5 |
| „Jak sprawdzimy” (manualne) | S3, C6 |

## Zasady współpracy (jeden branch `main`)
1. **Zmieniasz tylko swoje ścieżki** (tabela własności, plik `OWNERS`). Hook `scripts/check-owner.sh` ostrzega przed commitem cudzego pliku.
2. **Zmiana w cudzym/wspólnym pliku** = wiadomość do właściciela z gotowym fragmentem. Zależności npm i `package-lock.json` zmienia tylko C, `backend/build.gradle` tylko A.
3. **Małe commity, często push:** `git pull --rebase` przed każdym pushem; push co najmniej co godzinę; nigdy `push --force`.
4. **Prefiks commita = etap:** `[B3] okręgi zależne od podpowiedzi`. Wycofanie etapu: `git log --oneline --grep '\[B3\]'` → `git revert <sha…>`.
5. **Przed pushem:** testy swojego modułu (komenda z „Gotowe gdy”). Przed integracją (S1–S3): `./scripts/verify.sh`.
6. **Czerwone CI na `main`:** autor zepsutego commita naprawia albo cofa w ciągu 15 min; inni nie pushują na czerwone (poza poprawką).
7. **Kontrakty są zamrożone po Etapie 0.** Zmiana kontraktu: zgłoszenie do C, C aktualizuje `docs/CONTRACTS.md`, `contracts/**` i `types.ts` w jednym commicie `[CONTRACT]` i ogłasza to zespołowi.
8. **Bez formatowania cudzych plików:** formatter tylko na zapisanych przez siebie plikach.
9. **Deploy tylko przez `deploy.yml`**; na demo wdrażamy z tagu `demo-rc`; od S3 wprowadzamy tylko poprawki błędów.

## Stan
### A
- Zrobione: —
- Dalej: A1, A3 (w trakcie Etapu 0, w `tools/**`)
- Blokady: —
### B
- Zrobione: —
- Dalej: prototyp mgły poza repo, potem B1
- Blokady: Etap 0
### C
- Zrobione: —
- Dalej: Etap 0
- Blokady: —

## Założenia przyjęte bez potwierdzenia
- C robi Etap 0 i jest właścicielem dokumentów oraz plików wspólnych; przydział konkretnych osób do liter A/B/C ustala zespół.
- Szkielet Gradle przenosimy do `backend/`; pakiet `hackathon.ksse.cmbtb` zostaje bez zmian.
- Logowanie GitHub → Azure przez OIDC (fallback: sekret service principal).
- Obrazy w Azure Container Registry (Basic, ~5 USD/mies.), region `polandcentral`.
- Zdjęcia w obrazie aplikacji (classpath), nie w osobnym magazynie.
- Pola w kodzie po angielsku, z mapowaniem na R18 w `docs/CONTRACTS.md`.

---

# Etap 2 — klany, posiadłości, rajdy, Żar (po hackathonie)

Źródło: `docs/SPEC.md` → „Etap 2” (R23–R59), koncepcja i liczby: `docs/GRA.md`. Etap 2 zaczyna się po S3 i demo.
Zasady współpracy, własność plików i format etapów jak wyżej. Prefiks commitów: `[E2-…]`, np. `[E2-A9] wygasanie Żaru`.
W testach czas zawsze wstrzykiwany: backend przez `java.time.Clock`, frontend przez `vi.useFakeTimers` / `page.clock`.

## Nowe ścieżki i ich właściciele
| Osoba | Nowe ścieżki |
|---|---|
| **A** | `frontend/src/score/**` (Iskry, poziom, seria), `frontend/src/daily/**` (wyzwania, Wędrujący Żorek), nowe pliki `backend/src/main/resources/data/*.json`, `tools/build-regions.mjs`, backend poza pakietem `raid` (konta, wizyty, ligi, Żar, klany, posiadłości, Węgiel, budowle, push) |
| **B** | `frontend/src/state/fog.ts` (mgła wraca), `frontend/src/state/visits.ts` (kolejka wizyt), `frontend/src/map/TerritoryLayer.tsx`, `map/HoldingsLayer.tsx`, `map/RaidOverlay.tsx`, `map/RoamingZorek.tsx`, `map/Signals.tsx`, **pakiet backendu `backend/src/main/java/**/raid/**`** z testami (rajdy) |
| **C** | `frontend/src/ui/hud/**`, `ui/challenges/**`, `ui/quiz/**`, `ui/account/**`, `ui/ranking/**`, `ui/clan/**`, `ui/holding/**`, `ui/raid/**`, `ui/moderation/**`, `frontend/public/sw.js` (Web Push), `infra/azure/postgres.sh`, `e2e/f*.spec.ts`, `e2e/fixtures/**` |

Pakiet `raid` przechodzi do B, bo A ma cały pozostały backend. `backend/build.gradle` nadal zmienia tylko A.
Kontrakty Etapu 2 (typy, `Progress` v2, endpointy) zmienia tylko C commitem `[CONTRACT]` na początku każdej fazy.

## F1 — bez kont (R23–R31)

**E2-C0. Kontrakty F1**
- Cel: `Progress` v2 (czas ostatniej wizyty per heks, „odkryte kiedykolwiek”, Iskry, seria, wyzwania, quiz, Węgiel),
  typy `Challenge`, `RoamingSpot`, `Quiz`, pole `quiz` w `Zorek`, teksty F1.
- Zakres: `frontend/src/contracts/types.ts`, `docs/CONTRACTS.md`, `contracts/examples/*.json`, `frontend/src/texts/pl.ts`.
- Zależy od: MVP ukończone (S3).
- Gotowe gdy: `cd frontend && npx vitest run` → zielone i `cd backend && ./gradlew test` → zielone (test kontraktu na nowych przykładach).

**E2-A1. Dane F1**
- Cel: `data/challenges.json` (≥ 15 szablonów), `data/roaming-spots.json` (~100 publicznych miejsc), `data/excluded-hexes.json`, quiz w `zorki.json` (R27–R29, R31).
- Zakres: `tools/**`, `backend/src/main/resources/data/*.json`, `backend/src/test/**` (`RoamingSpotsDataTest`, `ChallengesDataTest`, `ExcludedHexesDataTest`, rozszerzony `ZorkiDataTest`).
- Zależy od: E2-C0, A3.
- Gotowe gdy: `cd backend && ./gradlew test --tests '*DataTest'` → zielone:
  - miejsca: ≥ 90 unikalnych, każde w heksie miasta, żadne w heksie wyłączonym;
  - heksy wyłączone: wszystkie z siatki miasta, żaden nie jest heksem Żorka;
  - quiz: każdy z 32 Żorków ma 3–4 odpowiedzi i dokładnie jedną poprawną.

**E2-A2. Iskry, poziom, seria**
- Cel: czyste funkcje z R24–R26 i R31.
- Zakres: `frontend/src/score/**` (+ testy).
- Zależy od: E2-C0.
- Gotowe gdy: `cd frontend && npx vitest run src/score` → zielone, w tym:
  - nowy heks → 10, heks spod mgły → 5;
  - powrót do odkrytego heksa po 11 h → 0, po 12 h → 2;
  - po 150 Iskrach za heksy w dobie (nowe, spod mgły i wizyty razem) → 0;
  - seria 5 dni → ×1,25, 20 dni → ×1,5;
  - 282 Iskry → poziom 1, 283 → poziom 2;
  - 26 km/h → 0;
  - heks wyłączony → 0.

**E2-A3. Wyzwania dnia i Wędrujący Żorek (lokalnie)**
- Cel: `dailyChallenges(date)` i `roamingZorek(date)` deterministyczne z daty (R27, R28).
- Zakres: `frontend/src/daily/**` (+ testy).
- Zależy od: E2-A1.
- Gotowe gdy: `npx vitest run src/daily` → zielone, w tym:
  - ta sama data → ten sam wynik, a 30 kolejnych dni nie daje 30 identycznych wyników;
  - wtorek → start w 16:00–19:00, sobota → start w 11:00–14:00, Żorek widoczny 2 h;
  - 3 różne wyzwania dziennie, bez szablonów klanowych w F1.

**E2-B1. Postęp v2 i migracja**
- Cel: `Progress` v2 z migracją z v1 (R30).
- Zakres: `frontend/src/state/progress.ts` (+ test).
- Zależy od: E2-C0.
- Gotowe gdy: `npx vitest run src/state` → zielone, w tym:
  - v1 z 5 heksami, 2 Żorkami i podpowiedziami → v2: 5 heksów „odkryte kiedykolwiek” i z czasem wizyty = czas migracji, te same Żorki i podpowiedzi;
  - uszkodzony JSON → pusty v2 bez wyjątku;
  - w zapisanym JSON nie ma kluczy `lat` ani `lng`.

**E2-B2. Mgła wraca**
- Cel: widoczność heksa liczona z czasu ostatniej wizyty, stałe wyjątki, dwa liczniki (R23).
- Zakres: `frontend/src/state/fog.ts`, `frontend/src/map/FogLayer.tsx` (+ testy).
- Zależy od: E2-B1.
- Gotowe gdy: `npx vitest run src/state src/map` → zielone, w tym:
  - wizyta w chwili t → heks odkryty w t + 4 d 23 h, pod mgłą w t + 5 d;
  - przezroczystość mgły w t + 2 d = 0, a w t + 4 d > 0 i < pełnej;
  - heks zebranego Żorka i jego 6 sąsiadów odkryte w t + 30 d;
  - licznik „odkryte kiedykolwiek” się nie zmniejsza.

**E2-B3. Wędrujący Żorek na mapie**
- Cel: okrąg Wędrującego Żorka tylko w jego oknie czasowym, zbieranie wg R9 (R28).
- Zakres: `frontend/src/map/RoamingZorek.tsx` (+ test).
- Zależy od: E2-A3.
- Gotowe gdy: `npx vitest run src/map` → zielone (poza oknem czasowym brak okręgu, w oknie okrąg r = 100 m).

**E2-C1. UI F1**
- Cel: pasek Iskier, poziomu i serii; liczniki „rozświetlone teraz / odkryte kiedykolwiek”; panel wyzwań; quiz; baner Wędrującego Żorka; ostrzeżenie przy jeździe (R23–R29, R31).
- Zakres: `frontend/src/ui/hud/**`, `ui/challenges/**`, `ui/quiz/**`, `texts/pl.ts`, `App.tsx`.
- Zależy od: E2-A2, E2-A3, E2-B2.
- Gotowe gdy: `npx vitest run src/ui` → zielone, w tym:
  - 283 Iskry → „Poziom 2 · Iskra”;
  - quiz po odpowiedzi jest zablokowany;
  - baner Wędrującego Żorka pojawia się 15 min przed startem, a nie wcześniej.

**E2-C2. E2E F1**
- Zakres: `e2e/f1.spec.ts`.
- Zależy od: E2-C1, E2-B3.
- Gotowe gdy: `cd e2e && npx playwright test f1.spec.ts` → zielone. Scenariusz z `page.clock`:
  - wizyta w heksie → heks odkryty;
  - +5 dni → heks znów pod mgłą, a licznik „odkryte kiedykolwiek” bez zmian;
  - geolokalizacja na miejscu Wędrującego Żorka → „Zbierz” → +50 Iskier;
  - Żorek nr 1 → quiz → +20;
  - po przeładowaniu stan zachowany.

## F2 — konta i ligi (R32–R38)

**E2-C3. Baza na Azure i kontrakty F2**
- Cel: PostgreSQL Flexible (B1ms) w grupie zasobów aplikacji, połączenie z ACA przez sekrety; kontrakty endpointów kont, wizyt i rankingu.
- Zakres: `infra/azure/postgres.sh`, `infra/README.md`, `.github/workflows/deploy.yml`, `docs/CONTRACTS.md`, `contracts/**`, `types.ts`.
- Zależy od: C1, C2.
- Gotowe gdy: `curl -s https://<fqdn>/actuator/health` zwraca `"db":{"status":"UP"`.
- Wycofanie: usunięcie serwera bazy robi człowiek w portalu. Agent nie usuwa zasobów (`AGENTS.md`).

**E2-A4. Konta**
- Cel: Google, link e-mail, gość 7 dni, nick z filtrem, usuwanie konta, zgoda rodzica, import postępu (R32, R33).
- Zakres: `backend/**` poza `raid/**` (Spring Security, migracje Flyway, Testcontainers w `build.gradle`).
- Zależy od: E2-C3.
- Gotowe gdy: `cd backend && ./gradlew test --tests '*Account*'` → zielone, w tym:
  - gość po 7 dniach → 401;
  - nick z listy zakazanych → 400;
  - `DELETE /api/me` usuwa wszystkie wiersze gracza;
  - wiek < 16 bez zgody → 403;
  - import v2 → Iskry i Węgiel na serwerze równe lokalnym, a w żądaniu importu nie ma czasów wizyt per heks.

**E2-A5. Wizyty i Iskry na serwerze**
- Cel: `POST /api/visits` z walidacją i naliczaniem (R34, R35).
- Zakres: `backend/**` poza `raid/**`.
- Zależy od: E2-A4.
- Gotowe gdy: `./gradlew test --tests '*Visit*'` → zielone, w tym:
  - wizyta sprzed 11 min → odrzucona;
  - `ts` z przyszłości → odrzucona;
  - acc 51 → odrzucona;
  - skok 26 km/h → odrzucona;
  - heks wyłączony → odrzucona;
  - 16 wizyt oznaczonych jako „nowy” w dobie → 150 Iskier, nie 160;
  - po 3 wizytach gracz ma dokładnie 1 wiersz w `player_last_hex` i żadnej innej tabeli z heksami per gracz.

**E2-A6. Ligi tygodniowe**
- Cel: przydział grup w poniedziałek, awanse i spadki (R36).
- Zakres: `backend/**` poza `raid/**`.
- Zależy od: E2-A5.
- Gotowe gdy: `./gradlew test --tests '*League*'` → zielone, w tym:
  - 65 aktywnych graczy w lidze → grupy po 10–30 osób;
  - top 5 awansuje, ostatnia 5 spada, w najniższej lidze nikt nie spada;
  - gracz z 0 Iskier → brak grupy.

**E2-A7. Antycheat i Wędrujący Żorek na serwerze**
- Cel: flagi, shadow-ban, zgłoszenia; pierwsza trójka i Zbiegowisko (R37, R38).
- Zakres: `backend/**` poza `raid/**`.
- Zależy od: E2-A5.
- Gotowe gdy: `./gradlew test --tests '*Cheat*' --tests '*Roaming*'` → zielone, w tym:
  - 41 przyjętych wizyt w godzinę → flaga, a Iskry tego konta znikają z rankingu, choć gracz widzi swoje;
  - 3. łapiący dostaje 150, 4. dostaje 50;
  - przy 5 złapanych wszyscy dostają +20.

**E2-B4. Wysyłanie wizyt**
- Cel: kolejka wizyt (wysyłanie na bieżąco, porzucanie starszych niż 10 min), Iskry z serwera po zalogowaniu.
- Zakres: `frontend/src/state/visits.ts` (+ test); `frontend/src/api/**` (A) dostaje `postVisits`.
- Zależy od: E2-A5.
- Gotowe gdy: `npx vitest run src/state` → zielone, w tym:
  - brak sieci → wizyta w kolejce, po 11 min usunięta bez wysyłki;
  - odpowiedź 2xx → kolejka pusta;
  - wysłane ciało zawiera tylko `hexId`, `ts`, `accuracy`, `kind`.

**E2-C4. UI kont i rankingu**
- Cel: logowanie, gość, nick, zgoda rodzica, usuwanie konta, ekran Ranking (liga tygodnia) (R32, R36).
- Zakres: `frontend/src/ui/account/**`, `ui/ranking/**`, `texts/pl.ts`, `App.tsx`.
- Zależy od: E2-A4, E2-A6.
- Gotowe gdy: `npx vitest run src/ui/account src/ui/ranking` → zielone, w tym:
  - „Usuń konto” wymaga potwierdzenia;
  - ranking pokazuje strefę awansu (1–5) i spadku (ostatnie 5).

**E2-C5. E2E F2**
- Gotowe gdy: `cd e2e && npx playwright test f2.spec.ts` → zielone. Scenariusz:
  - gość → wizyta → Iskry w rankingu;
  - wizyta sprzed 11 min → brak Iskier;
  - usunięcie konta → brak gracza w rankingu.

## F3 — klany i Żar (R39–R44)

**E2-A8. Dzielnice gry**
- Cel: `data/regions.json` z ok. 10 dzielnicami (R41).
- Zakres: `tools/build-regions.mjs`, `backend/src/main/resources/data/regions.json`, `RegionsDataTest`.
- Zależy od: A3.
- Gotowe gdy: `./gradlew test --tests '*RegionsDataTest'` → zielone:
  - każdy heks miasta w dokładnie jednej dzielnicy;
  - 8–12 dzielnic po 40–80 heksów.

**E2-A9. Żar**
- Cel: model Żaru z R40.
- Zakres: `backend/**` poza `raid/**` (+ `HeatTest`).
- Zależy od: E2-A5.
- Gotowe gdy: `./gradlew test --tests '*HeatTest'` → zielone (krok dobowy, liczby z `docs/GRA.md` §3):
  - jedna wizyta: po 4 dniach ≥ 5, po 5 dniach < 5;
  - stan stały przy codziennej wizycie: 56,7–66,7;
  - 1 na 1: remis na 7. dzień; 2 na 1: przejęcie na 3. dzień;
  - 4. wizyta klanu w heksie w dobie → bez zmian;
  - wizyta o 23:30 → bez zmian;
  - maksimum 100;
  - heks bez wizyt od 14 dni → +20;
  - gracz bez klanu → lider −5, brak własnego Żaru.

**E2-A10. Klany**
- Cel: zakładanie, dołączanie kodem, role, zmiana klanu, kolory, cel tygodnia (R39).
- Zakres: `backend/**` poza `raid/**`.
- Zależy od: E2-A4.
- Gotowe gdy: `./gradlew test --tests '*Clan*'` → zielone, w tym:
  - 31. osoba → 409;
  - zmiana klanu po 13 dniach → 409;
  - zmiana w ostatnim tygodniu sezonu → 409;
  - zajęty kolor → 409;
  - Członek nie może nadać roli → 403.

**E2-A11. Strażnicy, Blask, sezony**
- Cel: nocny snapshot Blasku, Strażnicy, reset sezonu, Galeria Sław, Żar ×2 w ostatnim tygodniu (R41–R43).
- Zakres: `backend/**` poza `raid/**`.
- Zależy od: E2-A8, E2-A9, E2-A10.
- Gotowe gdy: `./gradlew test --tests '*Season*' --tests '*Glow*'` → zielone, w tym:
  - 24% heksów dzielnicy → brak Strażnika, 25% i najwięcej heksów → Strażnik;
  - Blask = heksy + 25 × dzielnice;
  - reset zeruje Żar i Blask, a poziom, Węgiel w portfelu i kolekcja zostają.

**E2-B5. Mapa terytorium i sygnały**
- Cel: kolory Żaru tylko na heksach odkrytych przez gracza (R23), odświeżanie 60 s, sygnały klanu (R44).
- Zakres: `frontend/src/map/TerritoryLayer.tsx`, `map/Signals.tsx` (+ testy).
- Zależy od: E2-A9, E2-B2, kontrakt `GET /api/territory`.
- Gotowe gdy: `npx vitest run src/map` → zielone, w tym:
  - 3 heksy klanu X (2 odkryte, 1 pod mgłą) → 2 wielokąty w kolorze X;
  - sygnał innego klanu nie jest renderowany.

**E2-C6. UI klanów i rankingów**
- Cel: ekran klanu (kod, QR, herb, role, cel tygodnia), rankingi klanów i dzielnic, Galeria Sław (R39, R42).
- Zakres: `frontend/src/ui/clan/**`, `ui/ranking/**`, `texts/pl.ts`.
- Zależy od: E2-A10, E2-A11.
- Gotowe gdy: `npx vitest run src/ui/clan src/ui/ranking` → zielone (Członek nie widzi przycisku zmiany ról; Dowódca widzi).

**E2-C7. E2E F3**
- Gotowe gdy: `cd e2e && npx playwright test f3.spec.ts` → zielone. Scenariusz na dwóch kontekstach przeglądarki:
  - gracz klanu X wchodzi do heksa → heks w kolorze X;
  - gracz klanu Y wchodzi do tego samego heksa (X: 10 − 5 = 5, Y: 10) → heks w kolorze Y po odświeżeniu.

## F4 — posiadłości i rajdy (R45–R54)

**E2-C8. Kontrakty F4 i Web Push**
- Cel: kontrakty posiadłości, budowli, rajdów i powiadomień; service worker z obsługą push; klucze VAPID jako sekrety aplikacji.
- Zakres: `docs/CONTRACTS.md`, `contracts/**`, `frontend/src/contracts/types.ts`, `frontend/public/sw.js`, `infra/**`.
- Zależy od: S6.
- Gotowe gdy: `cd frontend && npx vitest run` i `cd backend && ./gradlew test` → zielone (testy kontraktu na przykładach F4).

**E2-A12. Obecność i posiadłości**
- Cel: obecność, przejęcie, limity, tarcza nowicjusza, utrzymanie, porzucenie, odejście z klanu, ukrywanie nicku (R45–R48).
- Zakres: `backend/**` poza `raid/**`.
- Zależy od: E2-C8, E2-A9, E2-A10.
- Gotowe gdy: `./gradlew test --tests '*Holding*' --tests '*Presence*'` → zielone, w tym:
  - wizyta 3 min temu → brak obecności (403);
  - 6. posiadłość gracza w klanie → 409, 2. bez klanu → 409;
  - heks Żorka → 409;
  - heks kontrolowany przez inny klan → 409;
  - pierwsza posiadłość: +200 Węgla, tarcza 7 dni;
  - bez wizyty 5 d → wygasła (obrona ×0,5), 10 d → wolna;
  - porzucenie → zwrot 50%, ponowne przejęcie po 6 dniach → 409;
  - `GET /api/territory` dla innego klanu nie zawiera nicku właściciela.

**E2-A13. Węgiel i budowle**
- Cel: produkcja, magazyn, zbieranie, budowa i ulepszanie, Latarnia, Chorągiew, przegląd zimowy (R49, R50, R43).
- Zakres: `backend/**` poza `raid/**`.
- Zależy od: E2-A12.
- Gotowe gdy: `./gradlew test --tests '*Coal*' --tests '*Building*'` → zielone, w tym:
  - Kuźnia 1 przez 30 h bez Spichlerza → magazyn 100 (limit);
  - Kuźnia 3 i Spichlerz 2 przez 10 h → 150;
  - zbieranie bez obecności → 403;
  - Strażnica 2 przy Palenisku 1 → 409;
  - koszt poziomu 3 = 900, gotowe po 9 h;
  - druga Chorągiew w klanie → 409;
  - przegląd zimowy: poziom 3 → 2, poziom 1 → 1.

**E2-B6. Rajdy (backend, pakiet `raid`)**
- Cel: zwołanie, dołączanie, rozstrzygnięcie, łup, przejęcie, tarcza, Odwet (R51–R53).
  Długość lobby z konfiguracji (`game.raid.lobby`, domyślnie 10 min).
- Zakres: `backend/src/main/java/**/raid/**`, `backend/src/test/**/raid/**`.
- Zależy od: E2-A12, E2-A13.
- Gotowe gdy: `./gradlew test --tests '*Raid*'` → zielone, w tym:
  - Członek zwołuje → 403;
  - 2 z 6 sąsiadów z Żarem atakującego → 409;
  - 23:30 → 409;
  - 6. rajd klanu w dobie → 409;
  - cel z tarczą → 409;
  - obrona: nowa posiadłość 50, średnia 185, twierdza 420, twierdza wygasła 210;
  - 5 graczy poz. 25 przy 6 sąsiadach → przegrana (400);
  - 6 graczy → wygrana (480);
  - wsparcie z sąsiedniego heksa liczy się ×0,5;
  - za mało osób w heksie celu (Palenisko 5, 2 osoby) → rajd anulowany;
  - wygrana przy magazynie 400 i Spichlerzu 2 → łup 96 (po 48 na dwóch uczestników), tarcza 24 h, +50 Iskier na uczestnika;
  - wygrana przy Żarze atakującego w heksie celu → posiadłość przepada, zwrot 50%;
  - przegrana → kolejny rajd na ten cel w ciągu 1 h → 409;
  - Odwet → +20% przez 24 h.

**E2-A14. Powiadomienia push**
- Cel: subskrypcje i wysyłka powiadomień z R54.
- Zakres: `backend/**` poza `raid/**`.
- Zależy od: E2-C8, E2-B6.
- Gotowe gdy: `./gradlew test --tests '*Push*'` → zielone, w tym:
  - zwołanie rajdu → powiadomienia tylko do członków klanu z subskrypcją;
  - właściciel bez Latarni dostaje tylko wynik, z Latarnią także zwołanie;
  - wygasanie posiadłości → powiadomienie dzień wcześniej.

**E2-B7. Mapa posiadłości i rajdów**
- Cel: posiadłości i poziomy budowli na odkrytych heksach, nakładka trwającego rajdu, odświeżanie co 10 s w rajdzie (R44).
- Zakres: `frontend/src/map/HoldingsLayer.tsx`, `map/RaidOverlay.tsx` (+ testy).
- Zależy od: E2-A12, E2-B6.
- Gotowe gdy: `npx vitest run src/map` → zielone, w tym:
  - posiadłość w heksie pod mgłą → nierenderowana;
  - posiadłość innego klanu → bez nicku;
  - trwający rajd → licznik czasu i liczba uczestników.

**E2-C9. UI posiadłości i rajdów**
- Cel: przejęcie, budowa, zbieranie Węgla, lobby rajdu (dołącz w heksie / jako wsparcie), wynik rajdu, ustawienia powiadomień (R45–R54).
- Zakres: `frontend/src/ui/holding/**`, `ui/raid/**`, `texts/pl.ts`, `App.tsx`.
- Zależy od: E2-A12, E2-A13, E2-B6.
- Gotowe gdy: `npx vitest run src/ui/holding src/ui/raid` → zielone, w tym:
  - przycisk „Zbuduj” nieaktywny przy braku Węgla albo poziomie > Paleniska;
  - lobby pokazuje „Potrzeba jeszcze N osób w heksie”.

**E2-C10. E2E F4**
- Zakres: `e2e/f4.spec.ts`, `e2e/fixtures/**` (stan bazy: posiadłość klanu Y bez tarczy, Żar klanu X w 3 sąsiadach).
- Backend w profilu `e2e` z `game.raid.lobby=10s`.
- Gotowe gdy: `cd e2e && npx playwright test f4.spec.ts` → zielone. Scenariusz na trzech kontekstach:
  - gracz Y przejmuje posiadłość;
  - gracze X1 i X2 (poz. 10) w heksie celu zwołują i dołączają do rajdu;
  - wynik „Wygrana”, a posiadłość Y ma tarczę;
  - drugi rajd → komunikat o tarczy.

## F5 — miasto (R55–R59)
Etapy rozpisujemy w pełnym formacie dopiero po pilotażu F4 i rozmowach z partnerami.

| Etap | Cel | Właściciel | Gotowe gdy (szkic) |
|---|---|---|---|
| E2-A15 | Przewodnik: QR, gość 48 h, wspólny spacer, odznaki, ranking gości (R55) | A (backend), C (UI) | `./gradlew test --tests '*Guide*'`: gość po 49 h → Żar bez klanu mieszkańca; 4. wspólna godzina w dobie → 0 Iskier |
| E2-A16 | Partnerzy i wydarzenia: `partners.json`, `events.json`, kody tygodniowe, Noc Płomieni (R56, R57) | A | `./gradlew test --tests '*Stamp*' --tests '*Event*'`: kod z poprzedniego tygodnia → 400; druga pieczątka w dobie → 0; wydarzenie poza `availableFrom/To` → 0 |
| E2-A17 | Bingo tygodnia (R58) | A (logika), C (UI) | `npx vitest run src/daily`: linia → 150, cała plansza → 400 |
| E2-A18 | Trasy mieszkańców i moderacja (R59) | A (backend), C (`ui/moderation/**`) | `./gradlew test --tests '*Route*'`: poziom 14 → 403; trasa przed akceptacją niewidoczna; przejście przez autora → 0 Iskier |

## Punkty synchronizacji Etapu 2
| # | Kiedy | Co łączymy | Test |
|---|---|---|---|
| S4 | E2-A1–A3, E2-B1–B3, E2-C1 | F1 na Azure | `cd e2e && npx playwright test f1.spec.ts` zielone + tydzień gry w zespole |
| S5 | E2-A4–A7, E2-B4, E2-C3–C4 | F2; polityka prywatności opublikowana | `npx playwright test f2.spec.ts` zielone; `/actuator/health` z bazą `UP` |
| S6 | E2-A8–A11, E2-B5, E2-C6 | F3: pilotaż Żaru w jednej dzielnicy, 2 tygodnie | `npx playwright test f3.spec.ts` zielone; decyzja o tempie wygasania |
| S7 | E2-A12–A14, E2-B6–B7, E2-C8–C9 | F4: pilotaż posiadłości i rajdów w jednej dzielnicy, 2–4 tygodnie | `npx playwright test f4.spec.ts` zielone; decyzja o ekonomii i wzorze rajdu |

## Pokrycie wymagań Etapu 2
| Wymaganie | Etapy |
|---|---|
| R23 | E2-B2, E2-C1 |
| R24–R26 | E2-A2, E2-C1 |
| R27, R28 | E2-A1, E2-A3, E2-B3, E2-C1 |
| R29 | E2-A1, E2-C1 |
| R30 | E2-C0, E2-B1 |
| R31 | E2-A1, E2-A2, E2-C1 |
| R32, R33 | E2-A4, E2-C4 |
| R34, R35 | E2-A5, E2-B4 |
| R36 | E2-A6, E2-C4 |
| R37, R38 | E2-A7 |
| R39 | E2-A10, E2-C6 |
| R40 | E2-A9 |
| R41–R43 | E2-A8, E2-A11, E2-A13 (przegląd zimowy), E2-C6 |
| R44 | E2-B5, E2-B7 |
| R45–R48 | E2-A12, E2-C9 |
| R49, R50 | E2-A13, E2-C9 |
| R51–R53 | E2-B6, E2-B7, E2-C9 |
| R54 | E2-C8, E2-A14 |
| R55–R59 | E2-A15–E2-A18 |

## Stan Etapu 2
### A
- Zrobione: —
- Dalej: E2-A1 po S3
- Blokady: MVP (S3)
### B
- Zrobione: —
- Dalej: E2-B1 po E2-C0
- Blokady: E2-C0
### C
- Zrobione: koncepcja (`docs/GRA.md`), wymagania (SPEC R23–R59), plan Etapu 2
- Dalej: E2-C0 po S3
- Blokady: MVP (S3)

## Założenia Etapu 2 przyjęte bez potwierdzenia
- Etap 2 robi ten sam zespół A/B/C. A ma największe obciążenie (backend poza rajdami), dlatego rajdy (pakiet `raid`)
  przechodzą do B. Jeśli to za mało, przed F4 dobieramy osobę.
- Testy backendu z bazą używają Testcontainers (PostgreSQL) i wymagają działającego Dockera lokalnie i w CI.
- Mgła jest tylko widokiem po stronie klienta. Serwer zwraca terytorium z `bbox` bez względu na mgłę gracza.
- Lista dzielnic gry, nazwy sezonów, polityka prywatności i zasady moderacji wymagają decyzji zespołu i miasta.
