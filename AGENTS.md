# AGENTS.md — Rozświetl Żory

Wspólne instrukcje dla agentów AI (Claude Code, GitHub Copilot) i ludzi. Wymagania: `docs/SPEC.md`
(MVP na hackathon: R1–R26), plan, podział na sesje A/B/C i kryteria gotowości etapów: `docs/PLAN.md`,
kontrakty API: `docs/CONTRACTS.md`. Wizja po hackathonie (nie obowiązuje): `docs/GRA.md`, `docs/ETAP2.md`.
Sesje równoległe: rola w zmiennej `OWNER` (A/B/C), własność ścieżek w `OWNERS`, status w `docs/status/<ROLA>.md`,
prośby między sesjami w `docs/requests/`.

## Testowanie

### Komendy

Struktura: `backend/` (Gradle, Spring Boot 4, Java 25, JUnit 5), `frontend/` (Vite + React + TS, Vitest), `contracts/`,
`e2e/`, `scripts/` (`docs/PLAN.md`, `docs/CONTRACTS.md`).

| Część | Wszystko | Plik / katalog | Jeden test |
|---|---|---|---|
| Backend | `cd backend && ./gradlew test` | `./gradlew test --tests '*ContractExamplesTest'` | `./gradlew test --tests '*ApiErrorTest.missingTokenGives401Unauthorized'` |
| Frontend (Vitest) | `cd frontend && npx vitest run` | `npx vitest run src/geo` lub `npx vitest run src/geo/index.test.ts` | `npx vitest run src/geo -t "nazwa testu"` |
| Frontend (build + typy) | `cd frontend && npm run build` | — | — |
| E2E (Playwright) | `cd e2e && npx playwright test` | `npx playwright test game.spec.ts` | `npx playwright test -g "nazwa testu"` |
| Hook właścicieli | `./scripts/test-owner-hook.sh` → `OWNER HOOK OK` | — | — |
| Całość (Docker) | `./scripts/verify.sh` → `VERIFY OK` | — | — |

Baza deweloperska: `docker compose -f docker-compose.dev.yml up -d` (bazy `rz_main`, `rz_a`, `rz_c`; porty sesji: `docs/CONTRACTS.md` §7).
Gdy użytkownik nie ma aktywnej grupy `docker`: `./gradlew --stop`, potem `sg docker -c "./gradlew test"` (tak samo `verify.sh`).

`./scripts/verify.sh` buduje i uruchamia kontener (zmienia środowisko): agent uruchamia go tylko za zgodą człowieka.

Przykłady z planu: `./gradlew test --tests '*HexTest'`, `npx vitest run src/map`, `npx vitest run src/ui/hex`.
- Testy backendu używają Testcontainers (PostgreSQL) i uruchamiają kontenery Dockera. Tak jak `verify.sh`, agent
  uruchamia je tylko za zgodą człowieka (może być dana w prompcie startowym sesji, `docs/PLAN.md`).
- Testy zależne od czasu (mgła 12 h, eventy, cooldown Żorków, przychód, tarcza, uszkodzenia) używają wstrzykiwanego zegara
  (`java.time.Clock`, `vi.useFakeTimers`, `page.clock`), nigdy `sleep` ani prawdziwego czasu.

### Gdzie leżą testy (tylko te ścieżki wolno edytować przy testowaniu)
- Backend: `backend/src/test/**`, w tym `backend/src/test/resources/**` (fixtures). Wspólne narzędzia testów:
  `backend/src/test/java/hackathon/ksse/cmbtb/support/` (`@IntegrationTest`, `MutableClock`).
- Frontend: `frontend/src/**/*.test.ts` i `*.test.tsx` obok testowanego kodu, `frontend/src/test/**` (setup),
  `frontend/src/**/__mocks__/**`, `frontend/src/**/__fixtures__/**`.
