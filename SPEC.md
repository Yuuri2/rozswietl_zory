# Rozświetl Żory — specyfikacja MVP (hackathon)

## Cel
Webowa aplikacja (PWA) promująca Żory: gracz spaceruje po mieście, rozświetla heksagonalną mgłę wojny
i kolekcjonuje 32 figurki ze Szlaku Żorka. Celem na teraz jest **działające demo na hackathon (24–48 h)**
na Androidzie z Chrome, hostowane na Azure, które da się rozwinąć po wydarzeniu (ranking, konta).

## Poza zakresem (MVP)
- Ranking, % odkrycia mapy w UI, konta/logowanie, synchronizacja postępu między urządzeniami.
- Jakikolwiek antycheat (fake GPS i edycja localStorage są akceptowane).
- Śledzenie w tle / przy zablokowanym ekranie, tryb offline, aplikacje natywne, sklepy.
- Panel admina — treści edytowane w pliku JSON w repo.
- Język inny niż polski; oficjalne wsparcie iOS/Safari i desktopu.
- Baza danych — backend nie przechowuje danych graczy.

## Wymagania

### Mapa i mgła
- R1. Mapa OSM (Leaflet), z widocznym podpisem „© OpenStreetMap contributors”.
- R2. Siatka H3 res 9 (~170 m krawędzi) ograniczona do granic administracyjnych Żor (relacja OSM);
  lista komórek wygenerowana raz i dostarczona jako plik statyczny (~600 heksów).
- R3. Nieodkryte heksy w granicach miasta przykryte półprzezroczystą „mgłą”; poza granicą brak mgły.
- R4. Odkrywanie: przy każdym odczycie `watchPosition` (enableHighAccuracy) z accuracy ≤ 50 m odkrywany jest
  cały heks pod bieżącą pozycją. Brak interpolacji między punktami, brak limitu prędkości.
- R5. Odczyty z accuracy > 50 m są ignorowane przy odkrywaniu.
- R6 (should). Screen Wake Lock podczas aktywnej sesji, żeby ekran nie gasł (zgaszony ekran = brak GPS).

### Żorki — lokalizacja i podpowiedzi
- R7. Każdy z 32 Żorków widoczny na mapie zawsze (niezależnie od mgły) jako okrąg r = 100 m,
  którego środek jest **przesunięty** względem figurki o stały offset zapisany w danych
  (nie losowany w runtime → brak triangulacji przez odświeżanie). Figurka zawsze wewnątrz okręgu.
- R8. Podpowiedź 1: tekst (pisany ręcznie). Podpowiedź 2 dostępna dopiero po 1: okrąg zmniejsza się do r = 40 m
  (osobny stały offset, nadal zawiera figurkę). Podpowiedzi darmowe; ich użycie zapisujemy w postępie.

### Zbieranie
- R9. Przycisk „Zbierz” aktywny gdy: `dystans ≤ 20 m + min(accuracy, 20 m)` (maks. 40 m).
- R10. Gdy accuracy > 50 m: przycisk wyszarzony z komunikatem „Czekam na lepszy sygnał GPS”.
- R11. Dystans liczony na kliencie (haversine); dokładne współrzędne są w danych wysyłanych do przeglądarki.
- R12. Po zebraniu: ekran gratulacji, okrąg zamienia się w pinezkę z miniaturą zdjęcia w dokładnym miejscu.

### Kolekcja
- R13. Ekran kolekcji z 32 kartami: zebrane — pełne zdjęcie, nieodebrane — przyciemniona sylwetka.
- R14. Karta Żorka: nazwa, data ustawienia, lokalizacja, opis, ciekawostka (dla zebranych).
- R15. Licznik „X / 32”.

### Brak lokalizacji
- R16. Odmowa zgody / wyłączony GPS: tryb przeglądania (mapa, okręgi, kolekcja działają; odkrywanie i zbieranie
  zablokowane) + baner z instrukcją włączenia lokalizacji w Chrome na Androidzie.

### Dane i backend
- R17. Spring Boot serwuje: zbudowany frontend, `GET /api/zorki` (dane 32 Żorków), siatkę heksów, zdjęcia.
  Wymaga dodania `spring-boot-starter-web`.
- R18. Dane Żorków w `src/main/resources/data/zorki.json`: id, nr, nazwa, data, lokalizacja (adres), lat, lng,
  opis, ciekawostka, podpowiedź tekstowa, ścieżka zdjęcia, środki okręgów r100 i r40.
  Źródło bazowe: tabela „Szlak Żorka” z pl.wikipedia (32 pozycje, stan na 10.11.2026).
- R19. Opisy, ciekawostki i podpowiedzi piszemy sami; na start placeholdery.
- R20. Zdjęcia własne (wszystkie 32), robione w terenie — przy okazji weryfikacja współrzędnych.
- R21. Postęp gracza wyłącznie w `localStorage`, wersjonowany:
  `{ version: 1, discoveredHexes: [...], collected: { [id]: timestamp }, hints: { [id]: 0|1|2 } }`.
  Surowy ślad GPS nigdy nie jest zapisywany ani wysyłany.
- R22. Wszystkie teksty UI w jednym pliku (łatwe dodanie EN później).

