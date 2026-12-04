# Etap 2 — wymagania i plan (WSTRZYMANE)

Status: **wstrzymane, do przeglądu po hackathonie.** Produkt na hackathon opisują `docs/SPEC.md` i `docs/PLAN.md`.
MVP wdraża uproszczoną wersję części tych pomysłów (gildie, heksy graczy, atak punktami, mgła 12 h).
Numery R23–R59 i etapy E2-… poniżej dotyczą tej wstrzymanej wersji i **nie** obowiązują sesji implementujących MVP.
Koncepcja: `docs/GRA.md`.

---

## Wymagania: Etap 2 (po hackathonie): klany, posiadłości, rajdy, Żar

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

---

## Plan: Etap 2 — klany, posiadłości, rajdy, Żar (po hackathonie)

Źródło: `docs/SPEC.md` → „Etap 2” (R23–R59), koncepcja i liczby: `docs/GRA.md`. Etap 2 zaczyna się po S3 i demo.
Zasady współpracy, własność plików i format etapów jak wyżej. Prefiks commitów: `[E2-…]`, np. `[E2-A9] wygasanie Żaru`.
W testach czas zawsze wstrzykiwany: backend przez `java.time.Clock`, frontend przez `vi.useFakeTimers` / `page.clock`.

## Nowe ścieżki i ich właściciele
| Osoba | Nowe ścieżki |
|---|---|
| **A** | `frontend/src/score/**` (Iskry, poziom, seria), `frontend/src/daily/**` (wyzwania, Wędrujący Żorek), nowe pliki `backend/src/main/resources/data/*.json`, `tools/build-regions.mjs`, backend poza pakietem `raid` (konta, wizyty, ligi, Żar, klany, posiadłości, Węgiel, budowle, push) |
| **B** | `frontend/src/state/fog.ts` (mgła wraca), `frontend/src/state/visits.ts` (kolejka wizyt), `frontend/src/map/TerritoryLayer.tsx`, `map/HoldingsLayer.tsx`, `map/RaidOverlay.tsx`, `map/RoamingZorek.tsx`, `map/Signals.tsx`, **pakiet backendu `backend/src/main/java/**/raid/**`** z testami (rajdy) |
| **C** | `frontend/src/ui/hud/**`, `ui/challenges/**`, `ui/quiz/**`, `ui/account/**`, `ui/ranking/**`, `ui/clan/**`, `ui/holding/**`, `ui/raid/**`, `ui/moderation/**`, `frontend/public/sw.js` (Web Push), `infra/azure/postgres.sh`, `e2e/f*.spec.ts`, `e2e/fixtures/**` |

Pakiet `raid` przechodzi do B, bo A ma cały pozostały backend. `backend/build.gradle` nadal zmienia tylko A.
Kontrakty Etapu 2 (typy, `Progress` v2, endpointy) zmienia tylko C commitem `[CONTRACT]` na początku każdej fazy.

## F1 — bez kont (R23–R31)

**E2-C0. Kontrakty F1**
- Cel: `Progress` v2 (czas ostatniej wizyty per heks, „odkryte kiedykolwiek”, Iskry, seria, wyzwania, quiz, Węgiel),
  typy `Challenge`, `RoamingSpot`, `Quiz`, pole `quiz` w `Zorek`, teksty F1.
- Zakres: `frontend/src/contracts/types.ts`, `docs/CONTRACTS.md`, `contracts/examples/*.json`, `frontend/src/texts/pl.ts`.
- Zależy od: MVP ukończone (S3).
- Gotowe gdy: `cd frontend && npx vitest run` → zielone i `cd backend && ./gradlew test` → zielone (test kontraktu na nowych przykładach).

**E2-A1. Dane F1**
- Cel: `data/challenges.json` (≥ 15 szablonów), `data/roaming-spots.json` (~100 publicznych miejsc), `data/excluded-hexes.json`, quiz w `zorki.json` (R27–R29, R31).
- Zakres: `tools/**`, `backend/src/main/resources/data/*.json`, `backend/src/test/**` (`RoamingSpotsDataTest`, `ChallengesDataTest`, `ExcludedHexesDataTest`, rozszerzony `ZorkiDataTest`).
- Zależy od: E2-C0, A3.
- Gotowe gdy: `cd backend && ./gradlew test --tests '*DataTest'` → zielone:
  - miejsca: ≥ 90 unikalnych, każde w heksie miasta, żadne w heksie wyłączonym;
  - heksy wyłączone: wszystkie z siatki miasta, żaden nie jest heksem Żorka;
  - quiz: każdy z 32 Żorków ma 3–4 odpowiedzi i dokładnie jedną poprawną.

