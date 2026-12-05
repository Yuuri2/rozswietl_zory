create table admin_users (
    id            uuid primary key,
    username      text not null unique,
    password_hash text not null,
    created_at    timestamptz not null,
    updated_at    timestamptz not null
);

create table admin_sessions (
    token_hash text primary key,
    admin_id   uuid not null references admin_users (id) on delete cascade,
    expires_at timestamptz not null,
    created_at timestamptz not null
);
create index admin_sessions_expiry_idx on admin_sessions (expires_at);

create table admin_login_attempts (
    admin_id          uuid primary key references admin_users (id) on delete cascade,
    window_started_at timestamptz not null,
    attempts          integer not null check (attempts >= 0)
);

create table admin_events (
    id             uuid primary key,
    hex            text not null,
    title          text not null,
    description    text not null,
    reward_points  numeric(14, 2) not null check (reward_points >= 0),
    starts_at      timestamptz not null,
    ends_at        timestamptz not null,
    created_at     timestamptz not null,
    updated_at     timestamptz not null,
    cancelled_at   timestamptz,
    check (ends_at > starts_at),
    check (length(title) between 1 and 80),
    check (length(description) between 1 and 500)
);
create index admin_events_hex_time_idx on admin_events (hex, starts_at, ends_at)
    where cancelled_at is null;

alter table event_claims add column event_id text;
update event_claims
set event_id = 'SYSTEM:' || event_hour::text || ':' || hex;
alter table event_claims alter column event_id set not null;
alter table event_claims drop constraint event_claims_pkey;
alter table event_claims add primary key (player_id, event_id);
alter table event_claims drop column event_hour;
alter table event_claims drop column hex;
