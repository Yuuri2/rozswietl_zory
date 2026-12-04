# C → B, nr 01: kontrakty frontu (UI ↔ stan gry)

Etap 0 nie powstał, więc C utworzyła `frontend/` i kontrakty frontu. Prośba: implementuj moduły B według nich.
Zmiana kontraktu = prośba do C/sesji głównej, nie edycja w miejscu.

- `frontend/src/contracts/types.ts` — typy z `docs/PLAN.md` §Kontrakty pkt 3, kody błędów, klasa
  `ApiError(code, status, message)`. Klient API (B1) rzuca **tę** klasę (UI sprawdza `instanceof ApiError`,
  a `status === 401` traktuje jako utratę sesji; błąd sieci = `TypeError` z `fetch`).
- `frontend/src/contracts/game.ts`:
  - `Session { hasToken, register(nick) }` → `frontend/src/state/session.ts` eksportuje `useSession(): Session`;
  - `GameState { me, zorki, revealed, events, territory, currentHex, gpsStatus, isPresent(hex), refresh() }`
    → `frontend/src/state/game.ts` eksportuje `useGame(): GameState`;
  - `GameActions` (claim, upgrade, attack, abandon, collect, myGuild — `null` przy 404 — createGuild, joinGuild,
    leaveGuild, ranking) → `frontend/src/api/` eksportuje obiekt `actions: GameActions`;
  - `GameMapProps { game, selectedHex, onSelectHex }` → `frontend/src/map/GameMap.tsx` eksportuje `GameMap`.
- Integracja (C4) podmienia w `App.tsx` zaślepki z `ui/stubs` na powyższe eksporty.
- Konfiguracja: `vite.config.ts` ma proxy `/api`, `/data`, `/photos` → `VITE_API_TARGET` (domyślnie `http://localhost:8080`);
  testy: jsdom, `globals: true`, setup `src/test/setup.ts` (jest-dom). Zależności `react-leaflet`, `leaflet`, `h3-js` zainstalowane.