**E2-A2. Iskry, poziom, seria**
- Cel: czyste funkcje z R24–R26 i R31.
- Zakres: `frontend/src/score/**` (+ testy).
- Zależy od: E2-C0.
- Gotowe gdy: `cd frontend && npx vitest run src/score` → zielone, w tym:
  - nowy heks → 10, heks spod mgły → 5;
  - powrót do odkrytego heksa po 11 h → 0, po 12 h → 2;
  - po 150 Iskrach za heksy w dobie (nowe, spod mgły i wizyty razem) → 0;
  - seria 5 dni → ×1,25, 20 dni → ×1,5;
  - 282 Iskry → poziom 1, 283 → poziom 2;
  - 26 km/h → 0;
  - heks wyłączony → 0.

**E2-A3. Wyzwania dnia i Wędrujący Żorek (lokalnie)**
- Cel: `dailyChallenges(date)` i `roamingZorek(date)` deterministyczne z daty (R27, R28).
- Zakres: `frontend/src/daily/**` (+ testy).
- Zależy od: E2-A1.
- Gotowe gdy: `npx vitest run src/daily` → zielone, w tym:
  - ta sama data → ten sam wynik, a 30 kolejnych dni nie daje 30 identycznych wyników;
  - wtorek → start w 16:00–19:00, sobota → start w 11:00–14:00, Żorek widoczny 2 h;
  - 3 różne wyzwania dziennie, bez szablonów klanowych w F1.

**E2-B1. Postęp v2 i migracja**
- Cel: `Progress` v2 z migracją z v1 (R30).
- Zakres: `frontend/src/state/progress.ts` (+ test).
- Zależy od: E2-C0.
- Gotowe gdy: `npx vitest run src/state` → zielone, w tym:
  - v1 z 5 heksami, 2 Żorkami i podpowiedziami → v2: 5 heksów „odkryte kiedykolwiek” i z czasem wizyty = czas migracji, te same Żorki i podpowiedzi;
  - uszkodzony JSON → pusty v2 bez wyjątku;
  - w zapisanym JSON nie ma kluczy `lat` ani `lng`.

**E2-B2. Mgła wraca**
- Cel: widoczność heksa liczona z czasu ostatniej wizyty, stałe wyjątki, dwa liczniki (R23).
- Zakres: `frontend/src/state/fog.ts`, `frontend/src/map/FogLayer.tsx` (+ testy).
- Zależy od: E2-B1.
- Gotowe gdy: `npx vitest run src/state src/map` → zielone, w tym:
  - wizyta w chwili t → heks odkryty w t + 4 d 23 h, pod mgłą w t + 5 d;
  - przezroczystość mgły w t + 2 d = 0, a w t + 4 d > 0 i < pełnej;
  - heks zebranego Żorka i jego 6 sąsiadów odkryte w t + 30 d;
  - licznik „odkryte kiedykolwiek” się nie zmniejsza.

**E2-B3. Wędrujący Żorek na mapie**
- Cel: okrąg Wędrującego Żorka tylko w jego oknie czasowym, zbieranie wg R9 (R28).
- Zakres: `frontend/src/map/RoamingZorek.tsx` (+ test).
- Zależy od: E2-A3.
- Gotowe gdy: `npx vitest run src/map` → zielone (poza oknem czasowym brak okręgu, w oknie okrąg r = 100 m).

**E2-C1. UI F1**
- Cel: pasek Iskier, poziomu i serii; liczniki „rozświetlone teraz / odkryte kiedykolwiek”; panel wyzwań; quiz; baner Wędrującego Żorka; ostrzeżenie przy jeździe (R23–R29, R31).
- Zakres: `frontend/src/ui/hud/**`, `ui/challenges/**`, `ui/quiz/**`, `texts/pl.ts`, `App.tsx`.
- Zależy od: E2-A2, E2-A3, E2-B2.
- Gotowe gdy: `npx vitest run src/ui` → zielone, w tym:
  - 283 Iskry → „Poziom 2 · Iskra”;
  - quiz po odpowiedzi jest zablokowany;
  - baner Wędrującego Żorka pojawia się 15 min przed startem, a nie wcześniej.

