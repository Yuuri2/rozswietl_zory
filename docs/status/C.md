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

### C3. Gildie, ranking, kolekcja — frontend ZIELONO, backend NIEROZPOCZĘTY
- `ui/guild/GuildView.tsx`, `ui/ranking/RankingView.tsx`, `ui/collection/CollectionView.tsx`, `ui/useAsync.ts`.
- Testy: 2 odebrane → „2 / 32” i 30 sylwetek; ranking gildia 7 heksów przed 5; NAME_TAKEN, GUILD_FULL, 404 kodu, wyjście.
- Backend (`guild/`, `ranking/`, `V1_2*`, `*GuildTest`, `*RankingTest`): czeka na szkielet `backend/` (Etap 0 / A:
  przeniesienie Gradle, `V1__schema.sql`, `CurrentPlayer`, `IncomeSettler`).

Wynik (2026-12-04 23:46):
```
$ cd frontend && npx vitest run src/ui
 Test Files  8 passed (8)
      Tests  51 passed (51)
$ npm run build
✓ built in 301ms
```

## Bieżący etap
C3 backend — zablokowany przez brak `backend/`.

## Blokady
- Brak szkieletu backendu (Etap 0).

## Wysłane prośby
- `docs/requests/C-do-B-01.md` — kontrakty frontu UI↔B.
