# Rozświetl Żory — plan implementacji MVP (3 równoległe sesje AI)

Źródło wymagań: `docs/SPEC.md` (R1–R26). Plan niczego w SPEC nie zmienia, tylko doprecyzowuje technikę.
Wykonanie: **sesja główna** robi Etap 0 (szkielet i kontrakty), potem **3 sesje AI (A, B, C) pracują równolegle**,
każda w swoim katalogu gita, na rozłącznych plikach. Sesja główna scala ich pracę w punktach synchronizacji.

## Decyzje techniczne
| Temat | Decyzja |
|---|---|
| Układ repo | `backend/` (Gradle, Spring Boot 4, Java 25), `frontend/` (Vite + React + TS), `tools/` (skrypty Node generujące dane), `infra/azure/`, `e2e/` |
| Backend | Spring Web MVC, `JdbcClient`, Flyway, PostgreSQL; czas przez bean `java.time.Clock`; liczby gry w `game.*` (`@ConfigurationProperties`) |
| Testy backendu | JUnit 5 + MockMvc + Testcontainers (PostgreSQL); czas przez `MutableClock` w testach |
| Frontend | React 19 + Vite + TS, react-leaflet, h3-js, Vitest + Testing Library (jsdom); bez routera (stan widoku w `App.tsx`) |
| Tryb mock frontu | `VITE_API_MOCK=1` → odpowiedzi z `contracts/examples/*.json`; B i C pracują bez backendu do S1 |
| Build | Wieloetapowy `Dockerfile`: `frontend` (npm ci, vitest, vite build) → `backend` (gradlew build) → runtime JRE 25 |
| Serwowanie | Jeden kontener: Spring serwuje `/api/**`, `/data/**`, `/photos/**` i zbudowany front |
| Hosting | Azure Container Apps + Azure Database for PostgreSQL Flexible (B1ms), ACR; skrypty w `infra/azure/`, uruchamia człowiek (`az login`) |
| JDK | Plugin `org.gradle.toolchains.foojay-resolver-convention` — Gradle sam pobiera JDK 25 (lokalnie jest Java 27) |
| Node | Node 22 LTS (instaluje człowiek przed Etapem 0) |

## Podział własności
Zasada: każdy plik ma dokładnie jednego właściciela. Plik `OWNERS` (Etap 0) zapisuje to jako wzorce ścieżek, a hook
`.claude/hooks/owner-only.sh` blokuje sesji zapis poza jej ścieżkami (rola sesji w zmiennej `OWNER`).

| Rola | Zakres | Ścieżki (wyłącznie) |
|---|---|---|
| **A** | Backend gry + dane | `backend/**` **poza** pakietami `guild/` i `ranking/` (i ich testami) oraz migracjami `V1_2*`; `tools/**`; `docs/status/A.md` |
| **B** | Mapa, GPS, stan gry, klient API | `frontend/src/api/**`, `frontend/src/state/**`, `frontend/src/gps/**`, `frontend/src/geo/**`, `frontend/src/map/**`; `docs/status/B.md` |
| **C** | UI, gildie i ranking (backend), integracja, infra | `frontend/src/ui/**`, `frontend/src/texts/**`, `frontend/src/styles/**`, `frontend/src/App.tsx`, `frontend/src/main.tsx`, pliki bezpośrednio w `frontend/` (`package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig*.json`, `index.html`…), `frontend/public/**`; `backend/src/main/java/**/guild/**`, `backend/src/main/java/**/ranking/**`, odpowiadające im testy, migracje `backend/src/main/resources/db/migration/V1_2*`; `infra/**`, `Dockerfile`, `.dockerignore`, `.github/**`, `scripts/**`, `e2e/**`; `docs/status/C.md` |
| **Główna** | Etap 0, kontrakty, scalanie | `contracts/**`, `frontend/src/contracts/**`, `docs/**` (poza `docs/status/*` i `docs/requests/*`), `OWNERS`, `.claude/**`, `AGENTS.md`, `README.md`, `MVP.md`, `.gitignore`, `.gitattributes`, `backend/src/main/resources/db/migration/V1__schema.sql`, `docker-compose.dev.yml` |

