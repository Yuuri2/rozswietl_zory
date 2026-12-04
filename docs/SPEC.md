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

---

# Etap 2 (po hackathonie): klany, posiadłości, rajdy, Żar

Pełna koncepcja, liczby i uzasadnienia: `docs/GRA.md`. Etap 2 **świadomie zmienia** część decyzji MVP:
- ranking, konta, baza danych, antycheat;
- trwałość odkrytej mgły: R3, R4 i R21 obowiązują w MVP, a w Etapie 2 zastępują je R23 i R30.

Sekcja „Poza zakresem (MVP)” dotyczy tylko MVP (R1–R22).
Fazy: F1 (bez kont) → F2 (konta i ligi) → F3 (klany i Żar) → F4 (posiadłości i rajdy) → F5 (miasto). Każda faza wymaga poprzedniej.
Liczby są wartościami startowymi, a ich zmiana po pilotażu wymaga aktualizacji `docs/GRA.md` i tej sekcji.

## Słownik
- **Iskry:** punkty gracza.
- **Poziom:** wynika z łącznej liczby Iskier.
- **Węgiel:** surowiec do budowania.
- **Żar:** „ciepło” heksa dla klanu.
- **Blask:** wynik klanu w sezonie.
- **Posiadłość:** przejęty heks gracza z budowlami.
- **Wizyta:** odczyt GPS spełniający R5 (acc ≤ 50 m) w heksie z siatki miasta, niewyłączonym (R31).
- **Obecność:** przyjęta przez serwer wizyta gracza w danym heksie w ostatnich 2 minutach (R45).

## Wymagania

### F1 — bez kont (frontend + JSON)
- R23. Mgła wraca:
  - heks jest odkryty przez 5 dni od ostatniej wizyty;
  - od 3. dnia mgła stopniowo gęstnieje, po 5 dniach heks jest znów pod mgłą;
  - na stałe odkryte zostają: heks zebranego Żorka z pierścieniem sąsiadów, własne posiadłości (F4) i zasięg Latarni (F4);
  - UI pokazuje dwa liczniki: „rozświetlone teraz” i „odkryte kiedykolwiek”.
- R24. Iskry wg tabeli `docs/GRA.md` §9:
  - jednorazowe: nowy heks (pierwszy raz w historii) 10, Żorek 100, quiz 20, wyzwanie dnia 30, Wędrujący Żorek 50;
  - wizyty: odświeżenie heksa spod mgły 5, wizyta w odkrytym heksie 2 (raz na 12 h na heks);
  - wszystkie Iskry za heksy (nowy, spod mgły, wizyta) łącznie maks. 150/dobę.
- R25. Poziom 1–50: poziom n wymaga `100 · n^1,5` łącznych Iskier (poziom 1 od 0).
  Rangi: Iskra 1–9, Płomyk 10–19, Ognisko 20–29, Pochodnia 30–39, Żar 40–49, Wieczny Ogień 50.
- R26. Seria dni (co najmniej 1 wizyta dziennie): mnożnik Iskier `min(1 + 0,05 · dni_serii, 1,5)`, czyli 5 dni → ×1,25, od 10 dni → ×1,5.
  Dzień bez wizyty zeruje serię.
- R27. Wyzwania dnia: 3 różne zadania wybierane deterministycznie z daty (ten sam zestaw dla wszystkich graczy tego dnia),
  z szablonów w `data/challenges.json`. Każde daje 30 Iskier i 20 Węgla. Szablony klanowe są dostępne od F4.
- R28. Wędrujący Żorek:
  - raz dziennie w jednym z ok. 100 publicznych miejsc z `data/roaming-spots.json`, widoczny przez 2 h jako okrąg r = 100 m;
  - start w oknie: dni robocze 16:00–19:00, weekend 11:00–14:00;
  - miejsce i godzina wynikają deterministycznie z daty;
  - zebranie wg R9 daje 50 Iskier, raz na dobę;
  - baner w aplikacji 15 min przed pojawieniem się.
