-- Server-side publishing-readiness gate for event approval.
--
-- The client evaluator (src/shared/seo/eventReadiness.mjs) explains a listing's
-- problems to a moderator and an organizer; this function is the authority that
-- a direct RPC call cannot bypass. It re-reads the effective submission payload
-- at approval time and raises on a blocking defect only. Advisory findings
-- (no flyer, no price, no end time, weak description, unlinked venue) never
-- block: they are what a moderator sees and decides on.
--
-- It mirrors the blocking rules of the shared evaluator over the payload shape
-- a submission carries, and deliberately adds nothing the payload cannot
-- prove: no time-zone requirement (the display zone has a documented metro
-- fallback), and no route requirement (the event has no public URL until it
-- exists).
--
-- Both publish paths go through materialize_event_submission(), so moderator
-- approval and member self-publishing are gated the same way. Role checks,
-- audit rows, ownership and submission lifecycle stay in their existing
-- functions and are not touched here.

create or replace function public.event_payload_readiness_errors(p_payload jsonb)
returns text[]
language plpgsql
stable
set search_path = public
as $gate$
declare
  v_title text := btrim(coalesce(p_payload ->> 'title', ''));
  v_errors text[] := '{}';
  v_date_text text := btrim(coalesce(p_payload ->> 'event_date', ''));
  v_city text := btrim(coalesce(p_payload ->> 'city', ''));
  v_location text := btrim(coalesce(p_payload ->> 'location', ''));
  v_address text := btrim(coalesce(p_payload ->> 'address', ''));
  v_price_type text := btrim(coalesce(p_payload ->> 'price_type', ''));
  v_price numeric;
  v_types text[];
begin
  if v_title = '' then
    v_errors := array_append(v_errors, 'title_missing');
  end if;

  -- A malformed type list is a blocking defect, not an exception of its own.
  begin
    v_types := public.event_types_from_payload(p_payload, false);
  exception when others then
    v_types := null;
  end;
  if v_types is null or cardinality(v_types) = 0 then
    v_errors := array_append(v_errors, 'event_type_missing');
  end if;

  begin
    if v_date_text = '' then
      v_errors := array_append(v_errors, 'date_invalid');
    else
      perform v_date_text::timestamptz;
    end if;
  exception when others then
    v_errors := array_append(v_errors, 'date_invalid');
  end;

  if v_city = '' or not exists (select 1 from public.metros m where m.slug = v_city) then
    v_errors := array_append(v_errors, 'city_missing');
  end if;

  if v_location = '' and v_address = '' then
    v_errors := array_append(v_errors, 'place_missing');
  end if;

  -- Only a paid event with an unreadable or non-positive amount blocks; a
  -- missing price type is advisory, and no currency is assumed here.
  if v_price_type = 'paid' then
    begin
      v_price := btrim(coalesce(p_payload ->> 'price_amount', ''))::numeric;
    exception when others then
      v_price := null;
    end;
    if v_price is null or v_price <= 0 then
      v_errors := array_append(v_errors, 'price_amount_invalid');
    end if;
  end if;

  return v_errors;
end;
$gate$;

comment on function public.event_payload_readiness_errors(jsonb) is
  'Blocking publishing-readiness defects in an effective submission payload, as stable codes (title_missing, event_type_missing, date_invalid, city_missing, place_missing, price_amount_invalid). Advisory issues are not returned; the client evaluator lists those.';

revoke all on function public.event_payload_readiness_errors(jsonb) from public, anon, authenticated;

-- Enforce it inside the one shared materializer, before anything is written.
-- The message names the codes so a caller (and the organizer) learns what to fix.
create or replace function public.enforce_event_payload_readiness(p_payload jsonb)
returns void
language plpgsql
stable
set search_path = public
as $enforce$
declare
  v_errors text[] := public.event_payload_readiness_errors(p_payload);
begin
  if cardinality(v_errors) > 0 then
    raise exception 'Event is not ready to publish: %', array_to_string(v_errors, ', ')
      using errcode = '22023', detail = array_to_string(v_errors, ',');
  end if;
end;
$enforce$;

comment on function public.enforce_event_payload_readiness(jsonb) is
  'Raises 22023 with a comma-separated list of blocking readiness codes; used by materialize_event_submission().';

revoke all on function public.enforce_event_payload_readiness(jsonb) from public, anon, authenticated;

