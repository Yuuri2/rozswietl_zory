# Rozświetl Żory — Etap 2: klany, posiadłości, rajdy, Żar

Status: **wizja po hackathonie, wstrzymana.** Nie obowiązuje sesji implementujących MVP (`docs/SPEC.md`, R1–R26).
MVP wdraża uproszczoną wersję: gildie zamiast klanów, maks. 5 heksów gracza z dwiema ścieżkami ulepszeń zamiast
budowli, atak punktami zamiast rajdów, mgła 12 h zamiast 5 dni. Wstrzymane wymagania i etapy: `docs/ETAP2.md`.
Wszystkie liczby to **wartości startowe**, do strojenia po pilotażu (§16).

## Po co
Gra z MVP (mgła, 32 Żorki) się kończy: aktywny gracz odkryje mapę i zbierze Żorki w kilka dni, potem nie ma po co
wracać. Etap 2 robi z Żor żywą planszę:
- **Mgła wraca po 5 dniach.** Mapy nie da się odkryć raz na zawsze, trzeba po niej chodzić.
- **Klany grzeją teren (Żar)**, a każdy gracz może przejąć **do 5 heksów** i rozbudowywać tam **posiadłość**
  (budowle, surowiec, obrona), jak w grach strategicznych o bazach, ale w prawdziwym mieście.
- **Rajdy:** klan atakuje cudze posiadłości, ale **musi przyjść na miejsce** i wcześniej rozgrzać heksy wokół celu.
- Punkty dostępne codziennie, rankingi, które się resetują, i aktywności dla mieszkańców oraz turystów.

## 1. Słownik
| Nazwa | Co to | Czyje | Reset |
|---|---|---|---|
| **Iskry** | punkty za aktywność | gracz | ranking tygodniowy (ligi) |
| **Poziom** | wynika z łącznej liczby Iskier | gracz | nigdy |
| **Węgiel** | surowiec do budowania, produkowany w posiadłościach, łupiony w rajdach | gracz | nigdy |
| **Żar** | „ciepło” heksa dla klanu | heks × klan | gaśnie samo, zerowany co sezon |
| **Blask** | wynik klanu w sezonie | klan | co sezon (kwartał) |
| **Posiadłość** | przejęty heks gracza z budowlami (maks. 5) | gracz (w klanie) | nie, ale wygasa bez wizyt |

Kolejność warstw na mapie: **mgła osobista → kolory Żaru klanów → posiadłości i budowle → Żorki.** Kolory, posiadłości
i budowle widać tylko w heksach odkrytych przez gracza w ostatnich 5 dniach.

## 2. Mgła wraca
- Heks jest odkryty przez **5 dni od ostatniej wizyty**. Od 3. dnia mgła stopniowo gęstnieje (sygnał „wróć tu”),
  po 5 dniach heks znów jest pod mgłą.
- **Na stałe odkryte zostają:**
  - heks zebranego Żorka i jego pierścień sąsiadów (Żorek to wieczny płomyczek);
  - własne posiadłości gracza;
  - zasięg Latarni (§7).
- **Statystyki:** gracz ma dwa liczniki: „rozświetlone teraz” (ostatnie 5 dni) i „odkryte kiedykolwiek” (do odznak).
  Kolekcja Żorków się nie zmienia.
- **Dlaczego:** mgła ukrywa informacje. Kto nie chodzi, nie widzi, kto przejmuje jego okolicę ani jak bronione są cudze
  posiadłości. Rozpoznanie wymaga spaceru.
- **Prywatność:** czas ostatniej wizyty w heksie jest zapisany tylko w telefonie gracza, nigdy na serwerze (§13).

## 3. Żar — terytorium klanów
- **Wizyta** (ważny odczyt GPS w heksie, acc ≤ 50 m, prędkość ≤ 25 km/h) dodaje **+10 Żaru** klanowi gracza. Liczy się
  raz na 12 h na gracza i heks, a maks. 3 wizyty klanu na heks i dobę (duży klan nie zabetonuje heksa).