**E2-C2. E2E F1**
- Zakres: `e2e/f1.spec.ts`.
- Zależy od: E2-C1, E2-B3.
- Gotowe gdy: `cd e2e && npx playwright test f1.spec.ts` → zielone. Scenariusz z `page.clock`:
  - wizyta w heksie → heks odkryty;
  - +5 dni → heks znów pod mgłą, a licznik „odkryte kiedykolwiek” bez zmian;
  - geolokalizacja na miejscu Wędrującego Żorka → „Zbierz” → +50 Iskier;
  - Żorek nr 1 → quiz → +20;
  - po przeładowaniu stan zachowany.

## F2 — konta i ligi (R32–R38)

**E2-C3. Baza na Azure i kontrakty F2**
- Cel: PostgreSQL Flexible (B1ms) w grupie zasobów aplikacji, połączenie z ACA przez sekrety; kontrakty endpointów kont, wizyt i rankingu.
- Zakres: `infra/azure/postgres.sh`, `infra/README.md`, `.github/workflows/deploy.yml`, `docs/CONTRACTS.md`, `contracts/**`, `types.ts`.
- Zależy od: C1, C2.
- Gotowe gdy: `curl -s https://<fqdn>/actuator/health` zwraca `"db":{"status":"UP"`.
- Wycofanie: usunięcie serwera bazy robi człowiek w portalu. Agent nie usuwa zasobów (`AGENTS.md`).

**E2-A4. Konta**
- Cel: Google, link e-mail, gość 7 dni, nick z filtrem, usuwanie konta, zgoda rodzica, import postępu (R32, R33).
- Zakres: `backend/**` poza `raid/**` (Spring Security, migracje Flyway, Testcontainers w `build.gradle`).
- Zależy od: E2-C3.
- Gotowe gdy: `cd backend && ./gradlew test --tests '*Account*'` → zielone, w tym:
  - gość po 7 dniach → 401;
  - nick z listy zakazanych → 400;
  - `DELETE /api/me` usuwa wszystkie wiersze gracza;
  - wiek < 16 bez zgody → 403;
  - import v2 → Iskry i Węgiel na serwerze równe lokalnym, a w żądaniu importu nie ma czasów wizyt per heks.

**E2-A5. Wizyty i Iskry na serwerze**
- Cel: `POST /api/visits` z walidacją i naliczaniem (R34, R35).
- Zakres: `backend/**` poza `raid/**`.
- Zależy od: E2-A4.
- Gotowe gdy: `./gradlew test --tests '*Visit*'` → zielone, w tym:
  - wizyta sprzed 11 min → odrzucona;
  - `ts` z przyszłości → odrzucona;
  - acc 51 → odrzucona;
  - skok 26 km/h → odrzucona;
  - heks wyłączony → odrzucona;
  - 16 wizyt oznaczonych jako „nowy” w dobie → 150 Iskier, nie 160;
  - po 3 wizytach gracz ma dokładnie 1 wiersz w `player_last_hex` i żadnej innej tabeli z heksami per gracz.

**E2-A6. Ligi tygodniowe**
- Cel: przydział grup w poniedziałek, awanse i spadki (R36).
- Zakres: `backend/**` poza `raid/**`.
- Zależy od: E2-A5.
- Gotowe gdy: `./gradlew test --tests '*League*'` → zielone, w tym:
  - 65 aktywnych graczy w lidze → grupy po 10–30 osób;
  - top 5 awansuje, ostatnia 5 spada, w najniższej lidze nikt nie spada;
  - gracz z 0 Iskier → brak grupy.

**E2-A7. Antycheat i Wędrujący Żorek na serwerze**
- Cel: flagi, shadow-ban, zgłoszenia; pierwsza trójka i Zbiegowisko (R37, R38).
- Zakres: `backend/**` poza `raid/**`.
- Zależy od: E2-A5.
- Gotowe gdy: `./gradlew test --tests '*Cheat*' --tests '*Roaming*'` → zielone, w tym:
  - 41 przyjętych wizyt w godzinę → flaga, a Iskry tego konta znikają z rankingu, choć gracz widzi swoje;
  - 3. łapiący dostaje 150, 4. dostaje 50;
  - przy 5 złapanych wszyscy dostają +20.

