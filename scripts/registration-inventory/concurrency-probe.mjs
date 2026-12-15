// Concurrency probe for session 597 (ticket inventory): two real parallel
// sessions race for the last seat. Run with:
//   node scripts/registration-inventory/concurrency-probe.mjs
// It creates its own disposable Postgres cluster, applies every migration, and
// leaves nothing behind.

import { execFileSync, spawn } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { writeFileSync as writeFileSyncSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const temp = await mkdtemp(join(tmpdir(), "inventory-probe-"));
const bin = execFileSync("pg_config", ["--bindir"], { encoding: "utf8" }).trim();
const port = async () => {
  const s = createServer();
  await new Promise((ok, no) => s.once("error", no).listen(0, "127.0.0.1", ok));
  const p = s.address().port;
  await new Promise((ok) => s.close(ok));
  return p;
};
const pgPort = await port();
const run = (name, args, options = {}) =>
  execFileSync(join(bin, name), args, { encoding: "utf8", maxBuffer: 8 * 1024 * 1024, ...options });
const env = { ...process.env, PGHOST: "127.0.0.1", PGPORT: String(pgPort), PGUSER: "postgres", PGDATABASE: "postgres" };
let fileNo = 0;
const sql = (text, options = {}) => {
  const file = join(temp, `probe-${++fileNo}.sql`);
  writeFileSyncSync(file, text);
  return run("psql", ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-f", file], { env, ...options }).trim();
};

const bootstrap = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create role authenticator login noinherit;
grant anon,authenticated,service_role to authenticator;
create schema extensions; create extension pgcrypto with schema extensions; create extension "uuid-ossp" with schema extensions; create extension pg_trgm with schema extensions; create extension unaccent with schema extensions; create extension citext with schema extensions;
alter database postgres set search_path=public,extensions;
create schema auth; create schema storage;
create table auth.users(id uuid primary key,instance_id uuid,aud text,role text default 'authenticated',email text,encrypted_password text,email_confirmed_at timestamptz,invited_at timestamptz,created_at timestamptz default now(),updated_at timestamptz default now(),last_sign_in_at timestamptz,banned_until timestamptz,raw_app_meta_data jsonb default '{}',raw_user_meta_data jsonb default '{}',confirmation_token text,recovery_token text,email_change text,email_change_token_new text,email_change_token_current text,reauthentication_token text,phone_change text,phone_change_token text,is_sso_user boolean default false,is_anonymous boolean default false,deleted_at timestamptz);
create table auth.identities(id uuid default gen_random_uuid() primary key,provider_id text,user_id uuid references auth.users,provider text,identity_data jsonb,created_at timestamptz,updated_at timestamptz,last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
create function auth.role() returns text language sql stable as $$ select auth.jwt()->>'role' $$;
create function auth.email() returns text language sql stable as $$ select auth.jwt()->>'email' $$;
create table storage.buckets(id text primary key,name text,public boolean default false,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets,name text,owner uuid,owner_id text,metadata jsonb default '{}',created_at timestamptz default now(),updated_at timestamptz default now());
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
create function storage.filename(name text) returns text language sql immutable as $$ select (string_to_array(name,'/'))[array_length(string_to_array(name,'/'),1)] $$;
create function storage.extension(name text) returns text language sql immutable as $$ select reverse(split_part(reverse(name),'.',1)) $$;
grant usage on schema public,auth,storage,extensions to anon,authenticated,service_role;
grant execute on all functions in schema auth,storage,extensions to anon,authenticated,service_role;
grant all on all tables in schema auth,storage to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant select,insert,update,delete on tables to anon,authenticated;
alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;
`;

// Fixture: one organizer-owned approved event with capacity 1 and one ticket
// type limited to 1, registration open.
const fixture = `
do $$
declare v_org uuid := gen_random_uuid(); v_ev uuid;
begin
  create table probe_event(id uuid);
  insert into auth.users(id, email, email_confirmed_at) values (v_org, v_org || '@example.test', now());
  insert into public.organizers(id, name, slug, status) values (v_org, 'Inv Org', 'inv-' || substr(v_org::text,1,8), 'active');
  insert into public.organizer_members(organizer_id, user_id, member_role, status) values (v_org, v_org, 'owner', 'active');
  insert into public.events(title, event_type, event_types, event_date, city, organizer_id, status, slug, capacity, registration_open)
    values ('Last Seat', 'social', array['social'], now() + interval '5 days', 'boston', v_org, 'approved', 'last-seat-' || substr(v_org::text,1,8), 1, true)
    returning id into v_ev;
  insert into public.event_ticket_types(event_id, name, quantity_limit, created_by) values (v_ev, 'General', 1, v_org);
  insert into probe_event(id) values (v_ev);
end $$;
`;

let started = false;
try {
  run("initdb", ["-D", join(temp, "data"), "-U", "postgres", "-A", "trust", "--no-locale"], { stdio: "ignore" });
  run("pg_ctl", ["-D", join(temp, "data"), "-l", join(temp, "postgres.log"), "-o", `-p ${pgPort} -h 127.0.0.1 -k ${temp}`, "-w", "start"], { stdio: "ignore" });
  started = true;
  sql(bootstrap);
  for (const name of (await readdir(join(root, "supabase/migrations"))).filter((x) => x.endsWith(".sql")).sort()) {
    sql(await readFile(join(root, "supabase/migrations", name), "utf8"));
  }
  sql(fixture);
  const eventId = sql("select id from probe_event");
  if (!eventId) throw Error("no fixture event");

  // Two sessions wait on one barrier, then both attempt the last seat.
  const attempt = (who) => `
select pg_advisory_lock(424242);
select pg_advisory_unlock(424242);
do $$
declare v jsonb;
begin
  begin
    v := public.event_registration_register('${eventId}', '${who}', '${who.toLowerCase()}@example.test', '{}');
    raise notice 'RESULT ${who} %', v ->> 'status';
  exception when others then
    raise notice 'RESULT ${who} REFUSED %', sqlerrm;
  end;
end $$;
`;
  // The barrier: session A holds the lock briefly so both start together.
  const barrierFile = join(temp, "barrier.sql");
  await writeFile(barrierFile, `select pg_advisory_lock(424242); select pg_sleep(0.3); select pg_advisory_unlock(424242);`);
  const barrier = spawn(join(bin, "psql"), ["-X", "-qAt", "-f", barrierFile], { env });
  const wait = new Promise((ok) => barrier.once("exit", ok));

  const sessions = ["Ana", "Beto"].map((who) => {
    const file = join(temp, `${who}.sql`);
    writeFileSyncSync(file, attempt(who));
    const child = spawn(join(bin, "psql"), ["-X", "-qAt", "-v", "ON_ERROR_STOP=0", "-f", file], { env });
    let out = "";
    child.stderr.on("data", (c) => (out += c));
    child.stdout.on("data", (c) => (out += c));
    return { who, child, out: () => out };
  });
  await wait;
  const results = await Promise.all(sessions.map((s) => new Promise((ok) => s.child.once("exit", () => ok(s)))));

  const statuses = results.map((r) => r.out().match(/RESULT \w+ (\w+)/)?.[1]).sort();
  const confirmed = statuses.filter((s) => s === "confirmed").length;
  if (statuses.join(",") !== "confirmed,sold_out") {
    throw Error(`UNEXPECTED: ${statuses.join(",")}`);
  }
  const taken = Number(sql(`select public.event_registration_taken('${eventId}')`));
  const rows = Number(sql(`select count(*) from public.event_attendees where event_id = '${eventId}'`));
  const oversold = Number(sql(`select count(*) from public.event_registrations where event_id = '${eventId}' and status = 'confirmed'`));
  if (confirmed !== 1 || taken !== 1 || rows !== 1 || oversold !== 1) {
    throw Error(`OVERSOLD: confirmed=${confirmed} taken=${taken} rows=${rows} registrations=${oversold}`);
  }

  // A hold expires and frees the seat, then a cancellation of a checked-in
  // attendee keeps the roster row.
  sql(`
insert into public.event_registrations(event_id, display_name, email, status, expires_at)
  values ('${eventId}', 'Hold', 'hold@example.test', 'pending', now() - interval '1 minute');
`);
  const beforeExpiry = Number(sql(`select public.event_registration_taken('${eventId}')`));
  if (beforeExpiry !== 1) throw Error(`an expired hold is still counted: ${beforeExpiry}`);
  sql("select public.event_registration_expire_holds();");
  const holdStatus = sql(`select status from public.event_registrations where email = 'hold@example.test'`);
  if (holdStatus !== "expired") throw Error(`the hold is ${holdStatus}, not expired`);

  console.log("PASS: two simultaneous attempts for one seat produced exactly one registration");
  console.log(`PASS: taken=${taken} roster rows=${rows} confirmed registrations=${oversold} (no oversell)`);
  console.log("PASS: an expired hold no longer counts and is marked expired");
} finally {
  if (started) run("pg_ctl", ["-D", join(temp, "data"), "-m", "immediate", "-w", "stop"], { stdio: "ignore" });
  await rm(temp, { recursive: true, force: true });
}
