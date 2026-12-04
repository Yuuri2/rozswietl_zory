# Prośby między sesjami

Sesje A, B i C nie rozmawiają ze sobą. Zmianę w cudzym albo wspólnym pliku (`OWNERS`) zgłasza się tutaj.

## Nazwa pliku
`<OD>-do-<DO>-<nr>.md`, np. `A-do-C-01.md`, `B-do-MAIN-02.md`. `MAIN` = sesja główna (kontrakty, schemat `V1__schema.sql`,
`OWNERS`, instrukcje, Docker, skrypty). Numeracja osobna dla każdej pary.

## Treść
```
# <OD> → <DO>, nr <nr>: <tytuł>
**Dlaczego:** <co blokuje, które R/etap>
**Zmiana:** <pliki i gotowy diff albo dokładny opis>
**Do tego czasu:** <na jakiej zaślepce pracuje zgłaszający>
**Status:** OTWARTA | ZROBIONA (<kto>, <commit>) | ODRZUCONA (<dlaczego>)
```

## Obieg
1. Zgłaszający tworzy plik i dopisuje go w „Wysłane prośby” w swoim `docs/status/<ROLA>.md`.
2. Adresat na początku etapu (po `git merge main`) czyta `docs/requests/*-do-<ROLA>-*.md`.
3. Adresat wykonuje zmianę na swoim branchu, zapisuje to w swoim statusie, a status prośby zmienia sesja główna
   albo człowiek przy scaleniu (plik prośby należy do zgłaszającego).
