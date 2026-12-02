begin;

create function pg_temp.dj_patch(fn regprocedure, needle text, replacement text) returns void language plpgsql as $$
declare src text := pg_get_functiondef(fn);
begin
  if (length(src) - length(replace(src, needle, ''))) / length(needle) <> 1 then
    raise exception 'Unexpected definition of %: %', fn, needle;
  end if;
  execute replace(src, needle, replacement);
end $$;

create function public.dj_profile_details_valid(p jsonb) returns boolean
language plpgsql immutable set search_path = public, pg_temp as $$
declare record_data jsonb;
begin
  if coalesce(jsonb_typeof(p->'currently_listening') not in ('string', 'null'), false)
     or length(p->>'currently_listening') > 80
     or coalesce(jsonb_typeof(p->'musical_mood') not in ('string', 'null'), false)
     or length(p->>'musical_mood') > 40
     or coalesce(jsonb_typeof(p->'show_visit_counter') <> 'boolean', false) then
    return false;
  end if;
  if not (p ? 'favorite_records') then return true; end if;
  if jsonb_typeof(p->'favorite_records') <> 'array' then return false; end if;
  if jsonb_array_length(p->'favorite_records') > 10 then return false; end if;
  for record_data in select value from jsonb_array_elements(p->'favorite_records') loop
    if jsonb_typeof(record_data) <> 'object' then return false; end if;
    if record_data - array['title', 'artist', 'url'] <> '{}'::jsonb
       or jsonb_typeof(record_data->'title') is distinct from 'string'
       or jsonb_typeof(record_data->'artist') is distinct from 'string'
       or length(btrim(record_data->>'title')) < 1 or length(record_data->>'title') > 80
       or length(btrim(record_data->>'artist')) < 1 or length(record_data->>'artist') > 80
       or (record_data ? 'url' and record_data->'url' <> 'null'::jsonb and (
         jsonb_typeof(record_data->'url') <> 'string'
         or length(record_data->>'url') > 2048
         or record_data->>'url' !~* '^https://[[:alnum:]][[:alnum:].-]*(:[0-9]+)?([/?#][^[:space:][:cntrl:]]*)?$'
         or strpos(record_data->>'url', chr(92)) > 0
       )) then
      return false;
    end if;
  end loop;
  return true;
end $$;

alter table public.djs drop constraint djs_presentation_check;
alter table public.djs add constraint djs_presentation_check check (
  jsonb_typeof(presentation) = 'object' and
  presentation - array['display_name','personal_status','booking_email','theme','accent','pattern','panel_header','image_position','cover_position',
    'currently_listening','musical_mood','favorite_records','show_visit_counter'] = '{}'::jsonb and
  length(presentation->>'display_name') <= 100 and length(presentation->>'personal_status') <= 140 and
  length(presentation->>'booking_email') <= 254 and
  (presentation->>'booking_email') ~ '^[A-Za-z0-9._%+''-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}$' and
  (presentation->>'theme') in ('original','underground','classic-vinyl','neon-nights','golden-era') and
  (presentation->>'accent') in ('preset','berry','teal','gold') and
  (presentation->>'pattern') in ('preset','plain','dots','grooves') and
  (presentation->>'panel_header') in ('preset','solid','stripe') and
  public.dj_image_position_is_valid(presentation->>'image_position') and
  public.dj_image_position_is_valid(presentation->>'cover_position')
);
alter table public.djs add constraint djs_profile_details_check check (public.dj_profile_details_valid(presentation));

select pg_temp.dj_patch('public.entity_profile_save(text,uuid,jsonb)',
  $$'top_friends','image_position','cover_position']$$,
  $$'top_friends','image_position','cover_position','currently_listening','musical_mood','favorite_records','show_visit_counter']$$);
select pg_temp.dj_patch('public.entity_profile_save(text,uuid,jsonb)',
  'perform public.dj_profile_payload_check(p_payload);', $body$
    perform public.dj_profile_payload_check(p_payload);
    if not public.dj_profile_details_valid(p_payload) then
      raise exception 'Check the listening and mood limits, favorite record titles, artists and HTTPS links, and the visit counter setting.' using errcode = '22023';
    end if;$body$);
select pg_temp.dj_patch('public.entity_profile_save(text,uuid,jsonb)',
  $$'panel_header','image_position','cover_position'])), '{}'::jsonb)),$$,
  $$'panel_header','image_position','cover_position','currently_listening','musical_mood'])), '{}'::jsonb)
      || coalesce((select jsonb_object_agg(key,value) from jsonb_each(p_payload) where key in ('favorite_records','show_visit_counter')), '{}'::jsonb)),$$);

-- Only a claim belonging to the current owner can supply their public date.
-- The badge thresholds top out at 100; stop reading links after that.
select pg_temp.dj_patch('public.dj_public_profile(uuid)', $$'tagline', d.tagline,$$, $body$
    'tagline', d.tagline,
    'show_visit_counter', coalesce(d.presentation->'show_visit_counter', 'false'::jsonb),
    'member_since', (select (c.reviewed_at at time zone 'UTC')::date from public.entity_claims c
      where c.entity_kind = 'dj' and c.entity_id = d.id and c.user_id = public.dj_owner_id(d.id)
        and c.status = 'approved' and c.reviewed_at is not null
      order by c.reviewed_at desc limit 1),
    'past_nights_count', (select count(*) from (
      select 1 from public.event_djs link join public.events e on e.id = link.event_id
      where link.dj_id = d.id and e.status = 'approved' and e.event_date < now()
      limit 100
    ) past),$body$);

notify pgrst, 'reload schema';
commit;