Pliki wspólne, których nie zmienia żadna z sesji A/B/C: kontrakty, schemat `V1__schema.sql`, `OWNERS`, instrukcje.
Zmianę zgłasza się w `docs/requests/` (niżej). Wykonuje ją sesja główna albo człowiek.

**Obciążenie (szacunek):**
- Etap 0: ~2 h (sesja główna).
- A: ~6 h. Ma najwięcej logiki, ale logika jest w jednym miejscu i bez integracji UI.
- B: ~5 h.
- C: ~6 h, w tym przygotowanie Azure.

## Praca równoległa 3 sesji AI
1. **Osobne katalogi gita.** `scripts/worktrees.sh` (Etap 0) tworzy `../rz-A`, `../rz-B` i `../rz-C` na branchach
   `agent/A`, `agent/B` i `agent/C` od `main` po Etapie 0. Każda sesja pracuje tylko w swoim katalogu.
2. **Rola sesji.** Sesję uruchamia się w jej katalogu z `OWNER=A` (albo B, C), np. `cd ../rz-A && OWNER=A claude`.
   Hook `owner-only.sh` blokuje zapis poza ścieżkami roli. Bez `OWNER` (sesja główna) hook nie blokuje.
3. **Porty.** Nie ma dwóch procesów na tym samym porcie:
   | Sesja | Backend | Frontend (dev) | Baza dev (docker compose) |
   |---|---|---|---|
   | A | 8081 | — | `rz_a` na 5432 |
   | B | — | 5174 (mock) | — |
   | C | 8083 (tylko testy gildii i rankingu) | 5175 (mock) | `rz_c` na 5432 |
   | Główna (scalanie) | 8080 | 5173 | `rz_main` na 5432 |
4. **Prośby między sesjami.** Sesje nie rozmawiają ze sobą bezpośrednio.
   - Gdy sesja potrzebuje zmiany w cudzym lub wspólnym pliku, tworzy plik `docs/requests/<OD>-do-<DO>-<nr>.md`
     z opisem i gotowym diffem, a do tego czasu pracuje na zaślepce.
   - Każda sesja na początku każdego etapu czyta `docs/requests/*-do-<SWOJA_ROLA>-*.md` (po `git fetch` i
     `git merge main`) i zapisuje wykonanie w swoim pliku statusu.
5. **Status.** Każda sesja prowadzi tylko swój plik `docs/status/<ROLA>.md`: zrobione etapy (z wynikiem komendy
   „Gotowe gdy”), bieżący etap, blokady, wysłane prośby.
6. **Commity.** Zgodnie z `AGENTS.md`: bez commitów bez zgody człowieka.
   - Człowiek może dać zgodę z góry w prompcie startowym, na commity **tylko na własnym branchu** po zielonym etapie,
     z prefiksem etapu, np. `[A3] eventy`.
   - Push i scalanie do `main` robi sesja główna albo człowiek.
7. **Scalanie.** W punktach S1–S3 sesja główna robi `git merge agent/A agent/B agent/C` do `main`. Dzięki rozłącznej
   własności scalanie nie ma konfliktów. Po scaleniu każda sesja robi `git merge main` u siebie.
8. **Zgody na Dockera.** Testy z Testcontainers i `docker compose` uruchamiają kontenery. Zgodnie z `AGENTS.md` wymagają
   zgody człowieka, którą może on dać w prompcie startowym sesji. Bez zgody testy backendu kończą się werdyktem CZĘŚCIOWO.