**E2-B4. Wysyłanie wizyt**
- Cel: kolejka wizyt (wysyłanie na bieżąco, porzucanie starszych niż 10 min), Iskry z serwera po zalogowaniu.
- Zakres: `frontend/src/state/visits.ts` (+ test); `frontend/src/api/**` (A) dostaje `postVisits`.
- Zależy od: E2-A5.
- Gotowe gdy: `npx vitest run src/state` → zielone, w tym:
  - brak sieci → wizyta w kolejce, po 11 min usunięta bez wysyłki;
  - odpowiedź 2xx → kolejka pusta;
  - wysłane ciało zawiera tylko `hexId`, `ts`, `accuracy`, `kind`.

**E2-C4. UI kont i rankingu**
- Cel: logowanie, gość, nick, zgoda rodzica, usuwanie konta, ekran Ranking (liga tygodnia) (R32, R36).
- Zakres: `frontend/src/ui/account/**`, `ui/ranking/**`, `texts/pl.ts`, `App.tsx`.
- Zależy od: E2-A4, E2-A6.
- Gotowe gdy: `npx vitest run src/ui/account src/ui/ranking` → zielone, w tym:
  - „Usuń konto” wymaga potwierdzenia;
  - ranking pokazuje strefę awansu (1–5) i spadku (ostatnie 5).

**E2-C5. E2E F2**
- Gotowe gdy: `cd e2e && npx playwright test f2.spec.ts` → zielone. Scenariusz:
  - gość → wizyta → Iskry w rankingu;
  - wizyta sprzed 11 min → brak Iskier;
  - usunięcie konta → brak gracza w rankingu.

## F3 — klany i Żar (R39–R44)

**E2-A8. Dzielnice gry**
- Cel: `data/regions.json` z ok. 10 dzielnicami (R41).
- Zakres: `tools/build-regions.mjs`, `backend/src/main/resources/data/regions.json`, `RegionsDataTest`.
- Zależy od: A3.
- Gotowe gdy: `./gradlew test --tests '*RegionsDataTest'` → zielone:
  - każdy heks miasta w dokładnie jednej dzielnicy;
  - 8–12 dzielnic po 40–80 heksów.

**E2-A9. Żar**
- Cel: model Żaru z R40.
- Zakres: `backend/**` poza `raid/**` (+ `HeatTest`).
- Zależy od: E2-A5.
- Gotowe gdy: `./gradlew test --tests '*HeatTest'` → zielone (krok dobowy, liczby z `docs/GRA.md` §3):
  - jedna wizyta: po 4 dniach ≥ 5, po 5 dniach < 5;
  - stan stały przy codziennej wizycie: 56,7–66,7;
  - 1 na 1: remis na 7. dzień; 2 na 1: przejęcie na 3. dzień;
  - 4. wizyta klanu w heksie w dobie → bez zmian;
  - wizyta o 23:30 → bez zmian;
  - maksimum 100;
  - heks bez wizyt od 14 dni → +20;
  - gracz bez klanu → lider −5, brak własnego Żaru.

**E2-A10. Klany**
- Cel: zakładanie, dołączanie kodem, role, zmiana klanu, kolory, cel tygodnia (R39).
- Zakres: `backend/**` poza `raid/**`.
- Zależy od: E2-A4.
- Gotowe gdy: `./gradlew test --tests '*Clan*'` → zielone, w tym:
  - 31. osoba → 409;
  - zmiana klanu po 13 dniach → 409;
  - zmiana w ostatnim tygodniu sezonu → 409;
  - zajęty kolor → 409;
  - Członek nie może nadać roli → 403.

**E2-A11. Strażnicy, Blask, sezony**
- Cel: nocny snapshot Blasku, Strażnicy, reset sezonu, Galeria Sław, Żar ×2 w ostatnim tygodniu (R41–R43).
- Zakres: `backend/**` poza `raid/**`.
- Zależy od: E2-A8, E2-A9, E2-A10.
- Gotowe gdy: `./gradlew test --tests '*Season*' --tests '*Glow*'` → zielone, w tym:
  - 24% heksów dzielnicy → brak Strażnika, 25% i najwięcej heksów → Strażnik;
  - Blask = heksy + 25 × dzielnice;
  - reset zeruje Żar i Blask, a poziom, Węgiel w portfelu i kolekcja zostają.

