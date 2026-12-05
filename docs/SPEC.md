# Rozświetl Żory — specyfikacja MVP (hackathon)

## Cel
Webowa aplikacja (PWA) promująca Żory: gracze spacerują po mieście, rozświetlają heksy spod mgły, zdobywają punkty,
przejmują heksy, ulepszają je i walczą o teren w gildiach. Żorki ze Szlaku Żorka to stałe punkty, w których co jakiś czas
odbiera się punkty. Celem jest **działające demo na hackathon** na Androidzie z Chrome, hostowane na Azure
(Container Apps + PostgreSQL).

Wizja dalszego rozwoju (nie obowiązuje w MVP): `docs/GRA.md`, wstrzymane wymagania Etapu 2: `docs/ETAP2.md`.

## Poza zakresem (MVP)
- Logowanie (Google, e-mail), odzyskiwanie konta. Konto to nick + token zapisany w telefonie.
- Antycheat: fake GPS i edycja żądań są akceptowane. Serwer sprawdza tylko poprawność danych i reguły gry.
- Śledzenie w tle / przy zablokowanym ekranie, tryb offline, aplikacje natywne, powiadomienia push.
- Okręgi poszukiwań 100/40 m i podpowiedzi do Żorków (z wcześniejszej wersji MVP).
- Budowle, rajdy wieloosobowe, Żar, ligi, sezony (wizja w `docs/GRA.md`).
- Panel admina, język inny niż polski, oficjalne wsparcie iOS/Safari i desktopu.

## Słownik
- **Heks:** komórka H3 res 9 (~170 m krawędzi) w granicach Żor.
- **Wizyta:** odczyt GPS z accuracy ≤ 50 m w heksie miasta, wysłany na serwer.
- **Obecność:** przyjęta wizyta gracza w danym heksie nie starsza niż 2 min.
- **Saldo:** punkty do wydania. **Suma:** wszystkie punkty zdobyte od początku (ranking). Wydawanie nie zmniejsza sumy.
- **Heks gracza:** heks przejęty przez gracza (maks. 5 na gracza).
- **Gildia:** grupa graczy. Kontroluje wszystkie heksy swoich członków.

## Wymagania

### Mapa i mgła
- R1. Mapa OSM (Leaflet), z widocznym podpisem „© OpenStreetMap contributors”.
- R2. Siatka H3 res 9 w granicach administracyjnych Żor (relacja OSM), komórki, których środek leży w granicy.
  Lista komórek wygenerowana raz i dostarczona jako plik statyczny (~600 heksów).
- R3. Mgła: heks miasta, którego gracz nie odwiedził w ostatnich **12 h**, jest przykryty mgłą. Odwiedzony heks jest odkryty
  przez 12 h od ostatniej wizyty. Poza granicą miasta nie ma mgły.
- R4. Odkrywanie: `watchPosition` (enableHighAccuracy). Odczyt z accuracy ≤ 50 m daje wizytę w heksie pod graczem.
  Klient wysyła wizytę przy zmianie heksa oraz co 60 s, gdy gracz stoi w tym samym heksie (podtrzymanie obecności).
  Odczyty z accuracy > 50 m są ignorowane.
  Anty-teleport (audyt bezpieczeństwa 2026-12-05): wizyta w heksie dalszym niż 350 m + `max-speed-mps` × sekundy od
  ostatniej wizyty jest odrzucana (`400 INVALID`). `game.visit.max-speed-mps`: 0 = wyłączone (domyślnie, testy),
  produkcja 20 m/s (`infra/vm/docker-compose.yml`).
- R5 (should). Screen Wake Lock podczas aktywnej sesji. Onboarding mówi: „nie wygaszaj ekranu”.

### Punkty
- R6. Odkrycie: wizyta w heksie, którego gracz nie odwiedził w ostatnich 12 h, daje **10 pkt** (× mnożnik eventu, R7).
  Kolejne wizyty w odkrytym heksie nie dają punktów.
- R7. Eventy:
  - co pełną godzinę serwer losuje **5 eventów** w heksach miasta (bez heksów Żorków, bez powtórzeń);
  - mnożnik eventu to 2, 3 albo 5, a event trwa 60 min;
  - losowanie jest deterministyczne z numeru godziny (ten sam wynik po restarcie serwera);
  - eventy są widoczne na mapie zawsze, także pod mgłą;
  - pierwsza wizyta gracza w heksie eventu w czasie jego trwania daje bonus **20 × mnożnik**;
  - punkty za odkrycie tego heksa w czasie eventu są mnożone przez mnożnik.
