begin;

-- Session 125 (row 104): three labels, three sources, no inference between them.
--   control      an active owner membership or an approved claim on the listing
--   affiliation  a confirmed current teaching appointment (session 112 contract);
--                founder, guest or former links never qualify
--   credential   a training or certification entry the instructor listed; stated,
--                never verified by Salsa Segura
-- No label grants a ranking boost, and no label is derived from another.
create or replace function public.instructor_trust_labels(p_slugs text[])
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_result jsonb;
begin
  -- An empty array has no dimensions; only a non-empty list must be one-dimensional.
  if p_slugs is null or (cardinality(p_slugs) > 0 and array_ndims(p_slugs) is distinct from 1) then
    raise exception 'Send a list of instructor slugs.' using errcode = '22023';
  end if;
  if cardinality(p_slugs) > 60 then
    raise exception 'Ask for up to 60 profiles at once.' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(p_slugs) s where s is null or char_length(s) > 200) then
    raise exception 'Send instructor slugs.' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'slug', p.slug,
      'control', case when exists (
          select 1 from public.entity_members m
           where m.entity_kind = 'instructor' and m.entity_id = p.id
             and m.member_role = 'owner' and m.status = 'active')
        or exists (
          select 1 from public.entity_claims c
           where c.entity_kind = 'instructor' and c.entity_id = p.id and c.status = 'approved')
        then jsonb_build_object(
          'state', 'owned',
          'label', 'Profile managed by its owner',
          'explanation', 'An approved owner manages this listing. That shows control of the page, not teaching qualifications.')
        end,
      'affiliation', (
        select case when count(*) > 0 then jsonb_build_object(
          'state', 'confirmed',
          'count', count(*),
          'label', 'Current school appointment',
          'explanation', 'A school and this instructor both confirmed a current teaching appointment. Founder, guest or former links do not count.')
        end
          from public.school_instructor_relationships r
         where r.instructor_id = p.id
           and r.status = 'confirmed'
           and 'instructor' = any (r.roles)),
      'credential', (
        select case when count(*) > 0 then jsonb_build_object(
          'state', 'stated',
          'count', count(*),
          'label', 'Training stated by the instructor',
          'explanation', 'The instructor listed this training or certification. Salsa Segura has not verified it.')
        end
          from public.instructor_training_entries e
         where e.instructor_id = p.id
           and e.kind in ('training', 'certification'))
    )) order by p.slug), '[]'::jsonb) into v_result
    from public.public_instructors p
   where p.slug = any (p_slugs)
     and p.slug is not null;

  return v_result;
end $$;

revoke all on function public.instructor_trust_labels(text[]) from public, anon, authenticated;
grant execute on function public.instructor_trust_labels(text[]) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