**E2-B5. Mapa terytorium i sygnały**
- Cel: kolory Żaru tylko na heksach odkrytych przez gracza (R23), odświeżanie 60 s, sygnały klanu (R44).
- Zakres: `frontend/src/map/TerritoryLayer.tsx`, `map/Signals.tsx` (+ testy).
- Zależy od: E2-A9, E2-B2, kontrakt `GET /api/territory`.
- Gotowe gdy: `npx vitest run src/map` → zielone, w tym:
  - 3 heksy klanu X (2 odkryte, 1 pod mgłą) → 2 wielokąty w kolorze X;
  - sygnał innego klanu nie jest renderowany.

**E2-C6. UI klanów i rankingów**
- Cel: ekran klanu (kod, QR, herb, role, cel tygodnia), rankingi klanów i dzielnic, Galeria Sław (R39, R42).
- Zakres: `frontend/src/ui/clan/**`, `ui/ranking/**`, `texts/pl.ts`.
- Zależy od: E2-A10, E2-A11.
- Gotowe gdy: `npx vitest run src/ui/clan src/ui/ranking` → zielone (Członek nie widzi przycisku zmiany ról; Dowódca widzi).

**E2-C7. E2E F3**
- Gotowe gdy: `cd e2e && npx playwright test f3.spec.ts` → zielone. Scenariusz na dwóch kontekstach przeglądarki:
  - gracz klanu X wchodzi do heksa → heks w kolorze X;
  - gracz klanu Y wchodzi do tego samego heksa (X: 10 − 5 = 5, Y: 10) → heks w kolorze Y po odświeżeniu.

## F4 — posiadłości i rajdy (R45–R54)

**E2-C8. Kontrakty F4 i Web Push**
- Cel: kontrakty posiadłości, budowli, rajdów i powiadomień; service worker z obsługą push; klucze VAPID jako sekrety aplikacji.
- Zakres: `docs/CONTRACTS.md`, `contracts/**`, `frontend/src/contracts/types.ts`, `frontend/public/sw.js`, `infra/**`.
- Zależy od: S6.
- Gotowe gdy: `cd frontend && npx vitest run` i `cd backend && ./gradlew test` → zielone (testy kontraktu na przykładach F4).

**E2-A12. Obecność i posiadłości**
- Cel: obecność, przejęcie, limity, tarcza nowicjusza, utrzymanie, porzucenie, odejście z klanu, ukrywanie nicku (R45–R48).
- Zakres: `backend/**` poza `raid/**`.
- Zależy od: E2-C8, E2-A9, E2-A10.
- Gotowe gdy: `./gradlew test --tests '*Holding*' --tests '*Presence*'` → zielone, w tym:
  - wizyta 3 min temu → brak obecności (403);
  - 6. posiadłość gracza w klanie → 409, 2. bez klanu → 409;
  - heks Żorka → 409;
  - heks kontrolowany przez inny klan → 409;
  - pierwsza posiadłość: +200 Węgla, tarcza 7 dni;
  - bez wizyty 5 d → wygasła (obrona ×0,5), 10 d → wolna;
  - porzucenie → zwrot 50%, ponowne przejęcie po 6 dniach → 409;
  - `GET /api/territory` dla innego klanu nie zawiera nicku właściciela.

**E2-A13. Węgiel i budowle**
- Cel: produkcja, magazyn, zbieranie, budowa i ulepszanie, Latarnia, Chorągiew, przegląd zimowy (R49, R50, R43).
- Zakres: `backend/**` poza `raid/**`.
- Zależy od: E2-A12.
- Gotowe gdy: `./gradlew test --tests '*Coal*' --tests '*Building*'` → zielone, w tym:
  - Kuźnia 1 przez 30 h bez Spichlerza → magazyn 100 (limit);
  - Kuźnia 3 i Spichlerz 2 przez 10 h → 150;
  - zbieranie bez obecności → 403;
  - Strażnica 2 przy Palenisku 1 → 409;
  - koszt poziomu 3 = 900, gotowe po 9 h;
  - druga Chorągiew w klanie → 409;
  - przegląd zimowy: poziom 3 → 2, poziom 1 → 1.

**E2-B6. Rajdy (backend, pakiet `raid`)**
- Cel: zwołanie, dołączanie, rozstrzygnięcie, łup, przejęcie, tarcza, Odwet (R51–R53).
  Długość lobby z konfiguracji (`game.raid.lobby`, domyślnie 10 min).