## Kontrakty (Etap 0; potem zmienia je tylko sesja główna, commitem `[CONTRACT]`)
1. **`docs/CONTRACTS.md`**: wszystko poniżej, z przykładami.
2. **REST API**:
   - prefiks `/api`, JSON, UTF-8;
   - autoryzacja nagłówkiem `X-Player-Token` (oprócz `POST /api/players` i danych statycznych);
   - błędy: `{ "error": "<KOD>", "message": "<tekst>" }` z kodem HTTP 400/401/403/404/409.

   | Metoda i ścieżka | Wejście | Wynik | Właściciel |
   |---|---|---|---|
   | `POST /api/players` | `{nick}` | `201 {player:{id,nick}, token}`; `409 NICK_TAKEN`, `400 INVALID` | A |
   | `GET /api/me` | — | `Me` | A |
   | `GET /api/hexes` | — | `{resolution: 9, cells: string[]}` | A |
   | `GET /api/zorki` | — | `Zorek[]` (32, po `nr`) | A |
   | `POST /api/visits` | `{hex, accuracy}` | `VisitResult` | A |
   | `GET /api/me/revealed` | — | `{hexes: [{hex, until}]}` | A |
   | `GET /api/events` | — | `GameEvent[]` (aktywne) | A |
   | `POST /api/zorki/{id}/collect` | — | `{points, balance, firstTime, nextAt}` | A |
   | `GET /api/territory` | — | `TerritoryHex[]` | A |
   | `POST /api/hexes/{hex}/claim` | — | `OwnedHex` | A |
   | `POST /api/hexes/{hex}/upgrade` | `{path: "INCOME"\|"DEFENSE"}` | `{hex: OwnedHex, balance}` | A |
   | `POST /api/hexes/{hex}/attack` | `{points}` | `{captured, damage, defense, balance}` | A |
   | `DELETE /api/hexes/{hex}` | — | `204` | A |
   | `GET /api/guilds/mine` | — | `Guild` albo `404` | C |
   | `POST /api/guilds` | `{name}` | `201 Guild`; `409 NAME_TAKEN` | C |
   | `POST /api/guilds/join` | `{code}` | `Guild`; `409 GUILD_FULL`, `404` | C |
   | `POST /api/guilds/leave` | — | `204` | C |
   | `GET /api/ranking` | — | `{players: [{nick, total, guildName}], guilds: [{name, color, hexCount, total}]}` | C |

   Kody błędów: `NOT_PRESENT`, `LIMIT_REACHED`, `NOT_ENOUGH_POINTS`, `SHIELDED`, `SAME_GUILD`, `PATH_LOCKED`,
   `MAX_LEVEL`, `COOLDOWN`, `NOT_FREE`, `ZOREK_HEX`, `NOT_OWNER`, `NOT_IN_CITY`, `NICK_TAKEN`, `NAME_TAKEN`,
   `GUILD_FULL`, `ALREADY_IN_GUILD`, `INVALID`.
3. **Typy** (`frontend/src/contracts/types.ts` i rekordy Java):
   - `Me { id, nick, balance, total, guild: GuildRef|null, hexes: OwnedHex[], collection: Record<zorekId, string /*ISO*/>, cooldowns: Record<zorekId, string /*ISO*/> }`;
   - `GuildRef { id, name, color }`;
   - `Guild { id, name, color, code, members: [{nick, hexCount}], hexCount }`;
   - `Zorek { id, nr, name, lat, lng, hex, description, funFact, photo: string|null }`;
   - `VisitResult { accepted, discovered, points, eventBonus, multiplier, balance, revealedUntil }`;
   - `GameEvent { hex, multiplier: 2|3|5, startsAt, endsAt }`;
   - `OwnedHex { hex, path: "INCOME"|"DEFENSE"|null, level, incomePerHour, defense, damage, shieldUntil, claimedAt }`;
   - `TerritoryHex { hex, guild: GuildRef|null, ownerNick: string|null /* tylko dla własnej gildii */, path, level, defense, damage, shieldUntil }`;
   - front dodatkowo: `PositionReading { lat, lng, accuracy, timestamp }`, `GpsStatus = 'pending'|'granted'|'denied'|'unavailable'`.
4. **Schemat bazy `V1__schema.sql`** (Etap 0):
   - `players(id uuid pk, nick unique, token_hash, balance, total, guild_id null, created_at)`;
   - `player_last_hex(player_id pk, hex, at)`;
   - `visits(player_id, hex, last_visit, pk(player_id, hex))`;
   - `event_claims(player_id, event_hour, hex, pk)`;
   - `zorek_collections(player_id, zorek_id, first_at, last_at, pk)`;
   - `owned_hexes(hex pk, owner_id, claimed_at, path null, level, damage, damage_until, shield_until, settled_at)`;
   - `guilds(id uuid pk, name unique, color unique, code unique, created_at)`.

   Kolejne migracje: A → `V1_1NN__opis.sql`, C → `V1_2NN__opis.sql`, `spring.flyway.out-of-order=true`.
