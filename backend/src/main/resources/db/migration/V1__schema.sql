-- Schemat bazowy (Etap 0, właściciel: sesja główna). Zmiany: A → V1_1NN__opis.sql, C → V1_2NN__opis.sql.
-- Punkty jako double precision: przychód bywa ułamkowy (np. 17,5 pkt/h, R12).

create table guilds (
    id         uuid primary key,
    name       text not null unique,
    color      text not null unique,
    code       text not null unique,
    created_at timestamptz not null
);

create table players (
    id         uuid primary key,
    nick       text not null unique,
    token_hash text not null unique,          -- SHA-256 tokenu (hex); sam token nie jest zapisywany (R20)
    balance    double precision not null default 0 check (balance >= 0),
    total      double precision not null default 0,
    guild_id   uuid references guilds (id) on delete set null,
    created_at timestamptz not null
);
create index players_guild_idx on players (guild_id);

-- Ostatni heks gracza (obecność, R24). Bez współrzędnych.
create table player_last_hex (
    player_id uuid primary key references players (id) on delete cascade,
    hex       text not null,
    at        timestamptz not null
);

-- Wizyty per heks, kasowane po 12 h (R3, R24).
create table visits (
    player_id  uuid not null references players (id) on delete cascade,
    hex        text not null,
    last_visit timestamptz not null,
    primary key (player_id, hex)
);
create index visits_last_visit_idx on visits (last_visit);

-- Odebrane bonusy eventów (R7): event_hour = epoch-hour startu eventu.
create table event_claims (
    player_id  uuid not null references players (id) on delete cascade,
    event_hour bigint not null,
    hex        text not null,
    primary key (player_id, event_hour, hex)
);

-- Odbiory Żorków (R8): first_at = data w kolekcji, last_at = cooldown.
create table zorek_collections (
    player_id uuid not null references players (id) on delete cascade,
    zorek_id  text not null,
    first_at  timestamptz not null,
    last_at   timestamptz not null,
    primary key (player_id, zorek_id)
);

-- Heksy graczy (R10–R14). settled_at = do kiedy przychód jest rozliczony (leniwie).
create table owned_hexes (
    hex          text primary key,
    owner_id     uuid not null references players (id) on delete cascade,
    claimed_at   timestamptz not null,
    path         text check (path in ('INCOME', 'DEFENSE')),
    level        int not null default 0 check (level between 0 and 5),
    damage       int not null default 0 check (damage >= 0),
    damage_until timestamptz,
    shield_until timestamptz,
    settled_at   timestamptz not null
);
create index owned_hexes_owner_idx on owned_hexes (owner_id);
