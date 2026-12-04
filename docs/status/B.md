# Status sesji B (mapa, GPS, stan gry, klient API)

## Zrobione
- Pobranie Etapu 0 z `origin/main`.
- B1 — klient API i sesja:
  - dodano klient API i nagłówek `X-Player-Token`,
  - dodano rzucanie `ApiError(code, status, message)`,
  - dodano tryb mock z `contracts/examples`,
  - dodano token w `localStorage` i hook `useSession()`,
  - odpowiedź 401 usuwa token i przełącza `useSession()` do stanu nowego gracza,
  - dodano testy API i sesji.
- Wynik kryterium B1:
  `npx -y node@22 node_modules/vitest/vitest.mjs run src/api src/state` → 4 pliki, 17 testów przechodzą.
- B2 — mapa, mgła, Żorki i eventy:
  - dodano konwersję pozycji i heksów oraz mgłę 12 h,
  - dodano komponent `GameMap` z OpenStreetMap i atrybucją,
  - dodano znaczniki Żorków i eventów (eventy widoczne nad mgłą i terytorium),
  - dodano `TerritoryLayer` jako podstawę warstwy terytorium.
- Wynik kryterium B2:
  `npx -y node@22 node_modules/vitest/vitest.mjs run src/map src/geo` → 3 pliki, 7 testów przechodzą.
- B3 — GPS, wizyty i Wake Lock:
  - dodano `useGps()` z `watchPosition` i `enableHighAccuracy`,
  - dodano wysyłanie wizyty przy zmianie heksa oraz po 60 s postoju, także przy niezmienionym odczycie GPS,
  - dodano ignorowanie accuracy > 50 m i bezpieczny request Wake Lock,
  - dodano testy GPS i śledzenia wizyt.
- Wynik kryterium B3:
  `npx -y node@22 node_modules/vitest/vitest.mjs run src/gps src/state` → 4 pliki, 13 testów przechodzą.
- B4 — stan gry i terytorium:
  - dodano `useGame()` z odświeżaniem co 30 s i po odświeżeniu,
  - dodano obecność 2-minutową i czystą funkcję `isPresentAt()`,
  - dodano testy stanu i koloru terytorium.
- Wynik kryterium B4:
  `npx -y node@22 node_modules/vitest/vitest.mjs run src/state src/map` → 5 plików, 12 testów przechodzą.
- `npx -y node@22 npm run build` → zielony.
- Pełny frontend: `npx -y node@22 node_modules/vitest/vitest.mjs run` → 17 plików, 86 testów przechodzą.
- Audyt test-engineera znalazł błąd powtarzania wizyt po 60 s i brak obsługi sesji po 401; oba zostały naprawione i pokryte testami.

## Bieżący etap
B1–B4 zakończone. Oczekiwanie na integrację C4 i rozwiązanie prośby B→C; moduły B nie są jeszcze podpięte w `App.tsx` (własność C).

## Blokady
- Integracja modułów B w `App.tsx` należy do C4.
- Prośba `B-do-C-01.md` o wysokość mapy pozostaje otwarta.

## Wysłane prośby
- `B-do-C-01.md` — wysokość mapy dla `GameMap` (`frontend/src/styles/app.css`).
