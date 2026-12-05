# Kontrakty — Rozświetl Żory (MVP)

Wspólne ustalenia między sesjami A, B i C (`docs/PLAN.md`, sekcja „Kontrakty”). Właściciel: **sesja główna**.
Zmiana kontraktu: prośba w `docs/requests/<OD>-do-MAIN-<nr>.md` z gotowym diffem, potem commit `[CONTRACT]`.

Źródła prawdy (muszą się zgadzać, pilnują tego testy):

| Co | Gdzie | Test |
|---|---|---|
| Typy TS | `frontend/src/contracts/types.ts`, `game.ts` | `tsc -b` w `npm run build` |
| Rekordy Java | `backend/src/main/java/hackathon/ksse/cmbtb/contract/` | `ContractExamplesTest` |
| Przykłady odpowiedzi | `contracts/examples/*.json` | oba powyższe + `src/contracts/examples.test.ts` |

## 1. REST API
- Prefiks `/api`, JSON w UTF-8, czasy jako ISO-8601 w UTC (`"2026-12-05T10:00:00Z"`), punkty jako liczby (mogą być ułamkowe).
- Autoryzacja: nagłówek `X-Player-Token: <token>` w endpointach gry oprócz `POST /api/players`.
  `/api/admin/**` używa odrębnego `X-Admin-Token`; `POST /api/admin/session` przyjmuje dane logowania.
  Dane statyczne (`/data/**`, `/photos/**`, frontend) bez tokenu.
- Backend: parametr kontrolera typu `CurrentPlayer` (`common/`) daje gracza z tokenu, a brak lub zły token daje 401.
- Błąd zawsze: `{ "error": "<KOD>", "message": "<tekst>" }`, status 400/401/403/404/409.

| Metoda i ścieżka | Wejście | Wynik | Przykład | Właściciel |
|---|---|---|---|---|
| `POST /api/players` | `{nick}` | `201 RegisterResult`; `409 NICK_TAKEN`, `400 INVALID` | `players.post.json` | A |
| `GET /api/me` | — | `Me` | `me.json` | A |
| `GET /api/hexes` | — | `{resolution: 9, cells: string[]}` | `hexes.json` | A |
| `GET /api/zorki` | — | `Zorek[]` (32, po `nr`) | `zorki.json` | A |
| `POST /api/visits` | `{hex, accuracy}` | `VisitResult`; `400 INVALID` (accuracy > 50 albo zbyt szybka zmiana heksa, gdy `game.visit.max-speed-mps` > 0), `400 NOT_IN_CITY` | `visit.json` | A |
| `GET /api/me/revealed` | — | `{hexes: RevealedHex[]}` | `revealed.json` | A |
| `GET /api/events` | — | `GameEvent[]` (aktywne) | `events.json` | A |
| `POST /api/admin/session` | `{username, password}` | `AdminSession`; `401 UNAUTHORIZED`, `429 RATE_LIMITED` | `admin-session.json` | MAIN |
| `GET /api/admin/events` | — | `AdminEvent[]` (wszystkie statusy); `401 UNAUTHORIZED` | `admin-event.json` | MAIN |
| `POST /api/admin/events` | `AdminEventRequest` | `201 AdminEvent`; `400 INVALID`, `401 UNAUTHORIZED`, `409 EVENT_CONFLICT` | `admin-event.json` | MAIN |
| `PUT /api/admin/events/{id}` | `AdminEventRequest` | `AdminEvent`; `400 INVALID`, `401 UNAUTHORIZED`, `404 NOT_FOUND`, `409 EVENT_CONFLICT` | `admin-event.json` | MAIN |
| `DELETE /api/admin/events/{id}` | — | `AdminEvent` (anulowany); `404 NOT_FOUND`, `409 INVALID` | `admin-event.json` | MAIN |
| `POST /api/zorki/{id}/collect` | — | `CollectResult`; `403 NOT_PRESENT`, `409 COOLDOWN` | `collect.json` | A |
| `GET /api/territory` | — | `TerritoryHex[]` | `territory.json` | A |
| `POST /api/hexes/{hex}/claim` | — | `OwnedHex`; `403 NOT_PRESENT`, `409 NOT_FREE/LIMIT_REACHED` | `claim.json` | A |
| `POST /api/hexes/{hex}/upgrade` | `{path: "INCOME"\|"DEFENSE"}` | `UpgradeResult`; `409 PATH_LOCKED/MAX_LEVEL/NOT_ENOUGH_POINTS`, `403 NOT_OWNER` | `upgrade.json` | A |
| `POST /api/hexes/{hex}/attack` | `{points}` | `AttackResult`; `409 SHIELDED/SAME_GUILD/NOT_ENOUGH_POINTS/LIMIT_REACHED`, `403 NOT_PRESENT` | `attack.json` | A |
| `DELETE /api/hexes/{hex}` | — | `204`; `403 NOT_OWNER` | — | A |
| `GET /api/guilds/mine` | — | `Guild` albo `404 NOT_FOUND` | `guild.json` | C |
| `POST /api/guilds` | `{name}` | `201 Guild`; `409 NAME_TAKEN`, `409 ALREADY_IN_GUILD`, `400 INVALID` (kolor: najrzadziej używany z palety, może się powtarzać) | `guild.json` | C |
| `POST /api/guilds/join` | `{code}` | `Guild`; `409 GUILD_FULL`, `409 ALREADY_IN_GUILD`, `404 NOT_FOUND` | `guild.json` | C |
| `POST /api/guilds/leave` | — | `204` | — | C |
| `GET /api/ranking` | — | `Ranking` | `ranking.json` | C |

