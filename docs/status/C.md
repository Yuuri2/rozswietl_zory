# Status sesji C (UI, gildie i ranking, integracja)

Tryb pracy: bez worktree, 3 sesje we wspólnym katalogu (decyzja człowieka 2026-12-04). Etap 0 nie powstał,
więc C założyła `frontend/` (pliki główne frontu należą do C) i kontrakty frontu `frontend/src/contracts/*`
(formalnie sesji głównej — treść 1:1 z `docs/PLAN.md` §Kontrakty pkt 3, plus interfejsy UI↔B, patrz `docs/requests/C-do-B-01.md`).

## Środowisko
- Docker: działa tylko przez `sg docker -c "…"` (grupa `docker` nieaktywna w sesji logowania). Testcontainers wymagają
  ponownego zalogowania albo `newgrp docker` przed startem sesji.
- Node v22.23.5; frontend: Vite 8, React 19, TS 7, Vitest 5, Testing Library, jsdom.

## Zrobione
### C1. Onboarding, HUD, baner lokalizacji — ZIELONO
- `ui/onboarding/Onboarding.tsx`, `ui/hud/Hud.tsx`, `ui/banners/LocationBanner.tsx`, `ui/nav/NavBar.tsx`,
  `ui/shell/GameShell.tsx`, `texts/pl.ts`, `styles/app.css`, `App.tsx` (na zaślepkach B z `ui/stubs`).
- Testy: NICK_TAKEN/INVALID → tekst z pl.ts; nick 2/17 znaków; „nie wygaszaj ekranu”; „Heksy 2 / 5”; denied → baner z instrukcją.
- Commit: `[C1] onboarding, HUD, baner lokalizacji, szkielet frontu`

### C2. Panel heksa — ZIELONO
- `ui/hex/HexPanel.tsx` (+ `ui/rules.ts`, `ui/time.ts`, `ui/errors.ts`), podpięty w `GameShell` po wyborze heksa na mapie.
- Testy: brak obecności → „Przejmij” wyłączony + „Musisz być w tym heksie”; DEFENSE → brak Przychodu; koszt poziomu 2 = 200;
  atak > saldo → wyłączony; cooldown → „Dostępne za 1 h 20 min”; tarcza, własna gildia, porzucenie z potwierdzeniem.
- Commit: `[C2] panel heksa`

### C3. Gildie, ranking, kolekcja — ZIELONO
- Frontend: `ui/guild/GuildView.tsx`, `ui/ranking/RankingView.tsx`, `ui/collection/CollectionView.tsx`, `ui/useAsync.ts`.
  Testy: 2 odebrane → „2 / 32” i 30 sylwetek; ranking gildia 7 heksów przed 5; NAME_TAKEN, GUILD_FULL, 404 kodu,
  LIMIT_REACHED (brak kolorów), wyjście z potwierdzeniem.
- Backend: `guild/` (`GuildController`, `GuildService`, `NameFilter`), `ranking/` (`RankingController`, `RankingService`),
  migracja `V1_201__guild_name_ci.sql` (nazwa unikalna bez względu na wielkość liter).
  - kolor: pierwszy wolny z `game.guild.colors`; kod: 6 znaków `[A-HJ-NP-Z2-9]`; join blokuje wiersz gildii (`for update`);
  - ostatni członek wychodzi → gildia usunięta, heksy zostają przy graczu;
  - ranking woła `IncomeSettler.settleAll()` przed liczeniem; gildie po heksach, remis po sumie członków.
- Testy: `GuildTest` (18): 31. członek → 409 GUILD_FULL, nazwa zajęta (też inna wielkość liter) → 409 NAME_TAKEN,
  druga gildia / join w gildii → 409 ALREADY_IN_GUILD, ostatni wychodzi → brak gildii, 12 unikalnych kolorów, 13. → 409,
  nazwa 2/25 znaków i wulgaryzm → 400 INVALID, kod małymi literami, 404, 401.
  `RankingTest` (7): 7 heksów przed 5 mimo mniejszej sumy, remis po sumie, top 20 / top 10, settleAll wołane, 401.