- **Gaszenie:** wizyta w heksie, w którym prowadzi inny klan, odejmuje liderowi **−5**.
- **Wygasanie:** −15% dziennie (liczone leniwie: `żar · 0,85^dni`, bez crona). Maksimum 100.
- **Kontrola:** heks należy do klanu z największym Żarem, jeśli ten Żar wynosi ≥ 5. Poniżej heks jest „wygasły” (szary).
- **Wyłączone heksy:** autostrada A1, tory, tereny zamknięte i przemysłowe. Tam nie ma Żaru, Iskier ani posiadłości.
- **Cisza nocna 23:00–5:00:** w tych godzinach nie ma Żaru ani rajdów.
- **Dalekie ognisko:** heks, którego nikt nie odwiedził od 14 dni, daje +20 Żaru i ×2 Iskier.
- **Gracze bez klanu** nie dodają Żaru, ale gaszą lidera (−5).

Jak to się zachowuje (symulacja dzień po dniu):
| Sytuacja | Wynik |
|---|---|
| Jedna wizyta w pustym heksie | heks należy do klanu przez 4 dni |
| Codzienny spacer 1 osoby | stabilnie 57–67 Żaru |
| 1 atakujący vs 1 obrońca, oboje codziennie | remis na 7. dzień, potem heks sporny |
| 2 atakujących vs 1 obrońca | przejęcie na 3. dzień |

Żar to warstwa „miękka”, czyli codzienna rywalizacja o kolor mapy. Twardą stawką są posiadłości (§5–§8), a Żar jest
warunkiem ich przejmowania i atakowania.

## 4. Dzielnice
- Miasto podzielone na ~10 dzielnic gry po 40–80 heksów (z osiedli OSM, za małe łączymy). Lista powstaje w `tools/`.
- **Strażnicy dzielnicy:** klan z największą liczbą heksów (Żar) w dzielnicy, pod warunkiem że ma ≥ 25% jej heksów.
  Dostaje tytuł („Strażnicy Roju”), herb na mapie dzielnicy i Blask. Bez bonusów mechanicznych (bez efektu kuli śnieżnej).

## 5. Posiadłości
- **Limit:** gracz w klanie ma maks. **5 posiadłości**, gracz bez klanu maks. **1** (żeby spróbować mechaniki).
  To główny powód, żeby dołączyć do klanu.
- **Przejęcie** wymaga obecności w heksie (§13 „obecność”). Heks musi spełniać wszystkie warunki:
  - nie jest wyłączony;
  - nie jest heksem Żorka (Żorki zostają neutralne i dostępne dla wszystkich);
  - nie ma właściciela;
  - jest wygasły albo prowadzi w nim Żar klanu gracza.
- **Start:** pierwsza posiadłość gracza daje 200 Węgla i **tarczę nowicjusza na 7 dni** (nie można jej atakować).
- **Utrzymanie:** właściciel musi odwiedzić posiadłość co najmniej raz na **5 dni** (ten sam rytm co mgła). Inaczej:
  - posiadłość **wygasa**: produkcja staje, obrona ×0,5;
  - po **10 dniach** bez wizyty przepada (budowle znikają, heks jest wolny).
  - Zapobiega to martwym posiadłościom, które blokowałyby miasto.
- **Porzucenie:** w każdej chwili, zwrot 50% Węgla włożonego w budowle. Ponowne przejęcie tego samego heksa
  przez tego samego gracza możliwe dopiero po 7 dniach.
- **Presja Żaru:** gdy w heksie posiadłości prowadzi Żar innego klanu, produkcja spada ×0,5. Obrona to też Żar.
- **Prywatność:** posiadłość jest pokazywana jako cały heks (ok. 300 m), nigdy jako punkt. Na mapie widać klan
  i poziomy budowli, **nick właściciela widzi tylko jego klan**. Gracz poniżej 16 lat nie pokazuje nicku nigdzie poza klanem.
  Dzięki temu z mapy nie da się odczytać, kto gdzie mieszka.