-- Same body as the latest materializer (20261121012558_fix_member_auto_publish_guard),
-- with one call added after the existing basic-field check. The taxonomy check,
-- the member-publish approval gate and the submission update are unchanged.
CREATE OR REPLACE FUNCTION public.materialize_event_submission(p_submission_id uuid, p_taxonomy_term_ids uuid[], p_source_type text, p_reviewer uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $materialize$
declare
  s public.event_submissions%rowtype;
  d jsonb;
  v_event_id uuid;
  ids uuid[] := coalesce(p_taxonomy_term_ids, '{}'::uuid[]);
  v_review jsonb;
  v_result jsonb;
  v_ctx jsonb;
  v_types text[];
begin
  if p_source_type not in ('moderator', 'user_submission') then
    raise exception 'invalid source_type' using errcode = '22023';
  end if;
  select * into s from public.event_submissions where id = p_submission_id for update;
  if not found then raise exception 'Submission not found'; end if;
  -- Replay (or a concurrent second approval that waited on the row lock).
  if s.status = 'approved' and s.approved_event_id is not null then
    return s.approved_event_id;
  end if;
  if s.status not in ('pending', 'in_review', 'needs_information') then
    raise exception 'Submission is not approvable';
  end if;
  -- edited_data is only an overlay when something with write provenance
  -- (a signed-in user's update or a trusted server writer) put it there; a
  -- value that arrived via a public INSERT, or predates provenance tracking
  -- without an audited edit, is ignored.
  d := s.submitted_data || case when s.edited_data_by is not null then coalesce(s.edited_data, '{}'::jsonb) else '{}'::jsonb end;
  v_types := case
    when s.edited_data_by is not null
     and (jsonb_exists(coalesce(s.edited_data, '{}'::jsonb), 'event_types') or jsonb_exists(coalesce(s.edited_data, '{}'::jsonb), 'event_type'))
      then public.event_types_from_payload(s.edited_data, false)
    else public.event_types_from_payload(s.submitted_data, false)
  end;
  if coalesce(btrim(d ->> 'title'), '') = '' or v_types is null
     or coalesce(d ->> 'city', '') = '' or coalesce(d ->> 'event_date', '') = '' then
    raise exception 'Effective submission is missing title, event type, city, or event date';
  end if;
  -- The readiness gate: blocking defects only, from the same effective payload
  -- that is about to be written. A moderator cannot approve past it either.
  perform public.enforce_event_payload_readiness(d);
  if (select count(*) from public.taxonomy_terms where id = any(ids) and status = 'active') <> cardinality(ids) then
    raise exception 'Approval requires known active taxonomy terms';
  end if;

  insert into public.events (
    title, description, event_type, event_types, event_date, event_time, location, address, price_type, price_amount,
    rsvp_link, city, sublocation, neighborhood, status, source_type, submitter_name, submitter_email, image_url, image_urls)
  values (
    d ->> 'title', nullif(d ->> 'description', ''), v_types[1], v_types, (d ->> 'event_date')::timestamptz,
    nullif(d ->> 'event_time', ''), nullif(d ->> 'location', ''), nullif(d ->> 'address', ''),
    nullif(d ->> 'price_type', ''), nullif(d ->> 'price_amount', '')::numeric, nullif(d ->> 'rsvp_link', ''),
    d ->> 'city',
    public.event_sublocation_resolve(d ->> 'city', d ->> 'sublocation', s.edited_data_by is not null and jsonb_exists(coalesce(s.edited_data, '{}'::jsonb), 'city') and not jsonb_exists(coalesce(s.edited_data, '{}'::jsonb), 'sublocation') and (s.edited_data ->> 'city') is distinct from (s.submitted_data ->> 'city')),
    public.event_neighborhood_resolve(d ->> 'city', d ->> 'sublocation', case when s.edited_data_by is not null and not jsonb_exists(coalesce(s.edited_data, '{}'::jsonb), 'neighborhood') and ((d ->> 'city') is distinct from (s.submitted_data ->> 'city') or (d ->> 'sublocation') is distinct from (s.submitted_data ->> 'sublocation')) then null else d ->> 'neighborhood' end, false),
    'approved', p_source_type, s.submitter_name, s.submitter_email,
    (public.event_flyers_from_payload(d))[1], public.event_flyers_from_payload(d))
  returning id into v_event_id;

  insert into public.event_taxonomy_terms (event_id, taxonomy_term_id)
  select v_event_id, term_id from unnest(ids) as selected(term_id)
  on conflict do nothing;

  -- Only the moderator-confirmed snapshot is trusted; the submitter's own
  -- entity_review (submitted_data) never creates or links anything.
  v_review := public.flyer_moderated_review(s.moderator_entity_review, s.submitted_data -> 'entity_review');
  if v_review is not null then
    v_ctx := jsonb_build_object('source_type', 'submission_approval', 'event_id', v_event_id,
                                'submission_id', s.id, 'flyer_url', nullif(d ->> 'image_url', ''));
    v_result := public.flyer_apply_entity_review(v_review, v_ctx, null, null);
    update public.events ev set
      venue_id = (v_result ->> 'venue_id')::uuid,
      organizer_id = (v_result ->> 'organizer_id')::uuid,
      entity_review = v_result -> 'review'
    where ev.id = v_event_id;
    perform public.flyer_sync_event_links(v_event_id, v_result);
  end if;

  IF p_source_type = 'user_submission' THEN
    IF auth.uid() IS NULL
       OR s.submitter_id IS DISTINCT FROM auth.uid()
       OR p_reviewer IS DISTINCT FROM s.submitter_id
    THEN
      RAISE EXCEPTION 'Self-publication must be by the submission owner' USING ERRCODE='42501';
    END IF;
    INSERT INTO private.member_publish_approval_gate(submission_id,event_id,member_id,transaction_id)
    VALUES (s.id,v_event_id,s.submitter_id,pg_current_xact_id());
  END IF;

  update public.event_submissions
     set status = 'approved', approved_event_id = v_event_id, reviewed_by = p_reviewer, reviewed_at = now()
   where id = p_submission_id;
  IF p_source_type = 'user_submission' THEN
    DELETE FROM private.member_publish_approval_gate
    WHERE submission_id=s.id AND event_id=v_event_id AND transaction_id=pg_current_xact_id();
  END IF;
  return v_event_id;
end;
$materialize$;


-- The self-publish path already returns needs_review when the materializer
-- raises, so a blocked member submission stays pending for a moderator and the
-- member sees the existing reason. The moderator path raises to the moderator.

notify pgrst, 'reload schema';

-- Internal only: callers are the two guarded RPCs.
revoke all on function public.materialize_event_submission(uuid, uuid[], text, uuid) from public, anon, authenticated;

comment on function public.materialize_event_submission(uuid, uuid[], text, uuid) is
  'Internal. Turns a submission into an approved event after the readiness gate. Called by approve_event_submission (moderators) and publish_own_event_submission (eligible submitters); never granted to clients.';