- Zakres: `backend/src/main/java/**/raid/**`, `backend/src/test/**/raid/**`.
- Zależy od: E2-A12, E2-A13.
- Gotowe gdy: `./gradlew test --tests '*Raid*'` → zielone, w tym:
  - Członek zwołuje → 403;
  - 2 z 6 sąsiadów z Żarem atakującego → 409;
  - 23:30 → 409;
  - 6. rajd klanu w dobie → 409;
  - cel z tarczą → 409;
  - obrona: nowa posiadłość 50, średnia 185, twierdza 420, twierdza wygasła 210;
  - 5 graczy poz. 25 przy 6 sąsiadach → przegrana (400);
  - 6 graczy → wygrana (480);
  - wsparcie z sąsiedniego heksa liczy się ×0,5;
  - za mało osób w heksie celu (Palenisko 5, 2 osoby) → rajd anulowany;
  - wygrana przy magazynie 400 i Spichlerzu 2 → łup 96 (po 48 na dwóch uczestników), tarcza 24 h, +50 Iskier na uczestnika;
  - wygrana przy Żarze atakującego w heksie celu → posiadłość przepada, zwrot 50%;
  - przegrana → kolejny rajd na ten cel w ciągu 1 h → 409;
  - Odwet → +20% przez 24 h.

**E2-A14. Powiadomienia push**
- Cel: subskrypcje i wysyłka powiadomień z R54.
- Zakres: `backend/**` poza `raid/**`.
- Zależy od: E2-C8, E2-B6.
- Gotowe gdy: `./gradlew test --tests '*Push*'` → zielone, w tym:
  - zwołanie rajdu → powiadomienia tylko do członków klanu z subskrypcją;
  - właściciel bez Latarni dostaje tylko wynik, z Latarnią także zwołanie;
  - wygasanie posiadłości → powiadomienie dzień wcześniej.

**E2-B7. Mapa posiadłości i rajdów**
- Cel: posiadłości i poziomy budowli na odkrytych heksach, nakładka trwającego rajdu, odświeżanie co 10 s w rajdzie (R44).
- Zakres: `frontend/src/map/HoldingsLayer.tsx`, `map/RaidOverlay.tsx` (+ testy).
- Zależy od: E2-A12, E2-B6.
- Gotowe gdy: `npx vitest run src/map` → zielone, w tym:
  - posiadłość w heksie pod mgłą → nierenderowana;
  - posiadłość innego klanu → bez nicku;
  - trwający rajd → licznik czasu i liczba uczestników.

**E2-C9. UI posiadłości i rajdów**
- Cel: przejęcie, budowa, zbieranie Węgla, lobby rajdu (dołącz w heksie / jako wsparcie), wynik rajdu, ustawienia powiadomień (R45–R54).
- Zakres: `frontend/src/ui/holding/**`, `ui/raid/**`, `texts/pl.ts`, `App.tsx`.
- Zależy od: E2-A12, E2-A13, E2-B6.
- Gotowe gdy: `npx vitest run src/ui/holding src/ui/raid` → zielone, w tym:
  - przycisk „Zbuduj” nieaktywny przy braku Węgla albo poziomie > Paleniska;
  - lobby pokazuje „Potrzeba jeszcze N osób w heksie”.

**E2-C10. E2E F4**
- Zakres: `e2e/f4.spec.ts`, `e2e/fixtures/**` (stan bazy: posiadłość klanu Y bez tarczy, Żar klanu X w 3 sąsiadach).
- Backend w profilu `e2e` z `game.raid.lobby=10s`.
- Gotowe gdy: `cd e2e && npx playwright test f4.spec.ts` → zielone. Scenariusz na trzech kontekstach:
  - gracz Y przejmuje posiadłość;
  - gracze X1 i X2 (poz. 10) w heksie celu zwołują i dołączają do rajdu;
  - wynik „Wygrana”, a posiadłość Y ma tarczę;
  - drugi rajd → komunikat o tarczy.

## F5 — miasto (R55–R59)
Etapy rozpisujemy w pełnym formacie dopiero po pilotażu F4 i rozmowach z partnerami.