## 6. Węgiel — ekonomia
- **Produkcja:** Kuźnia poziomu n daje **5·n Węgla/h** do magazynu posiadłości.
- **Magazyn posiadłości:** 100 Węgla, a ze Spichlerzem poziomu n: 100 + 150·n. Pełny magazyn nie przyjmuje więcej.
- **Zbieranie tylko na miejscu:** Węgiel z magazynu trafia do portfela gracza dopiero przy wizycie w posiadłości.
  Węgiel w portfelu jest bezpieczny, a w magazynie można go stracić w rajdzie. To codzienny powód do obchodu
  swoich posiadłości, np. dom, szkoła, praca, park.
- **Inne źródła:**
  - 200 na start;
  - 20 za każde wyzwanie dnia;
  - łup z rajdów (§8);
  - zwrot przy porzuceniu.
- **Koszty:** budowla na poziom n kosztuje 100·n² Węgla (poziom 5 łącznie: 5500), Palenisko na poziom n: 200·n².
  Budowa trwa **n² godzin** (poziom 5 = 25 h). Rozpocząć budowę może tylko właściciel stojący w heksie.
- Orientacyjnie: 5 posiadłości z Kuźniami poziomu 3 i Spichlerzami daje ~1500 Węgla dziennie przy codziennym obchodzie.
  Pełna rozbudowa wszystkich posiadłości zajmuje 2–3 miesiące, czyli mniej więcej sezon.

## 7. Budowle
Każda posiadłość ma **Palenisko** (powstaje przy przejęciu) i **3 miejsca** na budowle. Poziomy 1–5, a żadna budowla nie może
mieć wyższego poziomu niż Palenisko. Pięć rodzajów na trzy miejsca wymusza wybór: ekonomia, obrona albo zwiad.

| Budowla | Działanie (poziom n) |
|---|---|
| **Palenisko** | serce posiadłości; obrona +20·n; limit poziomów pozostałych budowli; min. liczba atakujących = ⌈n/2⌉ |
| **Kuźnia** | produkcja 5·n Węgla/h |
| **Spichlerz** | magazyn +150·n; chroni 10·n % magazynu przed łupem |
| **Strażnica** | obrona +15·n |
| **Mur Ognia** | obrona +25·n |
| **Latarnia** | trzyma mgłę odkrytą wokół posiadłości (poz. 1–2: heks, 3–4: + pierścień 1, 5: + pierścień 2) dla właściciela i klanu; powiadomienie o rajdzie na tę posiadłość |
| **Chorągiew klanu** | jedna na klan, stawia ją dowódca w posiadłości członka; +20% obrony wszystkich posiadłości klanu w promieniu 2 pierścieni. Zachęca klan do skupienia się w jednej okolicy („nasze osiedle”) |

## 8. Rajdy
Rajd wzorowany na rajdach w grach terenowych: **trzeba być na miejscu razem z klanem.**

**Warunki zwołania:**
- Inicjator stoi w heksie celu (obecność).
- Cel nie ma tarczy, nie jest w ciszy nocnej (23:00–5:00), a klan nie przekroczył limitu 5 rajdów na dobę.
- **Rozpoznanie terenu:** co najmniej **3 z 6 sąsiednich heksów** ma Żar klanu atakującego ≥ 5. Zanim klan zaatakuje,
  musi obejść i rozgrzać okolicę celu, co oznacza kilka dni chodzenia, bo Żar wygasa.

**Przebieg:**
1. Inicjator zwołuje rajd, członkowie klanu dostają powiadomienie i mają **10 minut** na dołączenie.
2. Dołącza się będąc w heksie celu (siła 100%) albo w sąsiednim heksie jako **wsparcie** (siła 50%).
3. Liczba uczestników w heksie celu musi być ≥ ⌈Palenisko/2⌉.
4. Po 10 minutach serwer rozstrzyga rajd. Obrona jest **pasywna**: obrońcy nie muszą przychodzić, więc w realu nie ma konfrontacji
   dwóch grup ludzi (bezpieczeństwo).

**Siła ataku** = Σ uczestników (25 + poziom gracza) × (1 w heksie | 0,5 wsparcie) × (1 + 0,1 × liczba sąsiednich heksów,
w których prowadzi Żar atakującego klanu, maks. 6).

**Obrona** = (20·Palenisko + 15·Strażnica + 25·Mur + 0,5 × Żar klanu obrońcy w heksie) × 1,2 z Chorągwią w zasięgu
× 0,5 gdy posiadłość wygasła.