- Commit: `[C3] gildie, ranking, kolekcja (backend + UI)`

Wynik (2026-12-05 00:40):
```
$ cd backend && sg docker -c "./gradlew test --tests '*GuildTest' --tests '*RankingTest'"
BUILD SUCCESSFUL in 33s
GuildTest tests="18" skipped="0" failures="0" errors="0"
RankingTest tests="7" skipped="0" failures="0" errors="0"
$ cd backend && sg docker -c "./gradlew test"      # cały backend
BUILD SUCCESSFUL in 31s
ApiErrorTest 9, ContextLoadsTest 4, ContractExamplesTest 16, GuildTest 18, RankingTest 7 — 0 failures, 0 errors
$ cd frontend && npx vitest run
 Test Files  9 passed (9)
      Tests  59 passed (59)
$ npx tsc -b && npx vite build --outDir <scratchpad>
✓ built
```

### C4. Integracja — wykonała sesja główna (2026-12-05)
- `App.tsx`: zaślepki podmienione na `useSession` (B1), `useGame` (B4), `GameMap` (B2), `actions` (B1).
  `useGame` (GPS, wizyty, odświeżanie) montuje się dopiero przy tokenie, więc ekran nicku nie pyta o lokalizację (R20, R21).
- `styles/app.css`: wysokość mapy (prośba `B-do-C-01`).
- `state/game.ts` (B): odświeżenie `me`/`revealed`/`territory` zaraz po przyjętej wizycie (R6, R9), zamiast po ≤ 30 s.
- Testy: `App.test.tsx` (3: bez tokenu GPS nie startuje, z tokenem HUD + mapa B, rejestracja → gra),
  `state/game.test.ts` (+1: odświeżenie po przyjętej wizycie, brak po odrzuconej).
- Wynik: `npx vitest run` → 18 plików, 91 testów; `npx tsc -b` OK; `./scripts/verify.sh` → patrz niżej.
- Commit: `[C4] integracja App z modułami B, odświeżanie po wizycie`
- Poprawki po teście ręcznym (sesja główna): znacznik gracza z kręgiem dokładności (`map/PlayerMarker.tsx`,
  pole `position` w kontrakcie `GameState`), mapa ograniczona do siatki heksów (`map/MapBounds.tsx`, `geo.hexesBounds`).
  Wynik: `npx vitest run` → 18 plików, 95 testów.
- Ręczna pętla w przeglądarce (`docs/TESTOWANIE.md` krok 3) potwierdzona przez człowieka (2026-12-05).

### C4 stretch — E2E Playwright (sesja główna, 2026-12-05) — ZIELONO
- `e2e/` (`playwright.config.ts`, `game.spec.ts`, `fixtures/api.ts`): pętla gry i baner braku zgody (R3, R6, R8, R10, R12, R19–R21).
- Poprawka znaleziona przy E2E: odkryty, wolny heks nie miał klikalnego kształtu, więc nie dało się otworzyć panelu i go
  przejąć. `map/HexClickSelect.tsx`: kliknięcie w mapę wybiera heks pod kursorem (+ test). Bez poprawki E2E pada.
- Wynik: `cd e2e && npx playwright test` → 2 passed; `--repeat-each=3` → 6 passed; `cd frontend && npx vitest run` → 19 plików, 97 testów.
- Commit: `[E2E] Playwright: pętla gry; wybór heksa kliknięciem w mapę`

## Bieżący etap
C4 i E2E zrobione. Dalej (sesja główna): skrypty i wdrożenie Azure (S3).

## Blokady
brak

## Uwagi
- Docker w sesjach: grupa `docker` nieaktywna; testy backendu przez `sg docker -c "./gradlew test …"`.

## Wysłane prośby
- `docs/requests/C-do-B-01.md` — kontrakty frontu UI↔B.
- `docs/requests/C-do-MAIN-01.md` — `409 LIMIT_REACHED` dla `POST /api/guilds` w CONTRACTS.md.
