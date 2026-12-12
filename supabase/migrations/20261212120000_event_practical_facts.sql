-- Practical facts on an event: dress code, arrival advice, accessibility,
-- and an age note. All optional, stored as free text on the event, exposed
-- through the public projection, and never inferred from a flyer.

alter table public.events
  add column if not exists dress_code text,
  add column if not exists arrival_note text,
  add column if not exists accessibility_note text,
  add column if not exists age_limit text;

comment on column public.events.dress_code is 'Optional free-text dress guidance written by the host or submitter; never inferred.';
comment on column public.events.arrival_note is 'Optional arrival advice (doors, best time to come); never inferred.';
comment on column public.events.accessibility_note is 'Optional accessibility facts recorded by the host; absent means unknown, not inaccessible.';
comment on column public.events.age_limit is 'Optional age or ID note, e.g. "21+" or "All ages"; absent means unrecorded.';

-- Rebuild the public projection with the same columns in the same order, the
-- four new ones appended at the end. Security settings are kept.
create or replace view public.public_events as
select
 event.id,event.title,event.description,event.event_type,event.event_date,event.event_time,event.location,event.address,
 event.price_type,event.price_amount,case when event.artist_id is not null and event.rsvp_enabled then null::text else event.rsvp_link end as rsvp_link,
 event.image_url,event.poster_image_url,event.status,event.source_type,
 event.city,event.host,event.recurrence,event.gallery,event.dance_styles,event.venue_id,event.organizer_id,
 event.created_at,event.updated_at,coalesce(taxonomy.terms,'[]'::jsonb) as event_taxonomy_terms,
 event.slug,event.series_id,public.public_event_entities(event.id) as public_entities,
 event.event_types,event.image_urls,event.sublocation,event.neighborhood,event.featured_at,
 event.artist_id,event.rsvp_enabled,event.rsvp_closed,event.rsvp_limit,
 event.dress_code,event.arrival_note,event.accessibility_note,event.age_limit
from public.events event
left join lateral (
 select jsonb_agg(jsonb_build_object('taxonomy_term_id',term.id,'taxonomy_terms',jsonb_build_object(
  'id',term.id,'name',term.name,'slug',term.slug,'category',term.category,'status',term.status
 )) order by term.category,term.name) as terms
 from public.event_taxonomy_terms link join public.taxonomy_terms term on term.id=link.taxonomy_term_id
 where link.event_id=event.id and term.status='active'
) taxonomy on true where event.status='approved';
alter view public.public_events set (security_invoker=false);
revoke all on public.public_events from public;
grant select on public.public_events to anon,authenticated;

-- The moderator/self-publish materializer copies the optional facts when the
-- submission recorded them, and leaves them null otherwise.
create or replace function public.materialize_event_submission(
  p_submission_id uuid,
  p_taxonomy_term_ids uuid[],
  p_source_type text,
  p_reviewer uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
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
  if s.status = 'approved' and s.approved_event_id is not null then
    return s.approved_event_id;
  end if;
  if s.status not in ('pending', 'in_review', 'needs_information') then
    raise exception 'Submission is not approvable';
  end if;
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
  if (select count(*) from public.taxonomy_terms where id = any(ids) and status = 'active') <> cardinality(ids) then
    raise exception 'Approval requires known active taxonomy terms';
  end if;

  insert into public.events (
    title, description, event_type, event_types, event_date, event_time, location, address, price_type, price_amount,
    rsvp_link, city, sublocation, neighborhood, status, source_type, submitter_name, submitter_email, image_url, image_urls,
    dress_code, arrival_note, accessibility_note, age_limit)
  values (
    d ->> 'title', nullif(d ->> 'description', ''), v_types[1], v_types, (d ->> 'event_date')::timestamptz,
    nullif(d ->> 'event_time', ''), nullif(d ->> 'location', ''), nullif(d ->> 'address', ''),
    nullif(d ->> 'price_type', ''), nullif(d ->> 'price_amount', '')::numeric, nullif(d ->> 'rsvp_link', ''),
    d ->> 'city',
    public.event_sublocation_resolve(d ->> 'city', d ->> 'sublocation', s.edited_data_by is not null and jsonb_exists(coalesce(s.edited_data, '{}'::jsonb), 'city') and not jsonb_exists(coalesce(s.edited_data, '{}'::jsonb), 'sublocation') and (s.edited_data ->> 'city') is distinct from (s.submitted_data ->> 'city')),
    public.event_neighborhood_resolve(d ->> 'city', d ->> 'sublocation', case when s.edited_data_by is not null and not jsonb_exists(coalesce(s.edited_data, '{}'::jsonb), 'neighborhood') and ((d ->> 'city') is distinct from (s.submitted_data ->> 'city') or (d ->> 'sublocation') is distinct from (s.submitted_data ->> 'sublocation')) then null else d ->> 'neighborhood' end, false),
    'approved', p_source_type, s.submitter_name, s.submitter_email,
    (public.event_flyers_from_payload(d))[1], public.event_flyers_from_payload(d),
    nullif(d ->> 'dress_code', ''), nullif(d ->> 'arrival_note', ''),
    nullif(d ->> 'accessibility_note', ''), nullif(d ->> 'age_limit', ''))
  returning id into v_event_id;

  insert into public.event_taxonomy_terms (event_id, taxonomy_term_id)
  select v_event_id, term_id from unnest(ids) as selected(term_id)
  on conflict do nothing;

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

  update public.event_submissions
     set status = 'approved', approved_event_id = v_event_id, reviewed_by = p_reviewer, reviewed_at = now()
   where id = p_submission_id;
  return v_event_id;
end;
$$;

revoke all on function public.materialize_event_submission(uuid, uuid[], text, uuid) from public, anon, authenticated;

notify pgrst, 'reload schema';