Atak wygrywa, gdy siła ataku > obrona. Przykłady (policzone wzorem):
| Cel | Obrona | Kto wygra |
|---|---|---|
| Nowa posiadłość (Palenisko 1, Żar 60) | 50 | gracz poz. 10 sam przy 5 rozgrzanych sąsiadach (52,5), albo 2 osoby poz. 10 przy 3 sąsiadach (91) |
| Średnia (P3, Strażnica 3, Mur 2, Żar 60) | 185 | 4 osoby poz. 15 przy 3 sąsiadach (208); 3 w heksie + 2 wsparcia też 208 |
| Twierdza (P5, S5, M5, Żar 100, Chorągiew) | 420 | 6 osób poz. 25 przy 6 sąsiadach (480); 5 osób przegrywa (400) |
| Ta sama twierdza, wygasła | 210 | połowa siły wystarczy |

**Wynik:**
- **Wygrana:**
  - łup = 30% niechronionej części magazynu (Spichlerz poziomu n chroni 10·n %), dzielony po równo;
    np. magazyn 400 i Spichlerz 2: chronione 80, łup 30% × 320 = 96;
  - +50 Iskier dla każdego uczestnika, +10 Blasku dla klanu (+50 za posiadłość z Chorągwią);
  - posiadłość **zgaszona na 24 h** (brak produkcji) i z **tarczą 24 h** (nikt jej nie atakuje).
- **Przejęcie:** gdy rajd wygrał, a w heksie celu prowadzi Żar klanu atakującego:
  - posiadłość przepada, właściciel dostaje 50% Węgla włożonego w budowle;
  - uczestnik z wolnym miejscem może od razu przejąć heks.
  - Najpierw trzeba więc „odgrzać” sam heks, potem go zdobyć.
- **Przegrana:** atakujący nic nie tracą poza czasem. Ten klan nie może atakować tej posiadłości przez 1 h.
- **Odwet:** klan obrońcy dostaje na 24 h +20% siły ataku przeciw posiadłościom klanu, który go zaatakował.

**Powiadomienia (Web Push, za zgodą):**
- rajd zwołany w Twoim klanie;
- rajd na Twoją posiadłość (wynik, a z Latarnią od razu przy zwołaniu);
- posiadłość wygasa jutro;
- budowa ukończona.

## 9. Iskry — punkty gracza
| Akcja | Iskry | Limit |
|---|---|---|
| Nowy heks (pierwszy raz w historii) | 10 | razem z dwoma kolejnymi wierszami maks. 150 Iskier/dobę za heksy |
| Odświeżenie heksa, który był pod mgłą | 5 | j.w. |
| Wizyta w odkrytym heksie | 2 | j.w.; raz na 12 h na heks |
| Wizyta w heksie wrogim lub wygasłym | 5 | j.w. |
| Dalekie ognisko | ×2 | j.w. |
| Żorek (pierwszy raz) | 100 | 32 razy |
| Quiz przy Żorku | 20 | raz na Żorka |
| Wyzwanie dnia (3 zadania) | 30 + 20 Węgla każde | 3/dobę |
| Wędrujący Żorek | 50, pierwsza trójka 150 | 1/dobę |
| Udział w wygranym rajdzie | 50 | — |
| Przejęcie posiadłości | 30 | — |
| Bingo tygodnia | 20 za pole, 150 za linię, 400 za całość | — |
| Pieczątka u partnera (QR) | 30 | 1/dobę na partnera |
| Wydarzenie miejskie (QR) | 50 | — |
| Wspólny spacer z gościem (Przewodnik) | 50 dla obu | 3/dobę |
| Seria dni (≥ 1 wizyta dziennie) | mnożnik `min(1 + 0,05·dni, 1,5)` | — |

**Poziomy:** 1–50, poziom n wymaga `100 · n^1,5` łącznych Iskier. Rangi: Iskra (1–9), Płomyk (10–19), Ognisko (20–29),
Pochodnia (30–39), Żar (40–49), Wieczny Ogień (50). Poziom liczy się w sile ataku (§8) i odblokowuje kosmetykę.

