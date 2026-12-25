BEGIN;
CREATE TABLE IF NOT EXISTS accounts(id serial primary key, login text unique not null, pass text not null, role text not null check(role in ('Admin','Standard','Pregled')), active boolean default true);
CREATE TABLE IF NOT EXISTS sessions(token text primary key, uid int references accounts on delete cascade, expires timestamptz default now()+interval '8 hours');
CREATE TABLE IF NOT EXISTS failures(at_time timestamptz default now(),login text);
CREATE TABLE IF NOT EXISTS records(id serial primary key, kind text not null, d jsonb not null, employee int references records, project int references records, partner int references records, attachment bytea, ext text, seeded boolean default false, revision int default 1);
CREATE TABLE IF NOT EXISTS audit(id serial primary key, at_time timestamptz default now(), actor text, event text);
COMMIT;