5. **Konfiguracja `game.*`** w `application.yaml` (Etap 0, wartości z SPEC R26), np. `game.reveal-hours=12`,
   `game.discovery-points=10`, `game.events.count=5`, `game.events.multipliers=2,3,5`, `game.zorek.points=50`,
   `game.zorek.cooldown-hours=4`, `game.hex.max-per-player=5`, `game.hex.base-income=5`, `game.hex.decay-per-day=0.05`,
   `game.hex.upgrade-cost-factor=50`, `game.hex.base-defense=50`, `game.hex.defense-per-level=100`, `game.hex.shield-minutes=30`,
   `game.hex.damage-minutes=60`, `game.presence-minutes=2`, `game.guild.max-members=30`.
6. **Interfejsy między pakietami backendu** (Etap 0, z naiwną implementacją):
   - `CurrentPlayer` (A): rozwiązywanie gracza z tokenu, wspólne dla A i C;
   - `IncomeSettler.settleAll()` (A): rozliczenie przychodu przed liczeniem rankingu (C).
7. **Przykłady** `contracts/examples/*.json` dla każdej odpowiedzi API (używa ich tryb mock frontu i testy kontraktu backendu).
8. **Teksty**: `frontend/src/texts/pl.ts` (C) ze wszystkimi kluczami ekranów i kodów błędów. B nie potrzebuje własnych tekstów,
   bo mapa nie ma napisów poza atrybucją.

---

## Etap 0 — szkielet i kontrakty (sesja główna)
- **Cel:** repo w docelowej strukturze z kontraktami, zaślepkami, hookiem właścicieli i skryptem worktree, żeby A, B i C
  mogły od razu pracować równolegle.
- **Zakres:**
  - `git mv` szkieletu Gradle do `backend/`: plugin foojay, zależności (webmvc, jdbc, flyway + `flyway-database-postgresql`,
    postgresql, validation, testcontainers-postgresql, starter testowy MockMvc);
  - `application.yaml` z `game.*`, `V1__schema.sql`, `common/` (obsługa błędów, `Clock`, `CurrentPlayer`, `IncomeSettler`),
    test `ContextLoadsTest` na Testcontainers;
  - `frontend/`: Vite + React + TS, zależności (`react-leaflet`, `leaflet`, `h3-js`, `vitest`, `@testing-library/react`,
    `jsdom`), proxy `/api` → `localhost:8080`, `contracts/types.ts`, tryb mock, `texts/pl.ts`, `App.tsx` z widokami
    `map | guild | ranking | collection` i zaślepkami komponentów B i C (ustalone propsy);
  - `contracts/examples/*.json`, `docs/CONTRACTS.md`;
  - `OWNERS`, `.claude/hooks/owner-only.sh` (rejestracja w `.claude/settings.json`), `scripts/worktrees.sh`,
    `docs/status/{A,B,C}.md`, `docs/requests/README.md`;
  - `Dockerfile`, `.dockerignore`, `docker-compose.dev.yml` (PostgreSQL), `scripts/verify.sh`;
  - aktualizacja komend w `AGENTS.md`.
- **Zależy od:** Node 22 zainstalowany przez człowieka.
- **Gotowe gdy:**
  - `cd backend && ./gradlew test` → zielone (za zgodą na Testcontainers);
  - `cd frontend && npx vitest run && npm run build` → zielone;
  - `OWNER=B` + próba zapisu `backend/x` → hook blokuje (test hooka w `scripts/test-owner-hook.sh`);
  - `scripts/worktrees.sh --dry-run` wypisuje 3 katalogi i branche.
- **Wycofanie:** `git revert` commitów `[E0]`.

## Ścieżka A — backend gry i dane

**A1. Dane: siatka heksów i Żorki**
- Cel: `data/hexes.json` (H3 res 9, środek w granicy Żor) i `data/zorki.json` (32 Żorki z liczbami dziesiętnymi i heksem); `GET /api/hexes`, `GET /api/zorki` (R2, R23).
- Zakres: `tools/fetch-boundary.mjs` → `tools/data/zory-boundary.geojson`, `tools/build-hexes.mjs`, `tools/import-zorki.mjs` (źródło: `src/main/resources/zorki.json` po przeniesieniu do `backend/`), pliki danych, kontroler danych, `DataTest`, `StaticApiTest`.
- Zależy od: Etap 0.
- Gotowe gdy: `cd backend && ./gradlew test --tests '*DataTest' --tests '*StaticApiTest'` → zielone:
  - 500–800 unikalnych komórek res 9;
  - 32 Żorki, unikalne id, współrzędne w bbox 50,00–50,07 N / 18,60–18,76 E;
  - każdy heks Żorka jest w siatce;
  - `GET /api/zorki` → 32 elementy po `nr`.