## 10. Rankingi i sezony
- **Ligi tygodniowe** (pon–nd): Iskra → Płomyk → Ognisko → Pochodnia → Pożar. Grupy po maks. 30 osób (min. 10).
  Top 5 awansuje, ostatnia 5 spada. Gracze z 0 Iskier nie trafiają do grup.
- **Ranking klanów (Blask, sezon):** codziennie o 00:00 klan dostaje:
  - 1 za każdy kontrolowany heks (Żar);
  - 3 za każdą posiadłość członków;
  - 25 za każdą dzielnicę, w której jest Strażnikiem;
  - Blask za wygrane rajdy (§8).
- **Ranking dzielnicy** (tydzień), **Goście Żor** (F5), **Galeria Sław** (top 10 graczy i top 3 klany sezonu).
- **Sezony kwartalne:**
  - koniec sezonu zeruje Żar, Blask i Strażników;
  - **posiadłości i budowle zostają**, ale każda budowla traci 1 poziom („przegląd zimowy”), żeby weterani nie byli
    nie do ruszenia;
  - zostają też: poziom gracza, Węgiel w portfelu, kolekcja, odznaki;
  - ostatni tydzień sezonu to **Wielki Pożar**: Żar ×2, rajdy bez limitu dziennego.

## 11. Klany
- **Skład:** 2–30 osób, dołączenie kodem lub QR od członka.
- **Wygląd:** nazwa, kolor z palety 12 rozróżnialnych kolorów, herb z gotowych elementów.
- **Role:**
  - **Dowódca:** stawia Chorągiew, zarządza członkami;
  - **Starszyzna:** może zwoływać rajdy;
  - **Członek.**
- **Zmiana klanu:** maks. raz na 14 dni, zablokowana w ostatnim tygodniu sezonu.
  Odejście z klanu: posiadłości ponad limit 1 trzeba porzucić w ciągu 24 h (inaczej przepadają od najsłabszej).
- **Bez czatu.** Zamiast niego **sygnały na mapie**: gotowe komunikaty przypięte do heksa, np. „Rajd tu o 18:00”,
  „Rozgrzewamy ten heks”, „Bronimy!”. Widoczne tylko dla klanu.
- **Cel klanu tygodnia**, np. „rozgrzejcie 6 heksów wokół celu” albo „wygrajcie 3 rajdy”. Nagrodą jest Blask i element herbu.

## 12. Aktywności poza chodzeniem
| Aktywność | Reguły | Faza |
|---|---|---|
| **Wyzwania dnia** | 3 zadania dziennie z szablonów, np. „odśwież 5 heksów pod mgłą”, „odbij 3 heksy”, „zbierz Węgiel ze wszystkich posiadłości”, „weź udział w rajdzie”. | F1 (bez klanowych), F4 (wszystkie) |
| **Wędrujący Żorek** | Raz dziennie (dni robocze 16–19, weekend 11–14) na 2 h w jednym z ~100 publicznych miejsc z listy. Gdy złapie go ≥ 5 osób, każda dostaje +20. | F1 lokalnie, F2 pierwsza trójka |
| **Quiz przy Żorku** | Jedno pytanie o miejsce. Jest dodatkiem i nie blokuje zbierania. | F1 |
| **Rajdy** | §8 | F4 |
| **Przewodnik** | Gość skanuje QR mieszkańca, przez 48 h jego wizyty dają Żar klanowi mieszkańca. Wspólna godzina w heksie: +50 Iskier dla obu. Odznaki za 1/5/25/100 gości, tytuł „Ambasador Żor”. | F5 |
| **Pieczątki partnerów** | QR przy ladzie, kod zmieniany co tydzień, 10 pieczątek = nagroda u partnera. | F5 |
| **Wydarzenia miejskie** | Czasowy Żorek lub QR na wydarzeniu. „Noc Płomieni”: 3 h rajdów i Żaru ×3 w centrum. | F5 |
| **Bingo tygodnia** | Plansza 3×3 zadań różnego typu (Żorek, rajd, pieczątka, gość). | F5 |
| **Trasy od mieszkańców** | Gracz z poziomem ≥ 15 tworzy trasę z 3–7 zagadkami. Publikacja po moderacji, 10 Iskier dla autora za każde przejście. | F5 |