- R29. Quiz przy Żorku: 1 pytanie z 3–4 odpowiedziami, dostępny po zebraniu, jedna próba, poprawna odpowiedź daje 20 Iskier. Quiz nie blokuje zbierania.
- R30. Postęp w `localStorage` w wersji 2, z automatyczną migracją z v1 bez utraty danych:
  - `discoveredHexes` z v1 → „odkryte kiedykolwiek” oraz czas ostatniej wizyty = moment migracji;
  - `collected` i `hints` bez zmian;
  - nowe pola: czas ostatniej wizyty per heks, Iskry (łącznie i w tygodniu), seria, wyzwania, quiz, Wędrujący Żorek, Węgiel (lokalnie do F2);
  - bez współrzędnych; czasy wizyt per heks nigdy nie są wysyłane na serwer.
- R31. Bezpieczeństwo:
  - heksy z `data/excluded-hexes.json` (A1, tory, tereny zamknięte) nie dają Iskier, Żaru ani posiadłości;
  - przy prędkości > 25 km/h między kolejnymi odczytami nie ma Iskier ani Żaru, a aplikacja ostrzega „Nie graj w trakcie jazdy”.

### F2 — konta i ligi
- R32. Konta:
  - logowanie Google albo link e-mail;
  - konto gościa bez logowania, ważne 7 dni, z możliwością zamiany na pełne konto;
  - nick moderowany filtrem słów, bez imienia i nazwiska;
  - usunięcie konta jednym przyciskiem razem ze wszystkimi danymi (posiadłości przepadają);
  - poniżej 16 lat wymagana zgoda rodzica (RODO art. 8).
- R33. Przy zakładaniu konta postęp z `localStorage` (Iskry, Węgiel, kolekcja) jest jednorazowo importowany na serwer.
  Czasy wizyt per heks zostają w telefonie.
- R34. `POST /api/visits` `{hexId, ts, accuracy}` — serwer nalicza Iskry według R24–R26 i odrzuca wizytę, gdy:
  - jest starsza niż 10 min albo pochodzi z przyszłości;
  - accuracy > 50 m;
  - heks jest spoza siatki miasta albo wyłączony;
  - prędkość od poprzedniej wizyty (odległość środków heksów / czas) przekracza 25 km/h.
  Status „nowy / spod mgły / odkryty” wysyła klient (mgła jest lokalna). Limit 150 Iskier/dobę za heksy (R24) egzekwuje serwer, więc fałszywy status daje najwyżej tyle, co uczciwy spacer.
- R35. Prywatność:
  - serwer przechowuje tylko ostatni heks i czas gracza (nadpisywane) oraz agregaty, bez historii trasy;
  - rankingi nie pokazują lokalizacji graczy.
- R36. Ligi tygodniowe (pon 00:00 – nd 23:59):
  - 5 lig: Iskra → Płomyk → Ognisko → Pochodnia → Pożar;
  - grupy po maks. 30 graczy (min. 10);
  - top 5 grupy awansuje, ostatnia piątka spada;
  - gracze z 0 Iskier w tygodniu nie trafiają do grup.
- R37. Antycheat:
  - konto z > 40 przyjętymi wizytami na godzinę albo z nieciągłymi skokami dostaje flagę;
  - Iskry, Żar i udział w rajdach oflagowanego konta nie liczą się (shadow-ban), dopóki człowiek nie zdecyduje;
  - gracze mogą zgłosić inne konto.
- R38. Wędrujący Żorek na serwerze: pierwsze 3 osoby dostają 150 Iskier. Gdy złapie go ≥ 5 osób, każda dostaje +20.

### F3 — klany i Żar
- R39. Klany:
  - 2–30 osób, dołączenie kodem lub QR;
  - nazwa (moderowana), kolor z palety 12 kolorów (unikalny w mieście), herb z gotowych elementów;
  - role: Dowódca, Starszyzna, Członek;
  - zmiana klanu maks. raz na 14 dni, zablokowana w ostatnim tygodniu sezonu;
  - cel klanu tygodnia.
- R40. Żar (`docs/GRA.md` §3):
  - wizyta dodaje +10 klanowi gracza; gdy prowadzi inny klan, jego Żar spada o 5;
  - Żar gaśnie: `żar · 0,85^dni`, maksimum 100;
  - heks należy do klanu z największym Żarem, jeśli ten Żar wynosi ≥ 5;
  - wizyta liczy się raz na 12 h na gracza i heks, a klanowi maks. 3 wizyty na heks i dobę;
  - w godzinach 23:00–5:00 Żar się nie nalicza;
  - heks bez wizyt od 14 dni (Dalekie ognisko) daje +20 Żaru i ×2 Iskier;
  - gracze bez klanu nie dodają Żaru, ale gaszą lidera (−5).
