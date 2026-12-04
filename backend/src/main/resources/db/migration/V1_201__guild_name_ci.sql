-- C3: nazwa gildii unikalna bez względu na wielkość liter (R15: „Żarki” i „żarki” to ta sama nazwa).
create unique index guilds_name_lower_uq on guilds (lower(name));
