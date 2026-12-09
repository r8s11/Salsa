begin;

-- Session 114 (tracker row 101): the confirmed roster, read from the 112
-- relationship contract, and school-owned offers attributed at their source.
-- Both reads are public, add no column to an existing projection and grant
-- nothing beyond the two public roles.

-- One confirmed-current-appointment roster, read from either side.
-- Founder, guest, former, collaborator and trainee confirmations never qualify;
-- a pending, declined or ended link never appears; an archived listing is absent.
create or replace function public.entity_roster(p_kind text, p_slug text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_id uuid;
  v_items jsonb;
begin
  if p_kind is null or p_kind not in ('school', 'instructor') then
    raise exception 'Choose a school or instructor roster.' using errcode = '22023';
  end if;
  if p_slug is null or char_length(p_slug) > 200 then
    raise exception 'Invalid slug' using errcode = '22023';
  end if;

  if p_kind = 'school' then
    select s.id into v_id from public.schools s where s.slug = p_slug and s.status = 'active';
  else
    select i.id into v_id from public.instructors i where i.slug = p_slug and i.status = 'active';
  end if;
  if v_id is null then return null; end if;

  if p_kind = 'school' then
    select coalesce(jsonb_agg(public.entity_access_public_ref('instructor', r.instructor_id) order by i.name, i.id), '[]'::jsonb)
      into v_items
      from public.school_instructor_relationships r
      join public.instructors i on i.id = r.instructor_id and i.status = 'active'
     where r.school_id = v_id
       and r.status = 'confirmed'
       and 'instructor' = any (r.roles);
  else
    select coalesce(jsonb_agg(public.entity_access_public_ref('school', r.school_id) order by s.name, s.id), '[]'::jsonb)
      into v_items
      from public.school_instructor_relationships r
      join public.schools s on s.id = r.school_id and s.status = 'active'
     where r.instructor_id = v_id
       and r.status = 'confirmed'
       and 'instructor' = any (r.roles);
  end if;

  return jsonb_build_object('kind', p_kind, 'items', coalesce(v_items, '[]'::jsonb));
end $$;

-- School classes and private offers that name this instructor by id, read live
-- from the school's own rows. An offer is attributed to the school that owns it;
-- nothing is copied into the instructor's own offers, and ending the appointment
-- or pausing the offer removes it on the next read. A free-text instructor name
-- never matches, because it has no id.
create or replace function public.instructor_school_offers(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_id uuid;
begin
  if p_slug is null or char_length(p_slug) > 200 then
    raise exception 'Invalid slug' using errcode = '22023';
  end if;
  select i.id into v_id from public.instructors i where i.slug = p_slug and i.status = 'active';
  if v_id is null then return null; end if;

  return (
    select coalesce(jsonb_agg(x.item order by x.school_name, x.kind_order, x.title, x.id), '[]'::jsonb)
    from (
      select s.name as school_name, 0 as kind_order, c.title, c.id,
        jsonb_build_object(
          'id', c.id,
          'kind', 'class',
          'title', c.title,
          'school', jsonb_build_object('name', s.name, 'slug', s.slug),
          'weekday', c.weekday,
          'start_time', to_char(c.start_time, 'HH24:MI'),
          'duration_minutes', c.duration_minutes,
          'price_cents', c.drop_in_cents
        ) as item
      from public.school_classes c
      join public.schools s on s.id = c.school_id and s.status = 'active'
      where c.instructor_id = v_id
        and c.status = 'active'
        and public.school_instructor_is_current_appointment(c.school_id, v_id)
      union all
      select s.name, 1, o.title, o.id,
        jsonb_build_object(
          'id', o.id,
          'kind', 'private',
          'title', o.title,
          'school', jsonb_build_object('name', s.name, 'slug', s.slug),
          'duration_minutes', o.duration_minutes,
          'price_cents', o.price_cents
        )
      from public.school_private_offers o
      join public.schools s on s.id = o.school_id and s.status = 'active'
      where o.instructor_id = v_id
        and o.status = 'active'
        and public.school_instructor_is_current_appointment(o.school_id, v_id)
    ) x
  );
end $$;

revoke all on function public.entity_roster(text, text),
  public.instructor_school_offers(text) from public, anon, authenticated;
grant execute on function public.entity_roster(text, text),
  public.instructor_school_offers(text) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
