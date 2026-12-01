-- Production-only history row 20261005004325 (event_entity_materialization_private_core), removed from schema_migrations on 2026-12-01.
-- Repo equivalent: none; this change exists only in production.
-- Statements as recorded by production (1). Archive only: do not run.

-- Move privileged entity materialization behind a private authorization-checked core.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated, service_role;

create function private.admin_create_or_link_event_entity(
  p_event_id uuid,
  p_kind text,
  p_candidate jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.events%rowtype;
  v_base jsonb;
  v_candidate jsonb;
  v_ctx jsonb;
  v_id uuid;
  v_action text;
  v_matches jsonb := '[]'::jsonb;
  v_strong_ids uuid[] := '{}';
  v_match_count integer := 0;
  v_series_updated boolean := false;
  v_needs_review boolean := false;
begin
  if auth.uid() is null
     or not public.is_admin()
     or not public.account_is_active(auth.uid()) then
    raise exception 'Active admin required' using errcode = '42501';
  end if;

  if p_kind not in ('venue', 'organizer') then
    raise exception 'Entity kind must be venue or organizer' using errcode = '22023';
  end if;
  if p_candidate is not null and jsonb_typeof(p_candidate) <> 'object' then
    raise exception 'candidate must be a JSON object' using errcode = '22023';
  end if;
  if octet_length(coalesce(p_candidate, '{}'::jsonb)::text) > 32768 then
    raise exception 'candidate payload too large' using errcode = '22023';
  end if;

  -- One event materialization at a time. The entity-name lock below prevents
  -- concurrent requests for separate events from creating the same candidate.
  perform pg_advisory_xact_lock(hashtextextended('event_entity:' || p_event_id::text || ':' || p_kind, 0));
  select * into e from public.events where id = p_event_id for update;
  if not found then
    raise exception 'Event not found' using errcode = 'P0002';
  end if;

  if p_kind = 'venue' and e.venue_id is not null then
    return jsonb_build_object(
      'kind', p_kind, 'entity_id', e.venue_id, 'action', 'already_linked',
      'series_updated', false, 'needs_review', false
    );
  elsif p_kind = 'organizer' and e.organizer_id is not null then
    return jsonb_build_object(
      'kind', p_kind, 'entity_id', e.organizer_id, 'action', 'already_linked',
      'series_updated', false, 'needs_review', false
    );
  end if;

  -- Event text is only a prefill. Explicit candidate values win.
  v_base := case p_kind
    when 'venue' then jsonb_strip_nulls(jsonb_build_object(
      'name', nullif(btrim(e.location), ''),
      'address', nullif(btrim(e.address), '')
    ))
    else jsonb_strip_nulls(jsonb_build_object(
      'name', nullif(btrim(e.host), ''),
      'website', nullif(btrim(e.contact_website), ''),
      'instagram', nullif(btrim(e.contact_instagram), '')
    ))
  end;
  v_candidate := public.flyer_clean_candidate(v_base || coalesce(p_candidate, '{}'::jsonb));

  if v_candidate is null
     or nullif(btrim(v_candidate ->> 'name'), '') is null
     or length(btrim(v_candidate ->> 'name')) < 2 then
    raise exception 'A % entity needs a name of at least 2 characters', p_kind
      using errcode = '22023';
  end if;
  if not public.flyer_candidate_has_signal(p_kind, v_candidate) then
    raise exception 'A new % needs %; provide it or select an existing entity',
      p_kind,
      case when p_kind = 'venue'
        then 'an address, website, or Instagram'
        else 'a website or Instagram'
      end
      using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(
    'flyer_entity:' || p_kind || ':' || public.flyer_norm_text(v_candidate ->> 'name'), 0
  ));

  select
    coalesce(jsonb_agg(jsonb_build_object(
      'id', m.id, 'name', m.name, 'address', m.address, 'city', m.city,
      'state_region', m.state_region, 'website', m.website,
      'instagram', m.instagram, 'strength', m.strength
    ) order by (m.strength = 'strong') desc, m.name, m.id), '[]'::jsonb),
    coalesce(array_agg(m.id order by m.id) filter (where m.strength = 'strong'), '{}'),
    count(*)::integer
  into v_matches, v_strong_ids, v_match_count
  from public.flyer_entity_matches(
    p_kind, v_candidate, e.id, null, e.image_url
  ) m;

  if cardinality(v_strong_ids) = 1 then
    v_id := v_strong_ids[1];
    v_action := 'reused';
  elsif cardinality(v_strong_ids) > 1 then
    raise exception 'entity_review_required: multiple strong % matches; choose one in review',
      p_kind using errcode = '40001';
  elsif v_match_count > 0 then
    raise exception 'entity_review_required: possible % matches found; choose an existing entity or confirm a distinct candidate',
      p_kind using errcode = '40001';
  else
    v_ctx := jsonb_build_object(
      'source_type', 'admin',
      'event_id', e.id,
      'flyer_url', e.image_url
    );
    v_id := public.flyer_entity_create(p_kind, v_candidate, v_ctx);
    v_action := 'created';
  end if;

  if p_kind = 'venue' then
    -- An entity created only from legacy free text remains linked but is held
    -- for directory review until city/state/address quality is confirmed.
    if v_action = 'created' and (
      nullif(btrim(v_candidate ->> 'address'), '') is null
      or nullif(btrim(v_candidate ->> 'city'), '') is null
      or nullif(btrim(v_candidate ->> 'state_region'), '') is null
    ) then
      update public.venues set status = 'needs_review' where id = v_id;
      v_needs_review := true;
    else
      select status = 'needs_review' into v_needs_review
      from public.venues where id = v_id;
    end if;

    update public.events
    set venue_id = v_id,
        entity_review = coalesce(entity_review, '{}'::jsonb) ||
          jsonb_build_object('venue', jsonb_build_object(
            'candidate', v_candidate - 'email' - 'phone',
            'state', 'MATCHED',
            'matches', v_matches,
            'decision', 'existing',
            'selected_id', v_id
          ))
    where id = e.id;

    if e.series_id is not null then
      update public.event_series
      set venue_id = v_id
      where id = e.series_id and venue_id is null;
      get diagnostics v_match_count = row_count;
      v_series_updated := v_match_count = 1;
    end if;
  else
    update public.events
    set organizer_id = v_id,
        entity_review = coalesce(entity_review, '{}'::jsonb) ||
          jsonb_build_object('organizer', jsonb_build_object(
            'candidate', v_candidate - 'email' - 'phone',
            'state', 'MATCHED',
            'matches', v_matches,
            'decision', 'existing',
            'selected_id', v_id
          ))
    where id = e.id;

    if e.series_id is not null then
      update public.event_series
      set organizer_id = v_id
      where id = e.series_id and organizer_id is null;
      get diagnostics v_match_count = row_count;
      v_series_updated := v_match_count = 1;
    end if;
  end if;

  if v_action = 'reused' then
    insert into public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    values (
      auth.uid(), 'entity.linked', 'event', e.id,
      jsonb_build_object('kind', p_kind, 'entity_id', v_id, 'source', 'admin_event_materialization')
    );
  end if;

  return jsonb_build_object(
    'kind', p_kind,
    'entity_id', v_id,
    'action', v_action,
    'series_updated', v_series_updated,
    'needs_review', v_needs_review
  );
end;
$$;


revoke all on function private.admin_create_or_link_event_entity(uuid,text,jsonb)
from public, anon, authenticated;
grant execute on function private.admin_create_or_link_event_entity(uuid,text,jsonb)
to authenticated, service_role;

create or replace function public.admin_create_or_link_event_entity(
  p_event_id uuid,
  p_kind text,
  p_candidate jsonb default null
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.admin_create_or_link_event_entity(p_event_id, p_kind, p_candidate);
$$;

revoke all on function public.admin_create_or_link_event_entity(uuid,text,jsonb)
from public, anon, authenticated;
grant execute on function public.admin_create_or_link_event_entity(uuid,text,jsonb)
to authenticated;

comment on function private.admin_create_or_link_event_entity(uuid,text,jsonb) is
'Privileged internal core. Performs its own active-admin authorization before calling internal flyer entity helpers.';
comment on function public.admin_create_or_link_event_entity(uuid,text,jsonb) is
'Non-privileged Data API wrapper for private.admin_create_or_link_event_entity.';

notify pgrst, 'reload schema';
