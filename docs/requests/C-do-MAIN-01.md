# C → MAIN, nr 01: `409 LIMIT_REACHED` przy zakładaniu gildii
**Dlaczego:** R15 daje paletę 12 kolorów, a `guilds.color` jest `unique` (V1__schema.sql). 13. gildia nie dostanie koloru.
Backend C3 zwraca wtedy `409 LIMIT_REACHED` („Brak wolnych kolorów gildii”), front pokazuje `t.guild.noColors`.
Kontrakt dla `POST /api/guilds` tego kodu nie wymienia.
**Zmiana:** `docs/CONTRACTS.md`, wiersz `POST /api/guilds`:
`201 Guild`; `409 NAME_TAKEN`, `409 ALREADY_IN_GUILD`, `409 LIMIT_REACHED` (brak wolnego koloru), `400 INVALID`.
**Do tego czasu:** kod już działa jak wyżej (test `GuildTest.guildColorsAreUniqueAnd13thGuildGets409`).
**Status:** ZROBIONA (sesja główna, 2026-12-05)
