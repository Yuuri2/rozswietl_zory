# Status sesji A (backend gry + dane)

## Zrobione
- **A1 — dane: siatka H3 i Żorki** — 630 unikalnych komórek H3 res 9; 32 Żorki z unikalnymi ID, współrzędnymi w wymaganym bbox i heksami należącymi do siatki; centra komórek sprawdzone względem granicy OSM. `GET /api/hexes` i `GET /api/zorki` zaimplementowane.
  - Testy: `backend/src/test/java/hackathon/ksse/cmbtb/data/DataTest.java`, `StaticApiTest.java`.
  - Komenda: `cd backend; .\gradlew.bat test --tests '*DataTest' --tests '*StaticApiTest'`
  - Wynik: `BUILD SUCCESSFUL in 27s`; 5 testów, 0 failures, 0 errors, 0 skipped.
  - Walidacja generatora: `grid count=630, unique=630, resolution=9, invalid/outside=0`; `zorki count=32, unique ids=32, grid/bbox failures=0, sorted=true`.
  - Proponowany commit: `[A1] generate city hex and Zorek data` (nieutworzony).

### Etapy A2–A4
- **A2 — gracze, token, wizyty i mgła** — rejestracja i profil gracza, walidacja nicku, token przechowywany wyłącznie jako hash, wizyty, obecność, mgła i czyszczenie wizyt.
  - Testy: `PlayerApiTest` (6) i `VisitTest` (7), razem 13; `BUILD SUCCESSFUL`.
  - Bezpieczne testy `NickPolicyTest`, `DataTest`, `StaticApiTest`: 8 testów, 0 błędów, 0 niepowodzeń, 0 pominiętych.
- **A3 — eventy i Żorki** — deterministyczne eventy, bonusy eventowe, odbiór Żorków, cooldown i kolekcja w `/api/me`.
  - Kryterium: `.\gradlew.bat test --tests '*EventTest' --tests '*ZorekTest'` → `BUILD SUCCESSFUL`; 4 testy (2 + 2).
- **A4 — heksy graczy** — claim, leniwe rozliczanie przychodu, ulepszenia, ataki/uszkodzenia/tarczę, porzucanie, `/api/territory` i heksy w `/api/me`.
  - Kryterium: `.\gradlew.bat test --tests '*HexTest' --tests '*TerritoryTest'` → `BUILD SUCCESSFUL`; 11 testów (10 + 1).
  - Pierwszy przebieg miał 1 niepowodzenie w fixture ataku: wizyta dodawała 10 pkt przed asercją salda. Przygotowanie salda przeniesiono za wizytę; następny przebieg przeszedł bez zmian asercji.

## Bieżący etap
A1–A4 zakończone i zweryfikowane. Zmiany pozostają niezatwierdzone; czekają na synchronizację gałęzi zgodnie z S2.

## Blokady
brak

## Wysłane prośby
brak