## 13. Uczciwość gry i prywatność
W PWA nie da się wykryć fałszywego GPS, więc oszustwo ma **mało dawać**:
- Klient wysyła tylko zdarzenia `{hexId, czas, accuracy}` na bieżąco. Serwer odrzuca zdarzenia starsze niż 10 min
  i z przyszłości oraz skoki > 25 km/h między środkami heksów.
- **Obecność** (przejęcie, budowa, zbieranie Węgla, zwołanie i udział w rajdzie) = przyjęta wizyta w danym heksie
  (albo sąsiednim przy wsparciu) w ostatnich 2 minutach. Serwer sprawdza ją przez ostatni heks gracza.
- Status heksa (nowy / spod mgły / odkryty) podaje klient, bo mgła jest w telefonie. Dlatego wszystkie Iskry za heksy
  mają wspólny dzienny limit 150, a kłamstwo daje najwyżej tyle, ile uczciwy długi spacer.
- Limity z §3, §8, §9. Najcenniejsze akcje wymagają wielu osób na miejscu (rajdy) albo fizycznego QR (partnerzy).
- Konta oflagowane (np. > 40 heksów/h, nieciągłe skoki) grają dalej, ale ich Żar, Iskry i udział w rajdach się nie liczą
  (shadow-ban), a decyzję podejmuje człowiek. Gracze mogą zgłaszać podejrzane konta.

**Prywatność:**
- Serwer przechowuje tylko **ostatni heks i czas** gracza (nadpisywane) oraz agregaty (Żar, Iskry, Węgiel,
  posiadłości, wyniki rajdów). Bez historii trasy.
- Rozpoznanie terenu w rajdach opiera się na Żarze klanu (agregat), a nie na historii wizyt gracza.
- Czas ostatniej wizyty per heks (do mgły) jest tylko w telefonie.
- Nick właściciela posiadłości widzi tylko jego klan (§5).
- Konto to nick (moderowany) i login Google lub link e-mail. Poniżej 16 lat potrzebna zgoda rodzica (RODO art. 8).
  Usunięcie konta jednym przyciskiem; posiadłości wtedy przepadają.

## 14. Technika (szkic)
- **Baza:** Azure Database for PostgreSQL Flexible (B1ms). Tabele:
  - `players`, `clans`, `clan_members(role)`;
  - `hex_heat(hex, clan, heat, updated_at)`, `player_last_hex`;
  - `iskry_ledger`, `wallets(player, wegiel)`;
  - `holdings(hex, owner, clan, claimed_at, last_owner_visit, storage, storage_at, shield_until, extinguished_until)`;
  - `buildings(hex, slot, type, level, ready_at)`;
  - `raids(id, target_hex, clan, started_at, status, attack, defense)`, `raid_participants(raid, player, role)`;
  - `league_groups`, `season`, `regions`, `excluded_hexes`, `push_subscriptions`.
- **Leniwe liczenie:** Żar (`heat · 0,85^dni`), produkcja Węgla (`min(magazyn, storage + tempo · godziny)`) i stan
  posiadłości (wygasła po 5 dniach, przepada po 10) są liczone przy odczycie i zapisie, bez zadań w tle.
  `@Scheduled` tylko dla:
  - snapshotu Blasku (00:00);
  - lig (poniedziałek);
  - rozstrzygania rajdów (co minutę);
  - zwalniania porzuconych posiadłości (co godzinę).
- **API:**
  - wizyty, terytorium i rankingi: `POST /api/visits`, `GET /api/territory?bbox=` (Żar + posiadłości), `GET /api/leaderboard?scope=`;
  - klany: `POST /api/clans`, `POST /api/clans/{id}/join`;
  - posiadłości: `POST /api/holdings`, `DELETE /api/holdings/{hex}`, `POST /api/holdings/{hex}/collect`, `POST /api/holdings/{hex}/buildings`;
  - rajdy: `POST /api/raids`, `POST /api/raids/{id}/join`, `GET /api/raids/{id}`;
  - pozostałe: `GET /api/challenges/today`, `GET /api/roaming-zorek`, `POST /api/push/subscribe`.