## Decyzje
| Temat | Decyzja | Dlaczego / kompromis |
|---|---|---|
| Platforma | Web/PWA | Jeden kod, wejście z QR; odkrywanie tylko przy włączonym ekranie |
| Frontend | React + Vite + Leaflet (react-leaflet) + h3-js | Leaflet naturalnie obsługuje kafelki rastrowe OSM |
| Backend | Spring Boot 4 / Java 25 (istniejący szkielet), serwuje API + static | Jeden artefakt do deployu |
| Hosting | Azure (HTTPS zapewnia Azure) | Geolokalizacja w przeglądarce wymaga HTTPS |
| Mapa | OpenStreetMap z atrybucją | Licencja ODbL; ograniczenia serwera kafelków — patrz Ryzyka |
| Konta | Brak; anonimowo | Konto i UUID wrócą razem z rankingiem |
| Postęp | localStorage | Bez bazy; kosztem utraty postępu przy czyszczeniu przeglądarki |
| Prywatność | Tylko ID heksów, lokalnie | Brak danych osobowych na serwerze → brak problemu RODO |
| Antycheat | Brak | Bez rankingu oszukiwanie nikomu nie szkodzi |
| Heksy | H3 res 9, w granicach Żor | Kompromis szczegółowość vs. tempo odkrywania; gotowe pod % odkrycia |
| Okręgi | 100 m → 40 m, stałe przesunięte środki | Przybliżenie bez zdradzania pozycji |
| Promień zbierania | 20 m + min(acc, 20 m), blokada przy acc > 50 m | Tolerancja słabego GPS bez zbierania „z innej ulicy” |
| Język | Polski | |
| Urządzenia docelowe | Android + Chrome | Tylko tam testujemy |
| Tryb demo | Fake GPS — **otwarte, do ustalenia przed prezentacją** | Opcje: aplikacja mock location w opcjach dewelopera Androida, Chrome DevTools → Sensors |

## Ryzyka
- **Ekran zgaszony = brak śledzenia.** PWA nie dostaje GPS w tle → „dziury” w odkrytej mapie. Łagodzenie: Wake Lock (R6), komunikat w onboardingu.
- **Dokładność GPS w centrum/przy budynkach** (5–50 m, w budynkach 100 m+) → frustracja przy zbieraniu lub odkrycie sąsiedniego heksa na granicy. Łagodzenie: R9/R10, testy w terenie.
- **Utrata postępu** po wyczyszczeniu danych, w trybie incognito lub na innym urządzeniu — świadomie akceptowane w MVP.
- **Polityka serwera kafelków `tile.openstreetmap.org`**: licencja danych jest darmowa z atrybucją, ale serwer kafelków zakazuje intensywnego ruchu z aplikacji i pobierania offline. Na demo OK; przy realnym wdrożeniu konieczna zmiana dostawcy lub własne kafelki.
- **Nieaktualne lokalizacje** — część Żorków była przenoszona (np. nr 1 do 2021 na Rynku, nr 2 do 2018 na ul. Klimka); Wikipedia może się mylić. Łagodzenie: weryfikacja przy robieniu zdjęć.
- **Nakład treści**: 32 zdjęcia (obejście całego miasta, w tym Rogoźna, Rój, Kleszczów) + 32 opisy/ciekawostki/podpowiedzi w 24–48 h. Łagodzenie: placeholdery, priorytet dla Śródmieścia (12 Żorków).
- **Fake GPS niewybrany** — ryzyko, że demo nie zadziała na sali. Ustalić i przećwiczyć przed prezentacją.
- **Deploy na Azure na ostatnią chwilę** — zrobić pierwszy deploy wcześnie (sam szkielet + HTTPS + test geolokalizacji na telefonie).
- **Heksy na granicy miasta** częściowo wychodzą poza Żory — przyjmujemy komórki, których środek leży w granicy.
- **Licencja Wikipedii (CC BY-SA)** — z tabeli bierzemy tylko fakty (nazwy, daty, współrzędne); teksty piszemy sami, w aplikacji dodajemy źródło.

## Jak sprawdzimy, że działa
### Testy automatyczne
- Backend: test walidujący `zorki.json` — 32 unikalne id, współrzędne w bbox Żor (≈50.02–50.05 N, 18.62–18.73 E),
  każdy plik zdjęcia istnieje, wymagane pola niepuste.
- Backend: test, że dla każdego Żorka figurka leży wewnątrz okręgu r100 i r40 (dystans od środka ≤ r).
- Backend: `GET /api/zorki` zwraca 200 i 32 elementy.
- Frontend (unit): reguła zbierania (granice: 20 m/acc 0 → tak; 40 m/acc 20 → tak; 41 m → nie; acc 51 → zablokowane),
  odkrywanie heksa (acc > 50 ignorowane, komórka spoza granicy nie jest zapisywana), migracja/odczyt schematu localStorage.

### Testy manualne (Android + Chrome, URL na Azure przez HTTPS)
1. Wejście z QR → prośba o lokalizację → zgoda → pozycja na mapie, okręgi 32 Żorków widoczne.
2. Odmowa zgody → tryb przeglądania + baner z instrukcją.
3. Spacer po Śródmieściu → heksy znikają spod mgły; odświeżenie strony zachowuje odkrycia.
4. Podpowiedź 1 → tekst; dopiero potem podpowiedź 2 → okrąg 40 m.
5. Podejście do Żorka (np. nr 1, biblioteka ul. Rybnicka 6-8) → „Zbierz” aktywny ≤ ~20–40 m → gratulacje → pinezka ze zdjęciem.
6. Kolekcja: zebrany w kolorze, reszta przyciemniona, licznik 1/32.
7. Próba generalna demo z wybraną metodą fake GPS na sali.
