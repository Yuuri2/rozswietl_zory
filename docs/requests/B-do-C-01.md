# B → C, nr 01: wysokość mapy
**Dlaczego:** `GameMap` potrzebuje pełnej wysokości kontenera Leaflet, aby zajmować obszar widoku zgodnie z B2 (R1).
**Zmiana:** w `frontend/src/styles/app.css` dodać:
```css
.game-map, .game-map .leaflet-container { height: 100%; width: 100%; }
.game-map { position: relative; }
```
**Do tego czasu:** komponent mapy B jest gotowy, ale jego rozmiar zależy od istniejącego stylu `.view` / integracji App przez C4.
**Status:** ZROBIONA (sesja główna w C4, 2026-12-05)