- R41. Dzielnice gry: ok. 10 obszarów po 40–80 heksów w `data/regions.json`, każdy heks miasta w dokładnie jednej dzielnicy.
  Strażnicy dzielnicy to klan z największą liczbą kontrolowanych heksów w dzielnicy, pod warunkiem że ma ≥ 25% jej heksów.
- R42. Blask i rankingi:
  - Blask: codziennie o 00:00 klan dostaje 1 za każdy kontrolowany heks, 3 za każdą posiadłość członków (F4) i 25 za każdą
    dzielnicę, w której jest Strażnikiem, a do tego Blask za rajdy (R53);
  - ranking klanów (Blask w sezonie);
  - ranking graczy w dzielnicy (tydzień);
  - Galeria Sław: top 10 graczy i top 3 klany sezonu.
- R43. Sezony kwartalne:
  - koniec sezonu zeruje Żar, Blask i Strażników;
  - zostają poziom, Węgiel w portfelu, kolekcja i odznaki;
  - posiadłości zostają, ale od F4 każda budowla traci 1 poziom („przegląd zimowy”, nie niżej niż 1);
  - w ostatnim tygodniu sezonu Żar liczy się ×2, a rajdy nie mają limitu dziennego.
- R44. Mapa:
  - warstwy: mgła osobista → kolory Żaru → posiadłości i budowle → Żorki;
  - terytorium i posiadłości rysowane tylko w heksach odkrytych przez gracza (R23);
  - odświeżanie co 60 s, w trakcie rajdu co 10 s;
  - sygnały klanu (gotowe komunikaty przypięte do heksa) widzi tylko klan; bez czatu.

### F4 — posiadłości i rajdy
- R45. Obecność:
  - przejęcie, budowa, zbieranie Węgla, zwołanie rajdu i udział w nim wymagają przyjętej wizyty (R34) w danym heksie
    w ostatnich 2 minutach (przy wsparciu rajdu: w heksie sąsiednim);
  - serwer sprawdza obecność przez ostatni heks gracza (R35).
- R46. Posiadłości — przejęcie:
  - limit: gracz w klanie maks. 5 posiadłości, gracz bez klanu maks. 1;
  - heks nie może być wyłączony, nie może być heksem Żorka i nie może mieć właściciela;
  - heks musi być wygasły albo kontrolowany Żarem klanu gracza;
  - pierwsza posiadłość gracza daje 200 Węgla i tarczę nowicjusza na 7 dni.
- R47. Posiadłości — utrzymanie:
  - posiadłość bez wizyty właściciela przez 5 dni wygasa: produkcja staje, obrona ×0,5;
  - po 10 dniach bez wizyty przepada;
  - porzucenie w każdej chwili zwraca 50% Węgla włożonego w budowle, a ten sam gracz może przejąć ten heks ponownie po 7 dniach;
  - gdy w heksie prowadzi Żar innego klanu, produkcja spada ×0,5;
  - po odejściu z klanu posiadłości ponad limit 1 trzeba porzucić w ciągu 24 h, inaczej przepadają od najsłabszej.
- R48. Prywatność posiadłości:
  - posiadłość jest pokazywana jako cały heks, nigdy jako punkt;
  - nick właściciela widzi tylko jego klan;
  - nick gracza poniżej 16 lat nie jest widoczny poza klanem nigdzie (rankingi pokazują wtedy „Gracz klanu X”).
- R49. Węgiel:
  - Kuźnia poziomu n produkuje 5·n Węgla/h do magazynu posiadłości;
  - magazyn mieści 100, a ze Spichlerzem poziomu n: 100 + 150·n;
  - Węgiel trafia do portfela tylko przy wizycie właściciela w posiadłości (R45);
  - produkcja liczona leniwie od ostatniego zbioru.
- R50. Budowle:
  - Palenisko (powstaje przy przejęciu) i 3 miejsca na: Kuźnię, Spichlerz, Strażnicę, Mur Ognia, Latarnię, Chorągiew klanu
    (jedna na klan, stawia ją Dowódca);
  - poziomy 1–5, żadna budowla nie może mieć poziomu wyższego niż Palenisko;
  - koszt poziomu n: 100·n² Węgla (Palenisko 200·n²), czas budowy n² h, start budowy wymaga obecności właściciela;
  - działanie budowli wg tabeli `docs/GRA.md` §7.