Przykład błędu: `error.json`.

**Kody błędów** (`ErrorCode` w Javie, `ErrorCode` w TS, teksty w `frontend/src/texts/pl.ts`):
`NOT_PRESENT`, `LIMIT_REACHED`, `NOT_ENOUGH_POINTS`, `SHIELDED`, `SAME_GUILD`, `PATH_LOCKED`, `MAX_LEVEL`, `COOLDOWN`,
`NOT_FREE`, `NOT_OWNER`, `NOT_IN_CITY`, `NICK_TAKEN`, `NAME_TAKEN`, `GUILD_FULL`, `ALREADY_IN_GUILD`,
`INVALID`, `UNAUTHORIZED` (401), `NOT_FOUND` (404), `RATE_LIMITED` (429; logowanie admina: 5 prób/minutę na IP
i 5 prób/minutę na konto, także przy zmianie adresu IP;
globalny limit API tylko gdy `APP_RATE_LIMIT_ENABLED=true`: 600 zapytań `/api/**` na minutę, 30 rejestracji na 10 min).

Backend: `throw ApiException.conflict(ErrorCode.SHIELDED, "…")` (też `badRequest`, `forbidden`, `notFound`, `unauthorized`).
Błędy walidacji (`@Valid`), nieczytelny JSON i zły typ parametru → `400 INVALID`; nieznana ścieżka → `404 NOT_FOUND`.

## 2. Typy
Pełne definicje: `frontend/src/contracts/types.ts`. Skrót:
- `RegisterResult { player: {id, nick}, token }` (Java: `PlayerCreated`, `PlayerRef`);
- `Me { id, nick, balance, total, guild: GuildRef|null, hexes: OwnedHex[], collection: Record<zorekId, ISO>, cooldowns: Record<zorekId, ISO> }`;
  `collection` = data pierwszego odbioru, `cooldowns` = kiedy znów można odebrać (tylko Żorki w cooldownie);
- `GuildRef { id, name, color }`;
- `Guild { id, name, color, code, members: [{nick, hexCount}], hexCount }`;
- `Zorek { id: string, nr, name, lat, lng, hex, description, funFact, photo: string|null }` — `photo` to ścieżka `/photos/…`;
- `VisitResult { accepted, discovered, points, eventBonus, multiplier, balance, revealedUntil }` — `points` za odkrycie
  (już × mnożnik), `eventBonus` = nagroda eventu za pierwszą wizytę danego gracza albo 0, `multiplier` = 1 bez eventu;
- `RevealedHex { hex, until }`;
- `GameEvent { id, source: SYSTEM|ADMIN, hex, title, description, rewardPoints, multiplier: 1|2|3|5, startsAt, endsAt }`;
- `AdminSession { token, expiresAt }`; token jest losowy i w bazie przechowywany wyłącznie jako hash.
- `AdminEvent { id, hex, title, description, rewardPoints, startsAt, endsAt, status, createdAt, updatedAt, cancelledAt }`;
- `AdminEventRequest { hex, title, description, rewardPoints, startsAt, endsAt }`; nagroda jest nieujemna, czas UTC,
  panel `/admin` pokazuje i przyjmuje czas w `Europe/Warsaw`; event nie może kolidować na tym samym heksie z innym
  eventem (systemowym ani admina). Event admina przyznaje `rewardPoints` raz na gracza/event.
- `OwnedHex { hex, path: "INCOME"|"DEFENSE"|null, level, incomePerHour, defense, damage, shieldUntil, claimedAt }`;
- `TerritoryHex { hex, guild: GuildRef|null, ownerNick: string|null, path, level, defense, damage, shieldUntil }` —
  `ownerNick` tylko dla heksów własnej gildii (i własnych), inaczej `null` (R17);
- `CollectResult { points, balance, firstTime, nextAt }`, `UpgradeResult { hex: OwnedHex, balance }`,
  `AttackResult { captured, damage, defense, balance }`;
- `Ranking { players: [{nick, total, guildName}], guilds: [{name, color, hexCount, total}] }`;
- front dodatkowo: `PositionReading { lat, lng, accuracy, timestamp }`, `GpsStatus = 'pending'|'granted'|'denied'|'unavailable'`,
  `ApiError(code, status, message)` — jedyna klasa błędu rzucana przez klienta API.