| Etap | Cel | Właściciel | Gotowe gdy (szkic) |
|---|---|---|---|
| E2-A15 | Przewodnik: QR, gość 48 h, wspólny spacer, odznaki, ranking gości (R55) | A (backend), C (UI) | `./gradlew test --tests '*Guide*'`: gość po 49 h → Żar bez klanu mieszkańca; 4. wspólna godzina w dobie → 0 Iskier |
| E2-A16 | Partnerzy i wydarzenia: `partners.json`, `events.json`, kody tygodniowe, Noc Płomieni (R56, R57) | A | `./gradlew test --tests '*Stamp*' --tests '*Event*'`: kod z poprzedniego tygodnia → 400; druga pieczątka w dobie → 0; wydarzenie poza `availableFrom/To` → 0 |
| E2-A17 | Bingo tygodnia (R58) | A (logika), C (UI) | `npx vitest run src/daily`: linia → 150, cała plansza → 400 |
| E2-A18 | Trasy mieszkańców i moderacja (R59) | A (backend), C (`ui/moderation/**`) | `./gradlew test --tests '*Route*'`: poziom 14 → 403; trasa przed akceptacją niewidoczna; przejście przez autora → 0 Iskier |

## Punkty synchronizacji Etapu 2
| # | Kiedy | Co łączymy | Test |
|---|---|---|---|
| S4 | E2-A1–A3, E2-B1–B3, E2-C1 | F1 na Azure | `cd e2e && npx playwright test f1.spec.ts` zielone + tydzień gry w zespole |
| S5 | E2-A4–A7, E2-B4, E2-C3–C4 | F2; polityka prywatności opublikowana | `npx playwright test f2.spec.ts` zielone; `/actuator/health` z bazą `UP` |
| S6 | E2-A8–A11, E2-B5, E2-C6 | F3: pilotaż Żaru w jednej dzielnicy, 2 tygodnie | `npx playwright test f3.spec.ts` zielone; decyzja o tempie wygasania |
| S7 | E2-A12–A14, E2-B6–B7, E2-C8–C9 | F4: pilotaż posiadłości i rajdów w jednej dzielnicy, 2–4 tygodnie | `npx playwright test f4.spec.ts` zielone; decyzja o ekonomii i wzorze rajdu |

## Pokrycie wymagań Etapu 2
| Wymaganie | Etapy |
|---|---|
| R23 | E2-B2, E2-C1 |
| R24–R26 | E2-A2, E2-C1 |
| R27, R28 | E2-A1, E2-A3, E2-B3, E2-C1 |
| R29 | E2-A1, E2-C1 |
| R30 | E2-C0, E2-B1 |
| R31 | E2-A1, E2-A2, E2-C1 |
| R32, R33 | E2-A4, E2-C4 |
| R34, R35 | E2-A5, E2-B4 |
| R36 | E2-A6, E2-C4 |
| R37, R38 | E2-A7 |
| R39 | E2-A10, E2-C6 |
| R40 | E2-A9 |
| R41–R43 | E2-A8, E2-A11, E2-A13 (przegląd zimowy), E2-C6 |
| R44 | E2-B5, E2-B7 |
| R45–R48 | E2-A12, E2-C9 |
| R49, R50 | E2-A13, E2-C9 |
| R51–R53 | E2-B6, E2-B7, E2-C9 |
| R54 | E2-C8, E2-A14 |
| R55–R59 | E2-A15–E2-A18 |

## Stan Etapu 2
### A
- Zrobione: —
- Dalej: E2-A1 po S3
- Blokady: MVP (S3)
### B
- Zrobione: —
- Dalej: E2-B1 po E2-C0
- Blokady: E2-C0
### C
- Zrobione: koncepcja (`docs/GRA.md`), wymagania (SPEC R23–R59), plan Etapu 2
- Dalej: E2-C0 po S3
- Blokady: MVP (S3)

## Założenia Etapu 2 przyjęte bez potwierdzenia
- Etap 2 robi ten sam zespół A/B/C. A ma największe obciążenie (backend poza rajdami), dlatego rajdy (pakiet `raid`)
  przechodzą do B. Jeśli to za mało, przed F4 dobieramy osobę.
- Testy backendu z bazą używają Testcontainers (PostgreSQL) i wymagają działającego Dockera lokalnie i w CI.
- Mgła jest tylko widokiem po stronie klienta. Serwer zwraca terytorium z `bbox` bez względu na mgłę gracza.
- Lista dzielnic gry, nazwy sezonów, polityka prywatności i zasady moderacji wymagają decyzji zespołu i miasta.