- R8. Żorki:
  - heksy Żorków można przejmować i atakować jak inne heksy (zmiana 2026-12-05); właściciel heksa nie blokuje odbioru;
  - gracz obecny w heksie Żorka może przy każdym Żorku w tym heksie nacisnąć „Odbierz”: **50 pkt** (× mnożnik eventu)
    raz na **12 h** na Żorka (zmiana 2026-12-05, wcześniej 4 h);
  - pierwszy odbiór dodaje Żorka do kolekcji z datą.
- R9. Saldo i suma: każde zdobycie punktów zwiększa saldo i sumę. Wydatki (ulepszenia, ataki) zmniejszają tylko saldo.
  Saldo nie może spaść poniżej 0.

### Heksy graczy
- R10. Przejęcie wolnego heksa jest bezpłatne. Warunki:
  - gracz jest obecny w heksie;
  - heks jest w mieście i nie ma właściciela (heks Żorka też);
  - gracz ma mniej niż 5 heksów.
- R11. Przychód:
  - heks daje właścicielowi bazowo **5 pkt/h**, naliczane automatycznie, bez wizyt;
  - przychód maleje co dzień o 5% wartości bazowej, a przelicznik wynosi `max(0, 1 − 0,05 × pełne_dni_od_przejęcia)`;
  - po 20 dniach heks nic nie generuje;
  - spadek liczy się od przejęcia przez **obecnego** właściciela, więc nowy właściciel zaczyna od 100%;
  - przykład: heks bez ulepszeń daje 120 pkt w 1. dobie, 114 w 2., łącznie 1260 przez 20 dni.
- R12. Ulepszenia:
  - każdy heks gracza ma dwie wykluczające się ścieżki: **Przychód** albo **Obrona**;
  - pierwsze ulepszenie wybiera ścieżkę na stałe dla tego heksa (do utraty heksa);
  - poziomy 1–5, a poziom n kosztuje **50·n²** pkt (50, 200, 450, 800, 1250);
  - ulepszanie nie wymaga obecności;
  - Przychód poziomu n daje `5 × (1 + 0,5n)` pkt/h przed spadkiem (poziom 5: 17,5 pkt/h);
  - Obrona poziomu n wynosi `50 + 100n` (poziom 5: 550). Heks bez ścieżki Obrony ma obronę 50.
- R13. Atak:
  - gracz obecny w cudzym heksie wydaje P pkt (1 ≤ P ≤ saldo);
  - warunki: heks nie należy do gracza ani do członka jego gildii, nie ma tarczy, a gracz ma mniej niż 5 heksów;
  - gdy `P + uszkodzenia > obrona`, heks zostaje przejęty: nowy właściciel, poziom 0, brak ścieżki, spadek od 100%,
    **tarcza 30 min** (heksa nie można atakować);
  - w przeciwnym razie P dolicza się do uszkodzeń heksa. Uszkodzenia znikają 60 min po ostatnim ataku, więc gildia może
    atakować razem;
  - wydane punkty przepadają zawsze.
  - Przykład: obrona 50, atak 50 → porażka, uszkodzenia 50; drugi atak 1 pkt w ciągu godziny → 51 > 50 → przejęcie.
- R14. Porzucenie heksa w każdej chwili, bez zwrotu punktów.

### Gildie
- R15. Gildia:
  - nazwa 3–24 znaków, unikalna, z prostym filtrem słów;
  - kolor przydzielany z palety 12 kolorów;
  - 6-znakowy kod dołączenia, maks. 30 członków;
  - gracz należy do maks. 1 gildii i może z niej wyjść w każdej chwili (heksy zostają przy nim);
  - gildia znika, gdy wyjdzie z niej ostatni członek.
- R16. Gildia kontroluje wszystkie heksy swoich członków (maks. 5 × liczba członków). Członkowie tej samej gildii nie mogą się atakować.
- R17. Terytorium na mapie:
  - heksy graczy w kolorze gildii (gracz bez gildii: szary), widoczne także pod mgłą;
  - po dotknięciu heksa panel pokazuje gildię, poziom, ścieżkę, obronę, uszkodzenia i tarczę;
  - nick właściciela widzi tylko jego gildia, a inni widzą nazwę gildii albo „Samotny gracz”.

### Ranking i kolekcja
- R18. Ranking: top 20 graczy według sumy punktów, top 10 gildii według liczby heksów (remis: suma punktów członków).
- R19. Kolekcja: 32 karty. Odebrane: zdjęcie lub placeholder, nazwa, opis, data odbioru. Nieodebrane: przyciemniona sylwetka.
  Licznik „X / 32”.