- R51. Rajd — zwołanie:
  - zwołuje Dowódca lub Starszyzna obecni w heksie celu (R45);
  - cel nie ma tarczy, nie trwa cisza nocna 23:00–5:00, a klan ma mniej niż 5 rajdów w tej dobie;
  - rozpoznanie: co najmniej 3 z 6 sąsiednich heksów ma Żar klanu atakującego ≥ 5;
  - członkowie dostają powiadomienie i mają 10 minut na dołączenie;
  - uczestników w heksie celu musi być ≥ ⌈poziom Paleniska / 2⌉.
- R52. Rajd — rozstrzygnięcie po 10 minutach (obrona pasywna, obrońcy nie muszą być na miejscu):
  - siła ataku = Σ (25 + poziom gracza) × (1 w heksie | 0,5 w heksie sąsiednim) × (1 + 0,1 × liczba sąsiednich heksów
    kontrolowanych przez klan atakujący, maks. 6);
  - obrona = (20·Palenisko + 15·Strażnica + 25·Mur + 0,5 × Żar klanu obrońcy w heksie) × 1,2 gdy Chorągiew klanu obrońcy jest
    w promieniu 2 pierścieni × 0,5 gdy posiadłość wygasła;
  - atak wygrywa, gdy siła ataku > obrona.
- R53. Rajd — wynik:
  - wygrana:
    - łup = 30% niechronionej części magazynu (Spichlerz poziomu n chroni 10·n %), dzielony po równo między uczestników;
    - +50 Iskier dla każdego uczestnika, +10 Blasku dla klanu (+50 gdy w posiadłości stoi Chorągiew);
    - posiadłość zgaszona na 24 h (brak produkcji) i z tarczą na 24 h;
  - przejęcie: wygrana, a heks celu kontroluje klan atakujący → posiadłość przepada, właściciel dostaje 50% Węgla włożonego
    w budowle, uczestnik z wolnym miejscem może przejąć heks;
  - przegrana: ten klan nie może atakować tej posiadłości przez 1 h;
  - Odwet: klan obrońcy dostaje na 24 h +20% siły ataku przeciw posiadłościom klanu, który go zaatakował.
- R54. Powiadomienia Web Push (opt-in):
  - rajd zwołany w klanie;
  - wynik rajdu na własną posiadłość (z Latarnią: już przy zwołaniu);
  - posiadłość wygasa jutro;
  - budowa ukończona.

### F5 — miasto
- R55. Przewodnik:
  - gość skanuje QR mieszkańca, a przez 48 h jego wizyty dają Żar klanowi mieszkańca;
  - wspólna godzina w tym samym heksie daje obu +50 Iskier (maks. 3 razy/dobę);
  - odznaki za 1, 5, 25 i 100 gości, tytuł „Ambasador Żor”;
  - ranking „Goście Żor” (ostatnie 7 dni).
- R56. Partnerzy:
  - QR przy ladzie z kodem zmienianym co tydzień (`data/partners.json`);
  - pieczątka daje 30 Iskier, maks. 1 dziennie u danego partnera;
  - 10 pieczątek = nagroda pokazywana obsłudze na ekranie.
- R57. Wydarzenia (`data/events.json`, pola `availableFrom/To`):
  - czasowy Żorek albo QR na miejscu wydarzenia: 50 Iskier;
  - „Noc Płomieni”: Żar ×3 i rajdy bez limitu w wyznaczonych heksach przez czas wydarzenia.
- R58. Bingo tygodnia: plansza 3×3 zadań. 20 Iskier za pole, 150 za linię, 400 za całą planszę.
- R59. Trasy od mieszkańców:
  - może je tworzyć gracz z poziomem ≥ 15: 3–7 zagadek, każda rozwiązywana na miejscu w heksie;
  - publikacja dopiero po ręcznej moderacji;
  - autor dostaje 10 Iskier za każde przejście trasy przez inną osobę.

