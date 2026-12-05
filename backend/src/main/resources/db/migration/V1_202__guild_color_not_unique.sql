-- Kolor gildii nie musi być unikalny (audyt bezpieczeństwa 2026-12-05): paleta 12 kolorów (R15) nie może ograniczać
-- liczby gildii. Nowa gildia dostaje najrzadziej używany kolor (GuildService.freeColor).
alter table guilds drop constraint if exists guilds_color_key;
