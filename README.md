# rozswietl_zory
Aplikacja do promowania miasta Żory, jego historii, zabytków oraz uroku poprzez formę zabawy - wirtualne zbieranie Żorków.

## Dokumentacja
- `docs/SPEC.md` — wymagania MVP na hackathon (R1–R26): mgła 12 h, punkty, eventy, heksy graczy, ulepszenia, ataki, gildie.
- `docs/PLAN.md` — plan implementacji dla 3 równoległych sesji AI (A/B/C), kontrakty, kryteria „Gotowe gdy”.
- `docs/CONTRACTS.md` — REST API, typy, kody błędów, moduły frontu, schemat bazy, porty.
- `docs/AZURE.md` — wdrożenie na Azure krok po kroku (Container Apps + PostgreSQL), wykonuje człowiek.
- `docs/GRA.md`, `docs/ETAP2.md` — wizja po hackathonie (wstrzymana): klany i Żar, budowle, rajdy, ligi.
- `AGENTS.md` — zasady testowania i pracy dla ludzi i agentów AI.

## Struktura
- `backend/` — Spring Boot 4 (Java 25, Gradle): API `/api/**`, dane statyczne, Flyway, PostgreSQL.
- `frontend/` — Vite + React + TypeScript (react-leaflet, h3-js), testy Vitest.
- `contracts/examples/` — przykładowe odpowiedzi API (tryb mock frontu, testy kontraktu).
- `scripts/` — `verify.sh` (testy + obraz + curl), `worktrees.sh` (katalogi sesji A/B/C), `test-owner-hook.sh`.
- `OWNERS` — właściciele ścieżek dla sesji równoległych.

## Start lokalnie
```bash
./scripts/dev.sh                                         # wszystko jedną komendą: baza + backend + front (docs/TESTOWANIE.md)
docker compose -f docker-compose.dev.yml up -d          # PostgreSQL dev (rz/rz)
cd backend && ./gradlew bootRun                          # http://localhost:8080
cd frontend && npm ci && npm run dev                     # http://localhost:5173, proxy /api → 8080
cd frontend && VITE_API_MOCK=1 npm run dev               # front bez backendu (po B1)
./scripts/verify.sh                                      # pełna weryfikacja → VERIFY OK
```
