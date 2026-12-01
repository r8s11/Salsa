-- DJ owners choose which part of the portrait and the cover stays in frame.
-- Stored as CSS object-position values ("x% y%", whole percents) in djs.presentation,
-- which dj_public_profile and entity_workspace already return; only the owner saves them.
begin;

create function pg_temp.dj_patch(fn regprocedure, needle text, replacement text) returns void language plpgsql as $$
declare src text := pg_get_functiondef(fn);
begin
  if (length(src)-length(replace(src,needle,'')))/length(needle) <> 1 then raise exception 'Unexpected definition of %: %', fn, needle; end if;
  execute replace(src,needle,replacement);
end $$;

create function public.dj_image_position_is_valid(p_value text) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select p_value is null or p_value ~ '^(100|[1-9]?[0-9])% (100|[1-9]?[0-9])%$'
$$;

alter table public.djs drop constraint djs_presentation_check;
alter table public.djs add constraint djs_presentation_check check (
  jsonb_typeof(presentation) = 'object' and
  presentation - array['display_name','personal_status','booking_email','theme','accent','pattern','panel_header','image_position','cover_position'] = '{}'::jsonb and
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

select pg_temp.dj_patch('public.entity_profile_save(text,uuid,jsonb)',
  $$'panel_header','top_friends']$$,
  $$'panel_header','top_friends','image_position','cover_position']$$);
select pg_temp.dj_patch('public.entity_profile_save(text,uuid,jsonb)',
  $$'panel_header']) and jsonb_typeof(value) not in ('string','null')) then
      raise exception 'Profile settings must be text.' using errcode='22023';
    end if;$$,
  $$'panel_header','image_position','cover_position']) and jsonb_typeof(value) not in ('string','null')) then
      raise exception 'Profile settings must be text.' using errcode='22023';
    end if;
    if not public.dj_image_position_is_valid(nullif(btrim(p_payload->>'image_position'),''))
       or not public.dj_image_position_is_valid(nullif(btrim(p_payload->>'cover_position'),'')) then
      raise exception 'Photo position must be two whole percentages, like 50%% 30%%.' using errcode='22023';
    end if;$$);
select pg_temp.dj_patch('public.entity_profile_save(text,uuid,jsonb)',
  $$'panel_header'])), '{}'::jsonb)),$$,
  $$'panel_header','image_position','cover_position'])), '{}'::jsonb)),$$);


notify pgrst, 'reload schema';
commit;
