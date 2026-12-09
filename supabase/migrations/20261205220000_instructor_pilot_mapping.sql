-- Session 135: rehearse the in-place pilot mapping for one existing instructor.
--
-- * Read-only. No table, no writer, no anon/authenticated grant: a live run
--   applies the approved diff through the existing account-scoped saves as the
--   service role, after the owner sees this output.
-- * The mapping is the owner-supplied Phase 14 fact set. It only fills empty
--   fields and adds missing rows. Text that already exists is returned as a
--   conflict with both values and is never overwritten.
-- * Refuses unless exactly one active listing matches the audited UUID and slug,
--   so a mismatch or a missing row changes nothing and creates nothing.
-- * Never invents an exact dancing/teaching duration, a price, a language, a
--   certification, an affiliation or an intake permission. "More than ten years"
--   and occasional teaching assistance stay prose: the schema cannot prove them.

begin;

create or replace function public.instructor_pilot_mapping(p_instructor_id uuid, p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.instructors%rowtype;
  v_matches integer;
  v_intro text; v_bio text; v_philosophy text;
  v_years_dancing smallint; v_years_teaching smallint;
  v_levels text[]; v_metro text;
  v_field text; v_desired text; v_stored text;
  v_terms jsonb; v_term jsonb;
  v_current_styles text[];
  v_desired_training jsonb;
  v_current_training jsonb;
  v_service text; v_audience text; v_delivery text;
  v_changes jsonb := '[]'::jsonb;
  v_conflicts jsonb := '[]'::jsonb;
  v_preserved jsonb;
begin
  if p_instructor_id is null or p_slug is null or btrim(p_slug) = '' or char_length(p_slug) > 200 then
    return jsonb_build_object('status', 'refused',
      'reason', 'A UUID and slug are required; nothing was read.',
      'changes', '[]'::jsonb, 'conflicts', '[]'::jsonb);
  end if;

  select count(*) into v_matches
    from public.instructors i where i.id = p_instructor_id and i.slug = p_slug;
  if v_matches <> 1 then
    return jsonb_build_object('status', 'refused',
      'reason', 'Expected exactly one existing listing with that UUID and slug; nothing was read.',
      'changes', '[]'::jsonb, 'conflicts', '[]'::jsonb);
  end if;

  select * into v_row from public.instructors where id = p_instructor_id;
  if v_row.status <> 'active' then
    return jsonb_build_object('status', 'refused',
      'reason', 'The listing is not active; nothing was read.',
      'changes', '[]'::jsonb, 'conflicts', '[]'::jsonb);
  end if;

  select introduction, biography, philosophy, years_dancing, years_teaching, levels, primary_metro_slug
    into v_intro, v_bio, v_philosophy, v_years_dancing, v_years_teaching, v_levels, v_metro
    from public.instructor_profiles where instructor_id = p_instructor_id;

  -- The taxonomy carries Salsa and Bachata only. On1, On2 and Dominican bachata
  -- have no term, so they stay in the biography and are reported as not stored.
  select coalesce(jsonb_agg(jsonb_build_object('slug', t.slug, 'name', t.name, 'term_id', t.id)
             order by t.display_order), '[]'::jsonb)
    into v_terms
    from public.taxonomy_terms t
   where t.category = 'dance_style' and t.status = 'active' and t.slug in ('salsa', 'bachata');
  if jsonb_array_length(v_terms) <> 2 then
    return jsonb_build_object('status', 'refused',
      'reason', 'The salsa and bachata style terms are missing; nothing was read.',
      'changes', '[]'::jsonb, 'conflicts', '[]'::jsonb);
  end if;

  -- Prose the schema cannot express as structured facts.
  foreach v_field in array array['introduction', 'biography', 'philosophy'] loop
    v_desired := case v_field
      when 'introduction' then 'Salsa and bachata instructor in New York City.'
      when 'biography' then 'I have been dancing for more than ten years. My first steps were on an Army base in Kuwait; later I trained in Boston with Salsa y Control and Muévelo. I teach Salsa On1, Salsa On2 and Dominican bachata. I work with beginners on basics and fundamentals, and I occasionally assist other teachers with their classes.'
      else 'Enjoy the process and have fun. Do not chase perfection; connect the body with the music.'
    end;
    v_stored := case v_field when 'introduction' then v_intro when 'biography' then v_bio else v_philosophy end;
    if v_stored is null or btrim(v_stored) = '' then
      v_changes := v_changes || jsonb_build_array(jsonb_build_object(
        'group', 'basics', 'field', v_field, 'current', v_stored, 'desired', v_desired));
    elsif v_stored <> v_desired then
      v_conflicts := v_conflicts || jsonb_build_array(jsonb_build_object(
        'group', 'basics', 'field', v_field, 'current', v_stored, 'desired', v_desired,
        'note', 'The listing already has this text. Show both to the owner; never overwrite.'));
    end if;
  end loop;

  if v_years_dancing is not null then
    v_conflicts := v_conflicts || jsonb_build_array(jsonb_build_object(
      'group', 'basics', 'field', 'years_dancing', 'current', v_years_dancing, 'desired', null,
      'note', 'The mapping keeps "more than ten years" as a lower bound in prose, never an exact number.'));
  end if;
  if v_years_teaching is not null then
    v_conflicts := v_conflicts || jsonb_build_array(jsonb_build_object(
      'group', 'basics', 'field', 'years_teaching', 'current', v_years_teaching, 'desired', null,
      'note', 'Occasional teaching assistance stays prose, not a measured tenure.'));
  end if;

  if coalesce(v_levels, '{}'::text[]) = '{}'::text[] then
    v_changes := v_changes || jsonb_build_array(jsonb_build_object(
      'group', 'levels', 'field', 'levels', 'current', '[]'::jsonb,
      'desired', jsonb_build_array('beginner')));
  elsif v_levels <> array['beginner']::text[] then
    v_conflicts := v_conflicts || jsonb_build_array(jsonb_build_object(
      'group', 'levels', 'field', 'levels', 'current', to_jsonb(v_levels),
      'desired', jsonb_build_array('beginner'),
      'note', 'The listing already lists other levels. Show both to the owner; never overwrite.'));
  end if;

  if v_metro is null then
    v_changes := v_changes || jsonb_build_array(jsonb_build_object(
      'group', 'metro', 'field', 'primary_metro_slug', 'current', null, 'desired', 'new-york-city'));
  elsif v_metro <> 'new-york-city' then
    v_conflicts := v_conflicts || jsonb_build_array(jsonb_build_object(
      'group', 'metro', 'field', 'primary_metro_slug', 'current', v_metro, 'desired', 'new-york-city',
      'note', 'The listing already names another city. Show both to the owner; never overwrite.'));
  end if;

  select coalesce(array_agg(t.slug order by t.slug), '{}'::text[]) into v_current_styles
    from public.instructor_profile_styles s
    join public.taxonomy_terms t on t.id = s.term_id
   where s.instructor_id = p_instructor_id and t.status = 'active';
  for v_term in select value from jsonb_array_elements(v_terms) loop
    if not (v_term ->> 'slug') = any (v_current_styles) then
      v_changes := v_changes || jsonb_build_array(jsonb_build_object(
        'group', 'styles', 'field', 'style', 'slug', v_term ->> 'slug',
        'name', v_term ->> 'name', 'term_id', v_term ->> 'term_id', 'current', null, 'desired', v_term));
    end if;
  end loop;

  v_desired_training := jsonb_build_array(
    jsonb_build_object('kind', 'training', 'title', 'Started dancing', 'source', 'U.S. Army base, Kuwait'),
    jsonb_build_object('kind', 'training', 'title', 'Training', 'source', 'Salsa y Control, Boston'),
    jsonb_build_object('kind', 'training', 'title', 'Training', 'source', 'Muévelo, Boston'));
  select coalesce(jsonb_agg(jsonb_build_object('kind', e.kind, 'title', e.title, 'source', e.source)
           order by e.position), '[]'::jsonb)
    into v_current_training
    from public.instructor_training_entries e where e.instructor_id = p_instructor_id;
  for v_term in select value from jsonb_array_elements(v_desired_training) loop
    if not exists (
      select 1 from public.instructor_training_entries e
       where e.instructor_id = p_instructor_id
         and e.kind = v_term ->> 'kind'
         and e.title = v_term ->> 'title'
         and coalesce(e.source, '') = coalesce(v_term ->> 'source', '')) then
      v_changes := v_changes || jsonb_build_array(jsonb_build_object(
        'group', 'training', 'field', 'entry', 'current', null, 'desired', v_term));
    end if;
  end loop;

  -- Five owner-named services, no price: unknown price is absent, never 0.
  for v_service, v_audience, v_delivery in
    select * from (values
      ('private_lesson', 'private', 'in_person'),
      ('group_class', 'group', 'in_person'),
      ('workshop', 'group', 'in_person'),
      ('corporate_event', 'group', 'either'),
      ('wedding_preparation', 'private', 'either')) as v(service, audience, delivery)
  loop
    if not exists (select 1 from public.instructor_offers o
                    where o.instructor_id = p_instructor_id and o.service = v_service) then
      v_changes := v_changes || jsonb_build_array(jsonb_build_object(
        'group', 'offers', 'field', 'service', 'service', v_service, 'current', null,
        'desired', jsonb_build_object('service', v_service, 'audience', v_audience,
          'delivery', v_delivery, 'price_cents', null, 'price_currency', null, 'price_unit', null)));
    end if;
  end loop;

  v_preserved := jsonb_build_object(
    'image_url', v_row.image_url is not null,
    'controller_user_id', v_row.controller_user_id is not null,
    'active_members', (select count(*) from public.entity_members m
       where m.entity_kind = 'instructor' and m.entity_id = p_instructor_id and m.status = 'active'),
    'instructor_credit_rows', (select count(*) from public.event_instructors c where c.instructor_id = p_instructor_id),
    'artist_link', exists (select 1 from public.artists a where a.instructor_id = p_instructor_id),
    'organization', v_row.organization,
    'city', v_row.city,
    'state_region', v_row.state_region,
    'country', v_row.country,
    'website', v_row.website,
    'instagram', v_row.instagram,
    'intake', public.instructor_intake_effective(p_instructor_id),
    'styles_not_in_mapping', to_jsonb(coalesce((
      select array_agg(slug order by slug) from unnest(v_current_styles) slug
       where slug not in ('salsa', 'bachata')), '{}'::text[])),
    'training_not_in_mapping', coalesce((
      select jsonb_agg(entry order by entry ->> 'title')
        from jsonb_array_elements(v_current_training) entry
       where entry not in (select value from jsonb_array_elements(v_desired_training))), '[]'::jsonb),
    'offers_with_price', (select count(*) from public.instructor_offers o
       where o.instructor_id = p_instructor_id and o.price_cents is not null));

  return jsonb_build_object(
    'status', case
      when jsonb_array_length(v_conflicts) > 0 then 'conflict'
      when jsonb_array_length(v_changes) > 0 then 'ready'
      else 'unchanged' end,
    'instructor', jsonb_build_object('id', v_row.id, 'slug', v_row.slug, 'name', v_row.name),
    'mapping', jsonb_build_object(
      'styles', v_terms,
      'levels', jsonb_build_array('beginner'),
      'primary_metro_slug', 'new-york-city',
      'training', v_desired_training,
      'offers', jsonb_build_array('private_lesson', 'group_class', 'workshop',
        'corporate_event', 'wedding_preparation'),
      'years_dancing', null,
      'years_teaching', null,
      'not_stored', jsonb_build_object(
        'booking_preference', 'SalsaSegura',
        'style_substyles', jsonb_build_array('Salsa On1', 'Salsa On2', 'Dominican bachata'),
        'dancing_duration', 'More than ten years, a lower bound in prose.',
        'teaching_assistance', 'Occasional; described in prose, not measured.')),
    -- What the row stores now, so a writer merges instead of replacing a group.
    'current', jsonb_build_object(
      'training', v_current_training,
      'style_ids', coalesce((select jsonb_agg(s.term_id order by s.term_id)
         from public.instructor_profile_styles s where s.instructor_id = p_instructor_id), '[]'::jsonb),
      'styles', to_jsonb(v_current_styles),
      'offers', coalesce((select jsonb_agg(o.service order by o.service)
         from public.instructor_offers o where o.instructor_id = p_instructor_id), '[]'::jsonb)),
    'changes', v_changes,
    'conflicts', v_conflicts,
    'preserved', v_preserved);
end $$;

revoke all on function public.instructor_pilot_mapping(uuid, text) from public, anon, authenticated;
grant execute on function public.instructor_pilot_mapping(uuid, text) to service_role;

notify pgrst, 'reload schema';

commit;