## 3. Moduły frontendu (B ↔ C)
Interfejsy w `frontend/src/contracts/game.ts`. B dostarcza, C używa (C4 podmienia zaślepki z `ui/stubs` w `App.tsx`):

| Eksport | Plik (B) | Typ |
|---|---|---|
| `useSession()` | `frontend/src/state/session.ts` | `Session { hasToken, register(nick) }` |
| `useGame()` | `frontend/src/state/game.ts` | `GameState { me, zorki, revealed, events, territory, currentHex, gpsStatus, isPresent(hex), refresh() }` |
| `GameMap` | `frontend/src/map/GameMap.tsx` | komponent `GameMapProps { game, selectedHex, onSelectHex }` |
| `actions` | `frontend/src/api/index.ts` | `GameActions` (claim, upgrade, attack, abandon, collect, myGuild → `null` przy 404, createGuild, joinGuild, leaveGuild, ranking) |

- Klient API rzuca `ApiError` z `code` z ciała błędu; błąd sieci to `TypeError` z `fetch`. UI traktuje `status === 401` jako utratę sesji.
- **Tryb mock:** `VITE_API_MOCK=1` → klient API (B1) zwraca dane z `examples` (`frontend/src/contracts/examples.ts`,
  typowany import `contracts/examples/*.json`). Przykłady są spójne: 7 heksów przy Rynku, Żorki i eventy w siatce,
  eventy i terytorium poza heksami Żorków.
- Proxy dev: `/api`, `/data`, `/photos` → `VITE_API_TARGET` (domyślnie `http://localhost:8080`).

## 4. Baza danych
Schemat bazowy: `backend/src/main/resources/db/migration/V1__schema.sql` (własność: główna). Tabele:
`guilds`, `players` (`token_hash` = SHA-256 hex, `balance`/`total` jako `double precision`), `player_last_hex`, `visits`,
`event_claims` (`event_id` = stabilny identyfikator eventu), `zorek_collections`, `owned_hexes` (`settled_at` = do kiedy
rozliczono przychód).

Konto admina jest tworzone przy starcie z `ADMIN_USERNAME` i `ADMIN_PASSWORD` (oba puste wyłączają panel; hasło min.
12 znaków); sesja trwa domyślnie 8 godzin (`ADMIN_SESSION_HOURS`). Hasło jest hashowane, token sesji w bazie jest
przechowywany jako hash. Logowanie ma limit 5 prób/minutę na adres IP.

Kolejne migracje (`spring.flyway.out-of-order=true`):
- A → `V1_1NN__opis.sql` (np. `V1_101__visits_index.sql`);
- C → `V1_2NN__opis.sql` (np. `V1_201__guild_code_index.sql`).

## 5. Konfiguracja gry i czas
- Wszystkie liczby gry w `game.*` (`backend/src/main/resources/application.yaml`, SPEC R26), dostępne jako bean
  `GameProperties`. W kodzie nie wpisuje się liczb gry.
- Czas wyłącznie z beana `java.time.Clock`. W testach `@IntegrationTest` podmienia go na `MutableClock`
  (`backend/src/test/java/.../support/`): `clock.advance(Duration.ofHours(12))`, `clock.reset()`.
- `IncomeSettler.settleAll()` (`common/`): rozliczenie przychodu przed rankingiem. Do A4 działa `NoopIncomeSettler`
  (`@Fallback`): prawdziwy bean A4 zastępuje go bez zmian u C.

## 6. Testy backendu
- Adnotacja `@IntegrationTest` (`support/`): `@SpringBootTest` + MockMvc + PostgreSQL 16 z Testcontainers + `MutableClock`.
  Każdy test czyści swoje tabele w `@BeforeEach`.
- Docker bez grupy `docker` w sesji: `sg docker -c "./gradlew test"` (po `./gradlew --stop`, żeby daemon miał grupę).

## 7. Porty i bazy dev
| Sesja | Backend | Frontend (dev) | Baza (`docker compose -f docker-compose.dev.yml up -d`) |
|---|---|---|---|
| A | 8081 (`PORT=8081`) | — | `rz_a` |
| B | — | 5174 (`npx vite --port 5174`, mock) | — |
| C | 8083 (`PORT=8083`) | 5175 (mock) | `rz_c` |
| Główna | 8080 | 5173 | `rz_main` |

Wybór bazy: `SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/rz_a ./gradlew bootRun`. Dev: użytkownik i hasło `rz`.

## 8. Własność plików
`OWNERS` w katalogu głównym (ostatnia pasująca linia wygrywa). Hook `.claude/hooks/owner-only.sh` blokuje narzędziom
Edit/Write zapis poza rolą z `OWNER`. Zapis przez Bash (`sed -i`, `>`, `cp`) hook omija: sesje go nie używają do cudzych plików.
Test: `./scripts/test-owner-hook.sh` → `OWNER HOOK OK`.
