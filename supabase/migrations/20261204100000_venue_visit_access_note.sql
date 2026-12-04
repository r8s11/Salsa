begin;

alter table public.venues
  add column visit_access_note text
  constraint venues_visit_access_note_length_check check (char_length(visit_access_note) <= 600);

-- Patch the live RPCs without replacing unrelated listing branches or their grants.
create function pg_temp.venue_access_patch(fn regprocedure, needle text, replacement text)
returns void language plpgsql as $$
declare definition text := pg_get_functiondef(fn);
begin
  if length(definition) - length(replace(definition, needle, '')) <> length(needle) then
    raise exception 'Unexpected definition of %: %', fn, needle;
  end if;
  execute replace(definition, needle, replacement);
end $$;

select pg_temp.venue_access_patch('public.entity_profile_save(text,uuid,jsonb)',
  'v_key text;', 'v_key text; v_visit_access_note text;');

select pg_temp.venue_access_patch('public.entity_profile_save(text,uuid,jsonb)',
  $$when 'venue' then array['description', 'image_url',$$,
  $$when 'venue' then array['description', 'image_url', 'visit_access_note',$$);

select pg_temp.venue_access_patch('public.entity_profile_save(text,uuid,jsonb)',
  '    update public.venues set',
  $$    if p_payload ? 'visit_access_note' then
      if jsonb_typeof(p_payload->'visit_access_note') not in ('string', 'null') then
        raise exception 'Visit and access note must be plain text.' using errcode = '22023';
      end if;
      v_visit_access_note := nullif(regexp_replace(p_payload->>'visit_access_note', '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
      if char_length(v_visit_access_note) > 600 then
        raise exception 'Visit and access note must be 600 characters or fewer.' using errcode = '22023';
      end if;
    end if;
    update public.venues set
      visit_access_note = case when p_payload ? 'visit_access_note' then v_visit_access_note else visit_access_note end,$$);

select pg_temp.venue_access_patch('public.entity_workspace(text,uuid)',
  $$'description', v.description, 'image_url', v.image_url)$$,
  $$'description', v.description, 'image_url', v.image_url, 'visit_access_note', v.visit_access_note)$$);

-- Keep the note out of directory cards, related references and flyer lookups.
select pg_temp.venue_access_patch('public.public_entity_detail(text,text)',
  $$return jsonb_build_object('entity',v_ref,'upcoming',v_up,'past',v_past,'related',v_related)$$,
  $$return jsonb_build_object('entity',v_ref,'upcoming',v_up,'past',v_past,'related',v_related)
    || case when p_kind = 'venue' then jsonb_build_object('venue_visit_access_note',
      (select v.visit_access_note from public.venues v where v.id = v_id and v.status = 'active')) else '{}'::jsonb end$$);

commit;