### Konto i brak lokalizacji
- R20. Konto:
  - przy pierwszym wejściu gracz podaje nick (3–16 znaków, unikalny, prosty filtr słów);
  - serwer zwraca losowy token (≥ 128 bitów), który telefon trzyma w `localStorage` i wysyła w nagłówku
    `X-Player-Token`;
  - utrata tokenu = utrata konta (akceptowane w MVP);
  - serwer przechowuje tylko skrót tokenu.
- R21. Odmowa zgody na lokalizację albo wyłączony GPS: tryb przeglądania (mapa, terytorium, eventy, kolekcja, ranking,
  gildia działają; wizyty, przejęcia, ataki i odbiór Żorków są zablokowane) + baner z instrukcją włączenia lokalizacji
  w Chrome na Androidzie.

### Dane i backend
- R22. Spring Boot (Java 25) serwuje zbudowany frontend, API (`/api/**`) i dane statyczne (siatka heksów, Żorki, zdjęcia).
  Stan gry jest w PostgreSQL (Azure Database for PostgreSQL Flexible), schemat w migracjach Flyway.
- R23. Dane Żorków w `backend/src/main/resources/data/zorki.json`: id, nr, nazwa, lat/lng (dziesiętne), heks H3,
  opis, ciekawostka, zdjęcie lub `null`. Źródło bazowe: `src/main/resources/zorki.json` (32 Żorki, współrzędne w stopniach,
  minutach i sekundach). Opisy na start mogą być placeholderami.
- R24. Prywatność:
  - klient wysyła tylko id heksa i accuracy, bez współrzędnych;
  - serwer przechowuje wizyty gracza per heks tylko przez 12 h (potem je kasuje) oraz ostatni heks gracza (do obecności);
  - surowy ślad GPS nigdy nie jest zapisywany.
- R25. Wszystkie teksty UI w katalogu `frontend/src/texts/` (łatwe dodanie EN później).
- R26. Wszystkie liczby gry (12 h, 10 pkt, eventy, 50 pkt / 12 h, 5 heksów, przychód, spadek, koszty, obrona, tarcza,
  uszkodzenia, limit gildii) są w konfiguracji `game.*` w `application.yaml`. Testy używają wartości domyślnych z tej specyfikacji.

## Decyzje
| Temat | Decyzja | Dlaczego / kompromis |
|---|---|---|
| Platforma | Web/PWA | Jeden kod, wejście z QR; odkrywanie tylko przy włączonym ekranie |
| Frontend | React + Vite + TS + react-leaflet + h3-js | Leaflet obsługuje kafelki OSM; h3-js liczy heks z pozycji |
| Backend | Spring Boot 4 / Java 25, JdbcClient, Flyway | Jeden artefakt do deployu |
| Baza | Azure Database for PostgreSQL Flexible (B1ms) | Dane przetrwają restart i deploy; ~15–25 USD/mies. |
| Hosting | Azure Container Apps (HTTPS od Azure) | Geolokalizacja w przeglądarce wymaga HTTPS |
| Źródło prawdy | Serwer liczy punkty, mgłę, przychód, ataki | Gildie i ranking wymagają wspólnego stanu |
| Konta | Nick + token w telefonie | Na jutro bez logowania; utrata tokenu = utrata konta |
| Liczenie w czasie | Leniwe (przychód, wygasanie mgły, uszkodzenia, tarcza) przy odczycie i zapisie | Brak zadań w tle poza sprzątaniem wizyt starszych niż 12 h |
| Eventy | Deterministyczne z numeru godziny | Bez stanu w bazie, ten sam wynik po restarcie |
| Spadek przychodu | 5%/dzień od przejęcia, reset przy zmianie właściciela | Zapobiega okopaniu się i farmieniu w nieskończoność |
| Ścieżki ulepszeń | Przychód albo Obrona, wybór na stałe | Wybór strategii na każdym heksie |
| Atak | Punktami, na miejscu, z uszkodzeniami na 60 min | Proste, wymaga chodzenia, pozwala gildii atakować razem |
| Antycheat | Brak | Demo; fake GPS akceptowany |
| Prywatność | Id heksów zamiast współrzędnych; wizyty kasowane po 12 h; nick widoczny tylko dla gildii | Minimum danych o tym, kto gdzie bywa |
| Język | Polski | |
| Urządzenia | Android + Chrome | Tylko tam testujemy |

## Ryzyka
- **Czas:** produkt na jeden dzień, a repo to szkielet. Łagodzenie: kontrakty i schemat bazy zamrożone na starcie (Etap 0),
  3 sesje równolegle na rozłącznych plikach, tryb mock frontu, priorytety w `docs/PLAN.md`.
