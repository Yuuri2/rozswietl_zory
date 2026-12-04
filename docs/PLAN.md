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