- Ryzyka: Overpass niedostępny → granica zapisana raz w repo; w ostateczności prostokąt Żor (zgłosić w statusie).

**A2. Gracze, token, wizyty, mgła**
- Cel: `POST /api/players`, autoryzacja tokenem, `GET /api/me`, `POST /api/visits` (odkrycie co 12 h, 10 pkt, obecność), `GET /api/me/revealed`, sprzątanie wizyt > 12 h (R3, R4, R6, R9, R20, R24).
- Zakres: pakiety `player/`, `visit/`, `common/` (A), migracje `V1_1NN`, testy.
- Zależy od: A1.
- Gotowe gdy: `./gradlew test --tests '*PlayerApiTest' --tests '*VisitTest'` → zielone, w tym:
  - nick 2 znaki → 400, zajęty → 409, brak tokenu → 401;
  - wizyta w t → 10 pkt, w t + 11 h 59 min → 0, w t + 12 h → 10;
  - accuracy 51 → 400 `INVALID`;
  - heks spoza miasta → 400 `NOT_IN_CITY`;
  - `revealed.until` = ostatnia wizyta + 12 h;
  - po sprzątaniu w t + 12 h 1 min brak wiersza w `visits`;
  - w bazie token tylko jako skrót.

**A3. Eventy i Żorki**
- Cel: generator eventów (deterministyczny z godziny), `GET /api/events`, bonus w wizycie, `POST /api/zorki/{id}/collect`, kolekcja i cooldowny w `Me` (R7, R8).
- Zakres: pakiety `event/`, `zorek/`, testy.
- Zależy od: A2.
- Gotowe gdy: `./gradlew test --tests '*EventTest' --tests '*ZorekTest'` → zielone, w tym:
  - ta sama godzina → te same 5 heksów i mnożniki, żaden w heksie Żorka, bez powtórzeń;
  - inna godzina → inny zestaw;
  - pierwsza wizyta w heksie eventu ×3 → bonus 60, druga → 0;
  - odkrycie w heksie eventu ×3 → 30;
  - odbiór → 50, po 3 h 59 min → 409 `COOLDOWN`, po 4 h → 50;
  - bez obecności → 403 `NOT_PRESENT`;
  - pierwszy odbiór → wpis w `collection`.

**A4. Heksy graczy: przejęcie, przychód, ulepszenia, atak**
- Cel: claim, przychód z dziennym spadkiem (rozliczany leniwie), ulepszenia z wykluczającymi się ścieżkami, atak z uszkodzeniami i tarczą, porzucenie, `GET /api/territory`, prawdziwe `IncomeSettler` (R10–R14, R16, R17).
- Zakres: pakiet `hex/`, testy.
- Zależy od: A2 (A3 niekonieczne).
- Gotowe gdy: `./gradlew test --tests '*HexTest' --tests '*TerritoryTest'` → zielone, w tym:
  - przejęcie: bez obecności → 403, heks Żorka → 409 `ZOREK_HEX`, zajęty → 409 `NOT_FREE`, 6. heks → 409 `LIMIT_REACHED`;
  - przychód bez ulepszeń: 1. doba 120, 2. doba 114, łącznie po 20 dniach 1260, w 21. dobie 0;
  - po zmianie właściciela 5 pkt/h od nowa;
  - ulepszenia: koszty 50/200/450/800/1250; Obrona → Przychód → 409 `PATH_LOCKED`; poziom 6 → 409 `MAX_LEVEL`;
    brak salda → 409 `NOT_ENOUGH_POINTS`; obrona poziomu 3 = 350; przychód poziomu 5 = 17,5 pkt/h;
  - atak (obrona 50):
    - atak 50 → porażka, uszkodzenia 50, saldo −50;
    - atak 1 w ciągu 60 min → przejęcie, poziom 0, tarcza 30 min;
    - atak w czasie tarczy → 409 `SHIELDED`;
    - atak 1 po 61 min od porażki → porażka;
    - atak na heks członka tej samej gildii → 409 `SAME_GUILD`;
  - `GET /api/territory` dla gracza z innej gildii → `ownerNick: null`, dla własnej → nick.