- **Mapa:** odświeżanie terytorium co 60 s, a w trakcie rajdu co 10 s (polling).
  Klient pokazuje terytorium tylko w heksach odkrytych w ostatnich 5 dniach. Serwer i tak zwraca dane z `bbox`, bo mgła
  jest elementem gry, a nie zabezpieczeniem.

## 15. Fazy wdrożenia
| Faza | Zawartość | Wymaga | Mierniki sukcesu |
|---|---|---|---|
| **F1 — bez kont** | mgła wraca (5 dni), Iskry, poziom, seria, wyzwania dnia, Wędrujący Żorek lokalnie, quiz | frontend + JSON | odsetek graczy wracających po 7 dniach (D7) |
| **F2 — konta i ligi** | konta (Google, gość), Iskry na serwerze, ligi, antycheat, Wędrujący Żorek z pierwszą trójką, import postępu | PostgreSQL, RODO | aktywni tygodniowo, D30 |
| **F3 — klany i Żar** | klany, role, Żar, dzielnice, Strażnicy, Blask, sezony, sygnały | F2 | ≥ 3 aktywne klany na dzielnicę |
| **F4 — posiadłości i rajdy** | posiadłości, Węgiel, budowle, Chorągiew, rajdy, Odwet, Web Push | F3 | % graczy w klanach, rajdy tygodniowo, odsetek posiadłości odwiedzanych co 5 dni |
| **F5 — miasto** | Przewodnik i goście, partnerzy QR, wydarzenia, bingo, trasy mieszkańców | F4 + partnerzy + moderacja | oprowadzeni goście, skany u partnerów |

## 16. Ryzyka
- **Zimny start** (mało graczy, martwa mapa): start sezonu z miastem, szkołami i klubami, ligi od 10 osób,
  Dalekie ognisko, gracz bez klanu też ma 1 posiadłość.
- **Dominacja jednego klanu:**
  - limit 30 osób i 5 posiadłości na gracza;
  - wygasanie Żaru i posiadłości;
  - tarcze po rajdzie;
  - Odwet;
  - przegląd zimowy (−1 poziom) co sezon.
- **Brak miejsca w centrum:** ~600 heksów, a 120 aktywnych graczy z 5 posiadłościami zajmie całe miasto. Łagodzenie:
  - posiadłości przepadają po 10 dniach bez wizyty;
  - rajdy zwalniają heksy;
  - heksy Żorków są neutralne.
  - Gdy gra urośnie, rozważyć limit 3 posiadłości albo kilka posiadłości na heks.
- **Nękanie** (ciągłe rajdy na jedną osobę): tarcza 24 h po przegranej obronie, tarcza nowicjusza 7 dni, limit 5 rajdów klanu na dobę.
- **Bezpieczeństwo w realu:**
  - obrona pasywna, czyli brak spotkań wrogich grup;
  - posiadłość to cały heks, a nie adres;
  - cisza nocna;
  - wyłączone heksy (A1, tory);
  - brak Iskier powyżej 25 km/h;
  - ostrzeżenie „nie graj w trakcie jazdy”.
- **Prywatność domu:** nick właściciela ukryty przed obcymi klanami (§5).
- **Oszustwa:** nie da się ich wyeliminować. Ograniczamy zysk (obecność, wiele osób w rajdzie, limity, shadow-ban).
- **Moderacja:** nicki, nazwy klanów, trasy mieszkańców.
- **Koszty:** PostgreSQL ~15–25 USD/mies., ACA bez zmian.

## Otwarte decyzje dla zespołu
- Strojenie po pilotażu: tempo wygasania Żaru, koszty i czasy budowy, wzór rajdu.
- Czy gracze bez klanu mogą gasić heksy.
- Długość sezonu (kwartał czy 2 miesiące) i czy przegląd zimowy ma zabierać 1 poziom.
- Nazwa i lista ~10 dzielnic gry.
- Czy gość (turysta) może brać udział w rajdzie jako wsparcie mieszkańca-Przewodnika.