## Decyzje (Etap 2)
| Temat | Decyzja | Dlaczego / kompromis |
|---|---|---|
| Główna pętla | Mgła wraca po 5 dniach + Żar klanów + posiadłości | Mapa nigdy nie jest „skończona”; wygrywa regularność |
| Posiadłości | Maks. 5 na gracza w klanie, 1 bez klanu | Rzadki zasób → rywalizacja; główna zachęta do klanów |
| Rajdy | Na miejscu, kilka osób, po rozgrzaniu sąsiedztwa | Wymusza chodzenie i współpracę; bez rajdów „z kanapy” |
| Obrona | Pasywna (budowle + Żar) | Brak konfrontacji wrogich grup w realu |
| Rozpoznanie | Przez Żar klanu (agregat), a nie historię wizyt | Prywatność: serwer nie zna tras graczy |
| Mgła | Lokalna (w telefonie), tylko widok | Brak historii wizyt na serwerze; mgła nie jest zabezpieczeniem |
| Konta | Google / link e-mail / gość 7 dni | Ranking wymaga tożsamości; gość obniża próg dla turystów |
| Baza | Azure Database for PostgreSQL Flexible (B1ms) | ~15–25 USD/mies. |
| Liczenie w czasie | Leniwe (Żar, Węgiel, wygasanie posiadłości) | Mało zadań w tle; `@Scheduled` tylko dla Blasku, lig, rajdów, zwalniania posiadłości |
| Antycheat | Ograniczanie zysku zamiast wykrywania | Fałszywy GPS w PWA nie do wykrycia; obecność, rajdy wieloosobowe, limity, shadow-ban |
| Komunikacja w klanie | Sygnały zamiast czatu | Brak kosztu moderacji |
| Real-time | Polling (60 s, w rajdzie 10 s) + Web Push | Prościej niż WebSockety |

## Ryzyka (Etap 2)
- **Zimny start:** przy małej liczbie graczy mapa jest martwa. Łagodzenie:
  - start sezonu z miastem, szkołami i klubami;
  - ligi od 10 osób;
  - Dalekie ognisko;
  - gracz bez klanu ma 1 posiadłość.
- **Dominacja jednego klanu.** Łagodzenie:
  - limit 30 osób i 5 posiadłości na gracza;
  - wygasanie;
  - tarcze;
  - Odwet;
  - przegląd zimowy.
- **Brak wolnych heksów** (~600 heksów, ~120 aktywnych graczy wypełnia miasto). Łagodzenie: przepadanie po 10 dniach, rajdy,
  neutralne heksy Żorków. Przy wzroście: limit 3 lub kilka posiadłości na heks.
- **Nękanie jednej osoby rajdami.** Łagodzenie: tarcza 24 h, tarcza nowicjusza 7 dni, limit 5 rajdów klanu na dobę.
- **Ujawnienie miejsca zamieszkania** przez posiadłość przy domu. Łagodzenie: R48.
- **Bezpieczeństwo w realu:**
  - obrona pasywna;
  - cisza nocna;
  - wyłączone heksy;
  - brak punktów w trakcie jazdy;
  - rajdy liczone w całym heksie (ok. 300 m), bez punktu zbiórki pod czyimś domem.
- **Oszustwa (fałszywy GPS).** Nie do wyeliminowania, ograniczamy zysk (R34, R37, R45, rajdy wieloosobowe).
- **RODO:** konta, nieletni i powiadomienia wymagają polityki prywatności, zgody rodzica i usuwania danych przed startem F2.
- **Moderacja:** nicki, nazwy klanów i trasy wymagają osoby po stronie miasta.
- **Balans:** ekonomia i wzór rajdu to wartości startowe. Bez pilotażu łatwo o grę za szybką albo za wolną.

## Jak sprawdzimy (Etap 2)
- Testy jednostkowe na liczbach z `docs/GRA.md`:
  - mgła: wizyta → odkryty po 4 dniach 23 h, pod mgłą po 5 dniach; heks Żorka zawsze odkryty;
  - Żar: jedna wizyta → po 4 dniach ≥ 5, po 5 dniach < 5; 1 na 1 → remis na 7. dzień; 2 na 1 → przejęcie na 3. dzień;
  - rajd: nowa posiadłość → obrona 50; średnia → 185; twierdza → 420; 6 graczy poz. 25 przy 6 sąsiadach wygrywa (480),
    a 5 przegrywa (400).
- Testy API: odrzucenia z R34, limity z R40, przejęcie z R46, warunki rajdu z R51, wynik z R53.
- E2E: dwa klany w jednym heksie → zmiana koloru; rajd dwóch graczy na nową posiadłość → wygrana i tarcza.
- Pilotaż: jedna dzielnica, 2–4 tygodnie. Strojenie liczb na podstawie danych.