## Ścieżka B — mapa, GPS, stan gry

**B1. Klient API i sesja**
- Cel: wywołania wszystkich endpointów z kontraktu, nagłówek tokenu, obsługa błędów z kodami, tryb mock, token w `localStorage` (R20).
- Zakres: `frontend/src/api/**`, `frontend/src/state/session.ts` (+ testy).
- Zależy od: Etap 0.
- Gotowe gdy: `cd frontend && npx vitest run src/api src/state` → zielone, w tym:
  - żądanie zawiera `X-Player-Token`;
  - odpowiedź `409 {error:"SHIELDED"}` → wyjątek z `code === "SHIELDED"`;
  - tryb mock zwraca dane z `contracts/examples`;
  - brak tokenu → stan „nowy gracz”.

**B2. Mapa, mgła, Żorki, eventy**
- Cel: pełnoekranowa mapa OSM z atrybucją; mgła (canvas) na heksach miasta bez wizyty w 12 h; ikony Żorków (odebrane / nieodebrane); znaczniki eventów z mnożnikiem, widoczne pod mgłą (R1, R3, R7, R8).
- Zakres: `frontend/src/map/**`, `frontend/src/geo/**` (+ testy).
- Zależy od: B1.
- Gotowe gdy: `npx vitest run src/map src/geo` → zielone, w tym:
  - render zawiera „© OpenStreetMap contributors”;
  - 3 heksy, 1 odkryty → 2 wielokąty mgły;
  - heks z `until` w przeszłości → pod mgłą;
  - event pod mgłą → widoczny znacznik „×3”.

**B3. GPS, wizyty, Wake Lock**
- Cel: `watchPosition` z `enableHighAccuracy`; heks z pozycji (`h3-js`); wysyłanie wizyty przy zmianie heksa i co 60 s; ignorowanie accuracy > 50 m; statusy zgody; Wake Lock (R4, R5, R21).
- Zakres: `frontend/src/gps/**`, `frontend/src/state/visits.ts` (+ testy z atrapą `navigator.geolocation` i `vi.useFakeTimers`).
- Zależy od: B1.
- Gotowe gdy: `npx vitest run src/gps src/state` → zielone, w tym:
  - odmowa → `denied`;
  - odczyt acc 30 → jedna wizyta, ten sam heks po 30 s → brak wizyty, po 60 s → wizyta;
  - acc 80 → brak wizyty;
  - ciało żądania nie zawiera `lat` ani `lng`;
  - brak API Wake Lock nie rzuca wyjątku.

**B4. Stan gry i terytorium**
- Cel: hook `useGame()`: `me`, `revealed`, `events`, `territory`, bieżący heks, obecność (ostatnia przyjęta wizyta < 2 min), odświeżanie co 30 s i po akcjach; warstwa terytorium w kolorach gildii (R9, R17).
- Zakres: `frontend/src/state/game.ts`, `frontend/src/map/TerritoryLayer.tsx` (+ testy).
- Zależy od: B2, B3.
- Gotowe gdy: `npx vitest run src/state src/map` → zielone, w tym:
  - wizyta przyjęta 1 min temu w heksie X → `isPresent(X) === true`, 3 min temu → `false`;
  - heks gildii o kolorze `#e4572e` → wielokąt w tym kolorze, gracz bez gildii → szary;
  - po akcji następuje odświeżenie `me` i `territory`.

## Ścieżka C — UI, gildie i ranking, integracja, infra

**C0. Azure: skrypty i pierwszy deploy**
- Cel: grupa zasobów, ACR, PostgreSQL Flexible (B1ms, baza `rozswietl`), środowisko i aplikacja ACA (ingress external, port 8080, sekrety bazy), skrypt deployu obrazu.
- Zakres: `infra/azure/setup.sh`, `infra/azure/deploy.sh`, `infra/README.md`.
- Zależy od: Etap 0 (Dockerfile). Skrypty **uruchamia człowiek** po `az login`; sesja C ich nie wykonuje.
- Gotowe gdy: po uruchomieniu przez człowieka `curl -s -o /dev/null -w '%{http_code}' https://<fqdn>/api/hexes` → `200`.
- Wycofanie: usunięcie grupy zasobów robi człowiek w portalu (agent nie usuwa zasobów, `AGENTS.md`).

