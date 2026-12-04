---
name: test
description: Testuje etap z docs/PLAN.md, wskazany katalog albo bieżące zmiany (git diff) i oddaje raport ZIELONO/CZERWONO/CZĘŚCIOWO z prawdziwym outputem. Użyj, gdy etap jest skończony, po zmianach w kodzie albo gdy użytkownik prosi o testy.
argument-hint: "[etap np. A5 | katalog | puste = bieżące zmiany]"
---

# Testowanie etapu lub zmian

Zasady, komendy i format raportu są w sekcji „Testowanie” w `AGENTS.md`. Przeczytaj ją przed startem.

## 1. Ustal zakres
Weź pierwszą pasującą możliwość:
1. Użytkownik podał **etap** (np. `A5`, `B4`, `Etap 0`, `E2-A9`): znajdź jego sekcję w `docs/PLAN.md`.
2. Użytkownik podał **katalog lub plik**: zakresem jest ta ścieżka. W `docs/PLAN.md` znajdź etap, którego „Zakres” ją obejmuje.
3. Użytkownik nie podał nic: zakresem są bieżące zmiany. Uruchom `git status --short` i `git diff HEAD --stat`, a potem dopasuj zmienione ścieżki do etapów w `docs/PLAN.md`.

Jeśli zakres jest niejasny, zapytaj użytkownika zamiast zgadywać.

## 2. Zbierz dane wejściowe
Dla zakresu wypisz:
- **Cel** z pola „Cel” etapu.
- **Kryterium gotowości**: dokładna komenda i oczekiwany wynik z pola „Gotowe gdy”.
- **Wymagania**: numery R… z tabeli „Pokrycie wymagań SPEC” (MVP) albo „Pokrycie wymagań Etapu 2” (etapy `E2-…`) w `docs/PLAN.md` i ich treść z `docs/SPEC.md`. Dodaj przypadki brzegowe wymienione w etapie lub w „Jak sprawdzimy, że działa” / „Jak sprawdzimy (Etap 2)”. Dla Etapu 2 liczby i przykłady (Żar, Węgiel, rajdy) bierz z `docs/GRA.md`.
- **Komendy testowe** dla tej części repo (tabela w `AGENTS.md`): całość, jeden plik, jeden test.
- **Pliki** kodu w zakresie i istniejące testy obok nich.

## 3. Deleguj albo wykonaj sam
**Jeśli masz dostęp do subagenta lub agenta `test-engineer`, deleguj do niego.** Agent nie widzi tej rozmowy,
więc przekaż mu w poleceniu wprost:
- zakres i listę plików,
- cel, wymagania (R…) i przypadki brzegowe,
- komendę z „Gotowe gdy” i komendy dla pojedynczych testów,
- zasadę: edytuje tylko pliki testowe, fixtures i mocki; błędy w kodzie zgłasza, nie naprawia; nie osłabia testów,
- polecenie, by oddał raport w formacie z `AGENTS.md` z dosłownym outputem komend.

**Jeśli takiego agenta nie ma, wykonaj te same kroki samodzielnie**, ściśle według zasad z `AGENTS.md`:
1. Przeczytaj kod w zakresie.
2. Dopisz lub uzupełnij testy pokrywające wymagania i przypadki brzegowe.
3. Uruchom najpierw pojedyncze testy, potem komendę z „Gotowe gdy”.
4. Napisz raport.

## 4. Pokaż wynik
- Pokaż użytkownikowi **pełny raport** w formacie z `AGENTS.md`, bez skracania outputu do samego werdyktu.
- **ZIELONO:** zaproponuj odhaczenie etapu w sekcji „Stan” (albo „Stan Etapu 2”) w `docs/PLAN.md` i commit z prefiksem etapu (np. `[A5] …`, `[E2-A9] …`). Nie commituj ani nie edytuj PLAN.md bez zgody.
- **CZERWONO:** zaproponuj konkretne poprawki w **kodzie produkcyjnym** (plik, zmiana, które R naprawia). Nie proponuj zmiany testów, żeby przeszły, chyba że test jest obiektywnie błędny. Wtedy wskaż dlaczego, z odwołaniem do SPEC.
- **CZĘŚCIOWO:** wypisz, czego brakuje do ZIELONO i kto lub co może to sprawdzić (ręczny test, Docker, Azure).
