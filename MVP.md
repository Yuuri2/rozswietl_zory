# Rozświetl Żory

 - Aplikacja z interaktywną mapą podczas której użytkownik chodzi i kolekcjonuje "Żorki"
 - Mapa ma coś na zasadzie fog of war który jest rozświetlany wraz z przebytą drogą, mapa będzie zbudowana z hexagonów, gdy wejdzie się w obręb danego hexagonu odkrywa się on cały. Nie odblokowane tile są czarnobiałe, a odwiedzone kolorowe. Przy odblokowaniu Żorka, jako że jest płomyczkiem rozświetla teren wokół siebie, odblokowując kafelki w odległości do 2 od siebie.
 - Jest pokazywana przybliżona lokalizacja danego "Żorka" w postaci koła poszukiwań, które zajmuje wiele heksagonów. W przypadku z trudnościami jest możliwość wyświetlenia podpowiedzi/zawężenia koła poszukiwań
 - Podczas zbliżenia się na odległość x do "Żorka" można odznaczyć go jako zebrany
 - Kolekcja żorków zebranych i tych brakujących, pełne zdjęcie te odkryte wraz z datą zebrania, czarne/przyciemnione nie odkryte
 - Opis/ciekawostka danego żorka
 
Rozszerzenia po pełnej funkcjonalności podstawy (rozpisane jako Etap 2: koncepcja `docs/GRA.md`, wymagania R23–R59 w `docs/SPEC.md`, etapy w `docs/PLAN.md`)
- ranking z zebranymi żorkami, w przypadku wszystkich żorków ranking, procentowe odkrycie całej mapy → ligi tygodniowe, ranking klanów, liczniki „rozświetlone teraz / odkryte kiedykolwiek”
- quiz z jednym pytaniem o obiekt przy którym jest żorek → quiz jako bonus po zebraniu (nie blokuje zbierania)
- mgła wraca po 5 dniach od ostatniej wizyty, więc mapę trzeba utrzymywać, a nie tylko odkryć
- klany i Żar: wspólne „rozgrzewanie” heksów, kolor klanu na mapie, dzielnice i ich Strażnicy
- posiadłości: każdy gracz przejmuje do 5 heksów i stawia w nich budowle (Kuźnia, Mur, Latarnia…)
- rajdy: klan atakuje cudze posiadłości, ale musi przyjść na miejsce i wcześniej rozgrzać okolicę
- dla mieszkańców i turystów: Przewodnik (mieszkaniec oprowadza gościa), partnerzy z pieczątkami, wydarzenia miejskie