**C1. Onboarding, HUD, baner lokalizacji**
- Cel: ekran nicku (z błędami `NICK_TAKEN`/`INVALID`), informacja „nie wygaszaj ekranu”, HUD (saldo, suma, heksy X/5, gildia), baner braku zgody na lokalizację, nawigacja między widokami, wszystkie teksty w `texts/pl.ts` (R5, R20, R21, R25).
- Zakres: `frontend/src/ui/onboarding/**`, `ui/hud/**`, `ui/banners/**`, `texts/**`, `styles/**`, `App.tsx`.
- Zależy od: Etap 0 (zaślepki B).
- Gotowe gdy: `npx vitest run src/ui` → zielone, w tym:
  - `NICK_TAKEN` → tekst z `pl.ts`;
  - HUD „Heksy 2 / 5”;
  - `denied` → baner z instrukcją.

**C2. Panel heksa**
- Cel: panel bieżącego lub wybranego heksa z akcjami zależnymi od stanu (R8, R10–R14, R17):
  - wolny heks → „Przejmij”;
  - własny heks → „Ulepsz” (wybór ścieżki przy pierwszym ulepszeniu, potem tylko ta ścieżka), „Porzuć”;
  - cudzy heks → „Atakuj” z polem punktów, z obroną, uszkodzeniami i tarczą;
  - heks Żorka → „Odbierz” z odliczaniem cooldownu;
  - akcje na miejscu aktywne tylko przy obecności; błędy z kodów API jako teksty.
- Zakres: `frontend/src/ui/hex/**` (+ testy).
- Zależy od: C1, kontrakt `useGame()` (zaślepka z Etapu 0).
- Gotowe gdy: `npx vitest run src/ui/hex` → zielone, w tym:
  - brak obecności → „Przejmij” wyłączony z tekstem „Musisz być w tym heksie”;
  - heks ze ścieżką DEFENSE → brak przycisku Przychodu;
  - koszt następnego poziomu 2 = 200;
  - atak większy niż saldo → przycisk wyłączony;
  - cooldown Żorka → „Dostępne za 1 h 20 min”.

**C3. Gildie, ranking, kolekcja (backend + UI)**
- Cel: API gildii i rankingu (R15, R16, R18) oraz ekrany Gildia, Ranking, Kolekcja (R19).
- Zakres: `backend/src/main/java/**/guild/**`, `**/ranking/**`, migracje `V1_2NN`, testy `*GuildTest`, `*RankingTest`; `frontend/src/ui/guild/**`, `ui/ranking/**`, `ui/collection/**` (+ testy).
- Zależy od: Etap 0 (`CurrentPlayer`, `IncomeSettler`, schemat).
- Gotowe gdy: `cd backend && ./gradlew test --tests '*GuildTest' --tests '*RankingTest'` i `cd frontend && npx vitest run src/ui/guild src/ui/ranking src/ui/collection` → zielone, w tym:
  - 31. członek → 409 `GUILD_FULL`;
  - nazwa zajęta → 409;
  - gracz w gildii zakłada drugą → 409 `ALREADY_IN_GUILD`;
  - ostatni członek wychodzi → gildii nie ma;
  - kolory gildii unikalne;
  - ranking: gildia z 7 heksami przed gildią z 5;
  - kolekcja: 2 odebrane → „2 / 32” i 30 sylwetek.

**C4. Integracja i E2E**
- Cel: `App.tsx` na prawdziwych modułach B (bez zaślepek), pełna pętla na lokalnym backendzie, obraz Docker, deploy.
- Zakres: `frontend/src/App.tsx`, `main.tsx`, `Dockerfile`, `e2e/game.spec.ts` (stretch).
- Zależy od: S1.
- Gotowe gdy: `./scripts/verify.sh` → `VERIFY OK` (za zgodą) i ręczna pętla z Chrome DevTools → Sensors:
  nick → wizyta → +10 → przejęcie → ulepszenie → odbiór Żorka.
  Stretch: `cd e2e && npx playwright test` → zielone.

---

