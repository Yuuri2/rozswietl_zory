# ✨ Rozświetl Żory

**Odkrywaj miasto, rozświetlaj heksy i walcz o Żory ze swoją gildią.**

Rozświetl Żory to mobilna gra terenowa promująca miasto. Gracz odkrywa mapę podczas spaceru, zbiera punkty i Żorki,
przejmuje oraz rozwija heksy, a następnie rywalizuje o terytorium z innymi graczami.

**Java 25 · Spring Boot 4 · React 19 · TypeScript · Leaflet · H3 · PostgreSQL 16**

**▶ Zagraj: <https://rozswietl-2137.francecentral.cloudapp.azure.com>** — otwórz w Chrome na telefonie i zezwól
na lokalizację.

> Projekt MVP na hackathon. Najwygodniej uruchomić go lokalnie w Chrome; symulator lokalizacji pozwala testować grę
> bez wychodzenia na zewnątrz.

## Spis treści

- [Co można robić w grze](#co-można-robić-w-grze)
- [Uruchomienie lokalne](#uruchomienie-lokalne)
- [Symulacja lokalizacji](#symulacja-lokalizacji)
- [Testy](#testy)
- [Jak to działa](#jak-to-działa)
- [Dokumentacja](#dokumentacja)
- [Wdrożenie](#wdrożenie)

## Co można robić w grze

- **Odkrywać Żory** na mapie OpenStreetMap z siatką heksów H3, mgłą i aktywnymi eventami.
- **Zdobywać punkty** za nowe odkrycia oraz odwiedzać Żorki, by rozwijać kolekcję.
- **Przejmować heksy**, wybierać ich ścieżkę rozwoju i zdobywać z nich przychód.
- **Atakować i bronić terytorium** — heksy członków gildii tworzą wspólną kontrolę obszaru.
- **Zakładać gildie**, dołączać do innych i porównywać wyniki w rankingu.
- **Testować bez GPS** przy użyciu wbudowanego symulatora pozycji, ograniczonego do siatki miasta.

Wizyty wysyłają do serwera identyfikator heksa i dokładność GPS, a nie surowe współrzędne. Konto to nick i token
przechowywany w przeglądarce; serwer przechowuje tylko skrót tokenu. Utrata danych przeglądarki oznacza utratę dostępu
do konta.

## Uruchomienie lokalne

Wymagane: **Docker z Compose**, **Node.js 22+**, `curl` oraz Bash. Do opcji `--smoke` potrzebne jest też `jq`.
Gradle pobiera wymagany JDK 25 przez toolchain. Skrypt startowy jest przeznaczony dla Linuxa lub WSL.

```bash
git clone https://github.com/Yuuri2/rozswietl_zory.git
cd rozswietl_zory
./scripts/dev.sh --open
```

Skrypt uruchamia lokalną bazę PostgreSQL, backend i frontend. Przy pierwszym starcie pobiera zależności frontendu
i może dłużej budować backend. Gdy zobaczysz `GOTOWE`, aplikacja będzie dostępna pod adresem
**http://localhost:5173**; API działa pod `http://localhost:8080/api`.

Przydatne warianty:

```bash
./scripts/dev.sh             # start bez otwierania przeglądarki
./scripts/dev.sh --smoke     # start i test API (tworzy testowych graczy w bazie dev)
./scripts/dev.sh --open      # start i otwarcie przeglądarki
```

Zatrzymanie: `Ctrl+C` zatrzymuje backend i frontend. Baza pozostaje uruchomiona, a jej dane są zachowane.
Zatrzymaj ją poleceniem:

```bash
docker compose -f docker-compose.dev.yml down
```

Jeśli Docker wymaga aktywacji grupy użytkownika w Linuxie:

```bash
sg docker -c "./scripts/dev.sh --open"
```

## Symulacja lokalizacji

Domyślnie aplikacja używa GPS przeglądarki. Aby rozpocząć od symulowanej pozycji:

```bash
VITE_DEMO_LOCATION=1 ./scripts/dev.sh --open
```

Po rejestracji steruj ruchem **strzałkami** i ustaw prędkość suwakiem (1–100 km/h, domyślnie 100). Symulator pozostaje w granicach
siatki Żor. Panel w grze pozwala przełączyć się między symulacją a prawdziwym GPS.

Do pokazu pełnej rozgrywki bez wychodzenia uruchom backend i frontend w osobnych terminalach. Ten wariant korzysta
z prawdziwego lokalnego API i bazy, nie z przykładowych odpowiedzi mock. Używa portów 8081 i 5174, aby nie kolidować
z innymi lokalnymi usługami:

```bash
docker compose -f docker-compose.dev.yml up -d --wait db
```

Terminal 1 — backend:

```bash
cd backend
./gradlew --no-daemon --console=plain bootRun --args='--server.port=8081'
```

Terminal 2 — frontend z symulatorem:

```bash
cd frontend
VITE_DEMO_LOCATION=1 VITE_API_MOCK=0 VITE_API_TARGET=http://127.0.0.1:8081 \
  npx -y node@22 "$(command -v npm)" run dev -- --host 127.0.0.1 --port 5174 --strictPort
```

Otwórz **http://127.0.0.1:5174**, załóż lokalnego gracza, kliknij mapę i poruszaj się strzałkami. Punkty, mgła,
przejmowanie heksów, Żorki, gildie i ranking korzystają wtedy z normalnego backendu; stan demo zapisuje się w lokalnej
bazie deweloperskiej.

## Testy

Uruchamiaj testy z katalogu projektu. Testy backendu używają Testcontainers, więc wymagają działającego Dockera.

```bash
(cd backend && ./gradlew test)
(cd frontend && npm ci && npx vitest run && npm run build && npm run lint)
```

Pełna weryfikacja buduje obraz i uruchamia kontenery:

```bash
./scripts/verify.sh
```

Testy przeglądarkowe Playwright wymagają działającej aplikacji (`./scripts/dev.sh`) oraz jednorazowej instalacji
przeglądarki Chromium:

```bash
cd e2e
npm ci
npx playwright install chromium
npx playwright test
```

Szczegóły ręcznego testowania, symulacji GPS i API znajdziesz w [docs/TESTOWANIE.md](docs/TESTOWANIE.md).

## Jak to działa

```mermaid
flowchart LR
    Browser["Przeglądarka<br/>React · Leaflet · H3"] -->|"HTTP / JSON"| API["Spring Boot<br/>REST API"]
    API --> DB[("PostgreSQL 16<br/>Flyway")]
    API --> Static["Frontend i dane<br/>siatka H3 · Żorki"]
```

- **Frontend** (`frontend/`) odpowiada za mapę, GPS, mgłę, interfejs gry i klienta API. Tryb demonstracyjny używa
  tej samej ścieżki wizyt co prawdziwy GPS.
- **Backend** (`backend/`) obsługuje konta, wizyty, punkty, eventy, Żorki, heksy, gildie i ranking. Stan gry zapisuje
  w PostgreSQL, a schemat aktualizuje przez Flyway.
- **Kontrakty i przykłady** (`docs/CONTRACTS.md`, `contracts/examples/`) utrzymują zgodność API, frontendu i backendu.
- **Dockerfile** buduje jeden obraz, w którym Spring Boot serwuje API i gotowy frontend.

## Dokumentacja

| Dokument | Zawartość |
|---|---|
| [docs/SPEC.md](docs/SPEC.md) | Zasady gry i wymagania MVP (R1–R26) |
| [docs/PLAN.md](docs/PLAN.md) | Etapy implementacji, odpowiedzialności i kryteria gotowości |
| [docs/CONTRACTS.md](docs/CONTRACTS.md) | API, typy danych, błędy i przykłady |
| [docs/TESTOWANIE.md](docs/TESTOWANIE.md) | Lokalny start, testy manualne, GPS i E2E |
| [docs/AZURE.md](docs/AZURE.md) | Wdrożenie i infrastruktura |
| [docs/GRA.md](docs/GRA.md) | Dalsza wizja projektu |
| [docs/ETAP2.md](docs/ETAP2.md) | Wstrzymane pomysły na rozwój po MVP |

## Wdrożenie

Instrukcje znajdują się w [docs/AZURE.md](docs/AZURE.md). Projekt zawiera skrypty dla VM z Dockerem i HTTPS
oraz alternatywny wariant Azure Container Apps. Tworzenie i usuwanie zasobów chmurowych wykonuje świadomie człowiek;
wdrożenie może generować koszty.
