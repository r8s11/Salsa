-- Geographic change audit trail (session 445).
--
-- Metro writes were only recorded by hand-written audit inserts in the admin
-- RPCs, so an automatic trigger assignment or a direct table edit left no
-- trace. This adds one trigger on `public.metros` that records every
-- meaningful change with the full context an investigator needs:
--
--   * previous and new values for the fields that decide identity/visibility;
--   * the metro affected;
--   * how it changed: automatic (a trigger/system), manual (a person), or
--     scheduled (a background process), inferred from the session context;
--   * timestamp and the responsible administrator or process;
--   * the reason, when the change was an administrative RPC that stored one
--     (its own log row; the trigger adds only automatic and scheduled ones).
--
-- It writes into `public.geographic_change_log` (session 437) so there is one
-- geographic history, not two, and into `public.audit_logs` for the general
-- activity feed. Inserts that create a metro are recorded too (a new city is
-- a geographic change), but a no-op update is not.

begin;

-- The 437 log was admin-write only; the trigger runs as the definer, so it can
-- add rows, but the actor and automatic source are now always filled.
alter table public.geographic_change_log
  add column if not exists source text not null default 'manual'
    check (source in ('manual', 'automatic', 'scheduled')),
  add column if not exists previous_values jsonb,
  add column if not exists new_values jsonb,
  alter column actor_id drop not null;

comment on column public.geographic_change_log.source is
  'How the change happened: manual (an administrator), automatic (a trigger), or scheduled (a background run).';

create or replace function public.log_metro_change()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_actor uuid := auth.uid();
  v_role text := nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role';
  v_source text;
  v_operation text;
  v_previous jsonb;
  v_new jsonb;
begin
  if tg_op = 'INSERT' then
    v_operation := 'insert';
    v_previous := null;
    v_new := jsonb_build_object('slug', new.slug, 'name', new.name, 'state_region', new.state_region,
                               'country_code', new.country_code, 'status', new.status);
  elsif tg_op = 'DELETE' then
    v_operation := 'delete';
    v_previous := jsonb_build_object('slug', old.slug, 'name', old.name, 'state_region', old.state_region,
                                    'country_code', old.country_code, 'status', old.status);
    v_new := null;
  else
    v_previous := jsonb_build_object('slug', old.slug, 'name', old.name, 'state_region', old.state_region,
                                    'country_code', old.country_code, 'status', old.status);
    v_new := jsonb_build_object('slug', new.slug, 'name', new.name, 'state_region', new.state_region,
                               'country_code', new.country_code, 'status', new.status);
    if v_previous = v_new then
      return null; -- nothing meaningful changed
    end if;
    v_operation := case
      when old.slug <> new.slug then 'rename'
      when old.status <> new.status then 'status'
      else 'update' end;
  end if;

  -- A signed-in administrator is a manual change; a write with no user but a
  -- definer role is a trigger/system; the scheduler sets its own marker.
  v_source := case
    when current_setting('app.change_source', true) = 'scheduled' then 'scheduled'
    when v_actor is not null then 'manual'
    when v_role is null then 'automatic'
    else 'automatic' end;

  -- One curated history: an administrator's RPC already writes its own
  -- geographic_change_log row with the reason, so the trigger adds a log row
  -- only for automatic and scheduled changes (which have no RPC). Every
  -- change, manual included, is written to audit_logs below with old and new
  -- values, so a direct table edit is still traceable.
  if v_source <> 'manual' then
    insert into public.geographic_change_log
      (operation, from_slug, to_slug, reason, actor_id, source, previous_values, new_values, details)
    values (
      case when v_operation = 'rename' then 'rename' else 'reassign' end,
      case when tg_op = 'INSERT' then null else old.slug end,
      case when tg_op = 'DELETE' then null else new.slug end,
      case v_operation when 'insert' then 'Metro created' when 'rename' then 'Metro slug changed' else 'Metro fields updated' end,
      v_actor,
      v_source,
      v_previous,
      v_new,
      jsonb_build_object('operation', v_operation, 'trigger', true, 'role', v_role)
    );
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_actor,
    'metro.' || v_operation,
    'metro',
    case when tg_op = 'DELETE' then old.id else new.id end,
    jsonb_build_object('previous', v_previous, 'new', v_new, 'source', v_source, 'role', v_role)
  );
  return null; -- AFTER trigger
end $$;

drop trigger if exists metros_change_audit on public.metros;
create trigger metros_change_audit
  after insert or update or delete on public.metros
  for each row execute function public.log_metro_change();

notify pgrst, 'reload schema';
commit;