## Punkty synchronizacji (prowadzi sesja główna)
| # | Kiedy | Co łączymy | Test |
|---|---|---|---|
| S0 | Koniec Etapu 0 | Commit `[E0]` na `main`, `scripts/worktrees.sh`, start sesji A/B/C | Komendy „Gotowe gdy” Etapu 0 |
| S1 | A2 + B1–B3 + C1 | Scalenie `agent/*` → `main`; front bez mocka na lokalnym backendzie; pierwszy deploy przez C0 | Ręcznie: nick, wizyta, mgła znika, +10 pkt; `curl https://<fqdn>/api/hexes` = 200 |
| S2 | A3–A4 + B4 + C2–C3 | Pełna pętla gry, scalenie, deploy | Wszystkie testy A/B/C zielone na `main`; ręczna pętla z dwóch kart Chrome (dwie gildie, atak) |
| S3 | C4 | Wersja demo, test w terenie, kod QR | Testy manualne 1–9 ze SPEC na Androidzie; wybrana metoda fake GPS przećwiczona |

## Priorytety przy braku czasu
1. **Musi być:** R1–R4, R6, R9–R13, R15–R17, R20–R22, R24 — mapa, mgła 12 h, punkty za odkrycie, heksy graczy, ulepszenia, atak, gildie.
2. **Powinno być:** R7 (eventy), R8 (odbiór Żorków), R18 (ranking), R19 (kolekcja), R5 (Wake Lock), R14 (porzucenie).
3. **Może być:** E2E, płynne wygasanie mgły, ładne ikony.

Przy opóźnieniu sesja główna przesuwa etapy „Powinno być” na koniec i zapisuje to w tym pliku.

## Pokrycie wymagań SPEC
| Wymaganie | Etapy |
|---|---|
| R1 | B2 |
| R2 | A1 |
| R3 | A2, B2 |
| R4 | A2, B3 |
| R5 | B3, C1 |
| R6 | A2 |
| R7 | A3, B2 |
| R8 | A3, B2, C2 |
| R9 | A2, B4 |
| R10–R14 | A4, C2 |
| R15, R16 | C3, A4 (`SAME_GUILD`) |
| R17 | A4, B4, C2 |
| R18, R19 | C3 |
| R20 | A2, B1, C1 |
| R21 | B3, C1 |
| R22 | Etap 0, C0, C4 |
| R23 | A1 |
| R24 | A2, B3 |
| R25 | Etap 0, C1 |
| R26 | Etap 0, A2–A4 |

## Prompt startowy sesji (wkleja człowiek)
```
Jesteś sesją <A|B|C> projektu Rozświetl Żory. Pracujesz w katalogu ../rz-<X> na branchu agent/<X>, z OWNER=<X>.
Przeczytaj: AGENTS.md, docs/SPEC.md, docs/PLAN.md (sekcje „Podział własności”, „Praca równoległa”, „Kontrakty”
i swoją ścieżkę), docs/CONTRACTS.md, docs/status/<X>.md, docs/requests/*-do-<X>-*.md.
Zmieniasz tylko swoje ścieżki. Zmiana kontraktu lub cudzego pliku = prośba w docs/requests/.
Rób etapy swojej ścieżki po kolei. Po każdym uruchom komendę z „Gotowe gdy” i zapisz wynik w docs/status/<X>.md.
Zgody człowieka: [Testcontainers/docker compose: TAK|NIE] [commity na agent/<X> po zielonym etapie: TAK|NIE].
Zacznij od etapu <X1>.
```

## Założenia przyjęte bez potwierdzenia
- Liczby gry (12 h, 10 pkt, eventy 5 × 60 min z mnożnikami 2/3/5, 50 pkt / 4 h, przychód 5 pkt/h, spadek 5%/dzień,
  koszty 50·n², obrona 50 + 100n, tarcza 30 min, uszkodzenia 60 min) to wartości startowe z SPEC R26.
- Przejęcie wolnego heksa jest bezpłatne; ulepszanie nie wymaga obecności; atak i odbiór Żorka wymagają.
- Heksy graczy i eventy są widoczne pod mgłą (bez nich nie wiadomo, dokąd iść).
- Pakiet Java pozostaje `hackathon.ksse.cmbtb`.
- Region Azure `polandcentral`; obraz w ACR (Basic).
