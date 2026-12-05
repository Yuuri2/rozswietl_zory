# Jak wprowadzać zmiany i wdrażać (po hackathonie)

Tryb pracy: **push prosto na `main`**, **deploy ręcznie**. Aplikacja: VM Azure (`infra/vm/`, `docs/AZURE.md`).

## Zwykła zmiana (UI, tekst, drobna poprawka)
1. Lokalnie: `./scripts/dev.sh` (baza + backend :8080 + front :5173), zmiana, podgląd w przeglądarce.
2. Testy (komendy: `AGENTS.md`, sekcja „Testowanie”):
   ```bash
   cd frontend && npx vitest run && npm run build      # zawsze przy zmianie frontu
   cd backend && ./gradlew test                        # przy zmianie backendu
   cd e2e && npx playwright test                       # przy zmianie mapy, panelu heksa, przepływu gry
   ```
   Teksty UI są tylko w `frontend/src/texts/pl.ts` (R25).
3. `git commit` i `git push` na `main`. W zakładce **Actions** ruszają:
   - **CI**: testy backendu i frontu, `actionlint`, obraz Docker, E2E na obrazie, skan podatności obrazu (Grype);
   - **Security**: CodeQL, gitleaks (sekrety w historii), `npm audit`.
   Wynik zobaczysz też w mailu od GitHuba, gdy coś padnie.
4. Deploy, gdy CI jest zielone: **Actions → Deploy → Run workflow** (gałąź `main`, pole `rollback_tag` puste).
   Workflow jeszcze raz uruchamia CI na tym commicie i wdraża dokładnie przetestowany obraz. Koniec: `DEPLOY OK`.
   Lokalnie zamiast tego: `./infra/vm/deploy.sh`.
5. Sprawdzenie: telefon → adres z `docs/status/AZURE.md`; wpis w „Historii wdrożeń”.

## Zabezpieczenia produkcji (audyt 2026-12-05, `docs/security/AUDYT-2026-12-05.md`)
Włączone tylko w `infra/vm/docker-compose.yml`, lokalnie i w CI wyłączone:
- anty-teleport `GAME_VISIT_MAX_SPEED_MPS=20`: zmiana heksa dalej niż sąsiedni wymaga czasu (20 m/s);
- limit zapytań `APP_RATE_LIMIT_ENABLED=true`: 600 `/api/**`/min i 30 rejestracji/10 min na IP → `429 RATE_LIMITED`;
- nagłówki bezpieczeństwa i CSP w `infra/vm/Caddyfile`. Nowe zewnętrzne źródło (np. zdjęcia z innej domeny) dopisz do CSP.

E2E przeskakuje między heksami natychmiast, więc na produkcji nie przejdzie. Lokalny stos z VM do testów:
dopisz `GAME_VISIT_MAX_SPEED_MPS=0` do jego `.env`. Demo na telefonie z symulowaną lokalizacją też zderzy się
z anty-teleportem: przesuwaj pozycję o 1 heks albo poczekaj.

## Coś nie działa po deployu (rollback)
- **Actions → Deploy → Run workflow** z `rollback_tag` = poprzedni TAG (7 znaków z historii wdrożeń albo z
  `./infra/vm/vm.sh status`). Na VM zostają 3 ostatnie obrazy.
- Lokalnie: `./infra/vm/vm.sh rollback <TAG>`. Logi: `./infra/vm/vm.sh logs` (albo `logs caddy`, `logs db`).

## Zdjęcie Żorka
1. Przygotuj zdjęcie: WebP, dłuższy bok ≤ 800 px, ≤ 300 KB, bez danych GPS z aparatu (WebP z `cwebp` ich nie zapisuje):
   ```bash
   cwebp -q 80 -resize 800 0 zdjecie.jpg -o backend/src/main/resources/photos/3.webp   # 3 = nr Żorka
   ```
   (`sudo apt install webp`). Nazwa pliku: małe litery, cyfry, `-`.
2. W źródle `backend/src/main/resources/zorki.json` dopisz przy Żorku pola (opcjonalne):
   ```json
   { "id": 3, "name": "…", "gps": "…", "photo": "3.webp", "description": "Krótki opis.", "funFact": "Ciekawostka." }
   ```
3. Wygeneruj dane gry i sprawdź:
   ```bash
   cd tools && npm ci && node import-zorki.mjs      # sprawdza nazwę, istnienie i rozmiar pliku
   cd ../backend && ./gradlew test --tests '*DataTest'
   ```
4. Commit (zdjęcie + oba `zorki.json`), push, deploy jak wyżej. Zdjęcie pojawi się w Kolekcji po odbiorze Żorka.

Repo jest publiczne: dodawaj tylko zdjęcia, do których masz prawa (własne albo z licencją).

## Aktualizacje zależności (Dependabot)
Co poniedziałek Dependabot otwiera PR-y z aktualizacjami (akcje, npm, Gradle, obrazy Docker). Zielone CI w PR → **Merge**,
potem deploy jak wyżej. Czerwone CI → zostaw PR albo napraw na `main`.

## Przegląd bezpieczeństwa
- Agent `security-auditor` (`.claude/agents/security-auditor.md`, dla Copilota `.github/agents/`): tylko czyta i oddaje
  raport z poprawkami. Uruchamiaj przed większym wdrożeniem i po zmianach w API, autoryzacji, infra albo CI.
  Ostatni raport: `docs/security/`.
- Workflow **Security** działa też co tydzień, więc nowe CVE w niezmienionym kodzie też wyjdą.

## Jednorazowa konfiguracja (człowiek)
1. **Deploy z GitHub:** `./infra/vm/setup-deploy-key.sh` → dodaj 3 sekrety w Settings → Environments → `production`
   (`VM_HOST`, `VM_KNOWN_HOSTS`, `VM_SSH_KEY`). Klucz CI na VM może tylko `load`, `config`, `up <tag>`, `status`
   (`infra/vm/deploy-hook.sh`); nie ma powłoki. Hasło bazy nie trafia do GitHuba.
2. **Settings → Code security:** włącz Dependabot alerts, Dependabot security updates, Secret scanning i Push protection
   (dla repo publicznego za darmo).
3. **Settings → Actions → General:** „Workflow permissions” = Read repository contents (domyślne dla nowych repo).

## Sekrety: gdzie są (nigdy w repo)
| Sekret | Miejsce |
|---|---|
| Hasło bazy | `~/.rozswietl-pg` (laptop), `/opt/rozswietl/.env` na VM (chmod 600) |
| Klucz SSH administratora VM | `~/.ssh/rozswietl_vm` |
| Klucz SSH deployu z GitHuba | `~/.ssh/rozswietl_deploy` + sekret `VM_SSH_KEY` w environment `production` |
| Logowanie do Azure | `~/.azure/` (`az login`) |

Wyciek któregoś z nich: wygeneruj nowy (usuń plik klucza i uruchom ponownie `create-vm.sh`/`setup-deploy-key.sh`;
hasło bazy: `ALTER USER rz PASSWORD …` na VM + nowy `~/.rozswietl-pg` i `.env`), stary unieważnij.