- **Azure na ostatnią chwilę:** pierwszy deploy (szkielet + baza + HTTPS) robimy zaraz po Etapie 0.
- **Ekran zgaszony = brak wizyt.** Łagodzenie: Wake Lock (R5), komunikat w onboardingu.
- **Dokładność GPS w centrum** (5–50 m): wizyta może trafić w sąsiedni heks. Akceptujemy; heks ma ~300 m szerokości.
- **Kilka Żorków w jednym heksie** (centrum): heks Żorka może mieć kilka Żorków; odbiór jest per Żorek (R8).
- **Utrata tokenu** (wyczyszczenie danych przeglądarki, incognito) = utrata konta. Akceptujemy w MVP.
- **Ujawnienie miejsca zamieszkania** przez heks przy domu: nick właściciela widzi tylko gildia (R17); heks to ~300 m, nie adres.
- **Balans liczb:** wartości startowe w `game.*` (R26), strojone po testach w terenie bez zmiany kodu.
- **Polityka serwera kafelków `tile.openstreetmap.org`:** na demo OK; przy wdrożeniu zmiana dostawcy.
- **Granica miasta z OSM** (Overpass niedostępny): granicę zapisujemy w repo raz; w ostateczności prostokąt Żor.
- **Fake GPS na demo:** wybrać i przećwiczyć (Chrome DevTools → Sensors albo aplikacja mock location na Androidzie).
- **Licencje:** OSM (ODbL, atrybucja), dane z Wikipedii (CC BY-SA) — bierzemy tylko fakty, teksty piszemy sami.

## Jak sprawdzimy, że działa
### Testy automatyczne
- Dane: 32 Żorki z unikalnymi id, współrzędne w bbox Żor (≈ 50,00–50,07 N, 18,60–18,76 E), każdy heks Żorka jest w siatce
  miasta; siatka ma 500–800 unikalnych komórek res 9.
- Mgła i odkrycie: wizyta w t → 10 pkt; ponowna wizyta w t + 11 h 59 min → 0 pkt; w t + 12 h → 10 pkt; accuracy 51 → odrzucona.
- Eventy: ta sama godzina → te same 5 heksów i mnożniki; żaden event w heksie Żorka; bonus 20 × M tylko raz na event;
  odkrycie w heksie eventu ×M.
- Żorki: odbiór → 50 pkt; po 11 h 59 min → odmowa; po 12 h → 50 pkt; heks Żorka da się przejąć, odbiór dalej działa; bez obecności → odmowa; pierwszy odbiór dodaje do kolekcji.
- Przychód: heks bez ulepszeń → 120 pkt w 1. dobie, 114 w 2., 1260 łącznie, 0 po 20 dniach; po przejęciu przez innego gracza znów 5 pkt/h.
- Ulepszenia: koszty 50/200/450/800/1250; ścieżka Obrona blokuje Przychód; obrona 50 + 100n; poziom 6 → odmowa; brak salda → odmowa.
- Atak: obrona 50, atak 50 → porażka i uszkodzenia 50; atak 1 w ciągu 60 min → przejęcie; ten sam atak po 61 min → porażka;
  tarcza 30 min; atak na heks członka własnej gildii → odmowa; 6. heks → odmowa.
- Gildie: 31. członek → odmowa; nazwa zajęta → odmowa; terytorium dla obcej gildii bez nicku właściciela.
- Prywatność: po 12 h i sprzątaniu w bazie nie ma wizyt gracza starszych niż 12 h; żadne żądanie klienta nie zawiera `lat`/`lng`.
- Frontend: heks pod mgłą / odkryty wg czasu wizyty; przycisk „Przejmij” / „Atakuj” / „Odbierz” tylko przy obecności;
  baner przy braku zgody na lokalizację.

### Testy manualne (Android + Chrome, URL na Azure przez HTTPS)
1. Wejście z QR → nick → zgoda na lokalizację → pozycja na mapie, mgła, eventy, Żorki.
2. Odmowa zgody → tryb przeglądania + baner.
3. Spacer → heksy znikają spod mgły, saldo rośnie o 10 pkt za heks.
4. Wejście w heks eventu → bonus i mnożnik.
5. Heks Żorka → „Odbierz” → +50 pkt → karta w kolekcji.
6. Przejęcie wolnego heksa → kolor na mapie → ulepszenie Przychodu → przyrost salda po godzinie.
7. Dwa telefony w dwóch gildiach → atak → przejęcie → tarcza.
8. Ranking pokazuje graczy i gildie.
9. Próba generalna demo z wybraną metodą fake GPS.