- E2E: `e2e/**/*.spec.ts`, `e2e/fixtures/**`.
- Konfiguracja narzędzi testowych (`build.gradle`, `vite.config.ts`, `playwright.config.ts`, `package.json`)
  **nie** jest plikiem testowym. Jej zmianę zgłasza się właścicielowi wg tabeli w `docs/PLAN.md`.

### Kiedy etap jest skończony
1. Komenda z „Gotowe gdy” danego etapu w `docs/PLAN.md` przechodzi.
2. Istnieje raport z werdyktem **ZIELONO** i z wklejonym prawdziwym outputem tej komendy.

Bez obu warunków etap nie jest skończony.

### Zasady
1. Przy testowaniu edytuje się **tylko** pliki testowe, fixtures i mocki (ścieżki powyżej).
2. Błędów w kodzie produkcyjnym się **nie naprawia**. Zgłasza się je w raporcie: plik:linia, oczekiwane zachowanie (R-y ze SPEC), faktyczne zachowanie.
3. Testów się **nie osłabia**. Zakazane jest:
   - usuwanie lub luzowanie asercji, żeby test przeszedł;
   - `@Disabled`, `assumeTrue`, `.skip`, `.only`, `test.fixme`;
   - łapanie szerokich wyjątków (`catch (Exception …)`, `assertThrows(Exception.class …)`);
   - `expect.anything()` w miejscu konkretnej wartości;
   - podnoszenie timeoutów, żeby ukryć problem;
   - zmiana liczb z SPEC (R26, np. 12 h mgły, spadku przychodu, kosztów ulepszeń, obrony) w teście, żeby pasowały do kodu.
     Rozbieżność zgłasza się jako problem w kodzie albo w dokumentacji.
4. Test niestabilny (raz przechodzi, raz nie) zgłasza się **osobnym punktem** w raporcie, z liczbą powtórzeń i wynikami. Nie oznacza się go jako skip.
5. **Nigdy:**
   - `terraform apply` ani `terraform destroy`;
   - `ansible-playbook` bez `--check`;
   - `az group delete`, `infra/azure/teardown.sh`, `rm -rf`, `git push --force`, `git reset --hard`;
   - `az postgres flexible-server delete`, łączenie się z produkcyjną bazą na Azure, uruchamianie na niej migracji
     (Flyway) albo zapytań zmieniających dane;
   - inne komendy niszczące dane lub zasoby.
6. **Nie czyta się sekretów:** `.env*`, `*.tfstate*`, kluczy, tokenów, sekretów GitHub/Azure, connection stringów bazy,
   kluczy VAPID (Web Push), sekretów OAuth (logowanie Google).
7. Bez commitów i pushy bez zgody człowieka.

### Format raportu
```
## Raport testów
**Zakres:** <etap z PLAN.md / katalog / zmiany z git diff> — cel, wymagania (R…)
**Dodane/zmienione testy:** <plik — co sprawdza, które R pokrywa>
**Uruchomione komendy i wyniki:**
$ <komenda>
<dosłowny output, przycięty tylko do istotnych fragmentów; zawsze z podsumowaniem liczby testów>
**Znalezione problemy w kodzie:** <plik:linia — oczekiwane vs faktyczne> | brak
**Luki:** <czego nie przetestowano i dlaczego; testy niestabilne> | brak
**Werdykt:** ZIELONO | CZERWONO | CZĘŚCIOWO
```

Znaczenie werdyktów:
- **ZIELONO:** komenda z „Gotowe gdy” i wszystkie uruchomione testy przechodzą, nie ma istotnych luk.
- **CZERWONO:** co najmniej jeden test nie przechodzi albo komendy nie da się uruchomić (podać przyczynę, także gdy jest nią środowisko).
- **CZĘŚCIOWO:** testy przechodzą, ale nie da się potwierdzić całego kryterium gotowości. Przykłady: część wymaga ręcznego sprawdzenia, Dockera albo Azure.
