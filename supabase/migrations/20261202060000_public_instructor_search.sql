-- Session 103: find instructors by teaching fit.
--
-- public_instructor_search is the instructor branch of the directory when a
-- student sets lesson criteria. public_entity_directory and public_instructors
-- are unchanged.
--
-- Contract
-- * Every non-null criterion is a requirement; unknown never matches.
-- * Service, style, level, private/group and format must hold on ONE offer, so
--   "group beginner + private advanced" does not match "private beginner".
-- * Level "all_levels" on an offer covers any requested level (ranked below an
--   exact level). Style matches the term or one of its child substyles.
-- * Delivery "in_person"/"virtual" also matches offers marked "either".
-- * Metro: with offer criteria, the matching offer must be in that metro (or have
--   no metro while the listing's own metro matches). Without offer criteria, the
--   listing's metro or any of its offers' metros must match.
-- * Date (+ optional time) is read in p_zone (the searched metro's zone), then
--   evaluated against weekly windows in the instructor's own zone. Date alone
--   needs a window on that local weekday. No hours or no zone never matches.
-- * Accepting: only listings whose effective intake is "open". Without it,
--   paused and closed listings stay listed.
-- * Order: fit score (style, level, location, availability) descending, then
--   lower(name), then id. No popularity, tenure, views or inquiry counts.
-- * Filters apply before limit/offset; one row per instructor.

begin;

create or replace function public.public_instructor_search(
  p_query text default null,
  p_city text default null,
  p_service text default null,
  p_style text default null,
  p_level text default null,
  p_audience text default null,
  p_delivery text default null,
  p_accepting boolean default false,
  p_date date default null,
  p_time time default null,
  p_zone text default null,
  p_limit integer default 24,
  p_offset integer default 0
)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_query text := nullif(btrim(p_query), '');
  v_city text := nullif(btrim(p_city), '');
  v_style text := nullif(btrim(p_style), '');
  v_offer_filter boolean;
  v_instant timestamptz;
begin
  if p_limit is null or p_limit not between 1 and 50 or p_offset is null or p_offset not between 0 and 10000 then
    raise exception 'Invalid page' using errcode = '22023';
  end if;
  if char_length(coalesce(v_query, '')) > 120 or char_length(coalesce(v_city, '')) > 80 or char_length(coalesce(v_style, '')) > 80 then
    raise exception 'Search text is too long' using errcode = '22023';
  end if;
  if p_service is not null and p_service not in ('private_lesson', 'group_class', 'workshop', 'corporate_event',
      'wedding_preparation', 'virtual_lesson', 'social_instruction', 'custom') then
    raise exception 'Unknown service' using errcode = '22023';
  end if;
  if p_level is not null and p_level not in ('beginner', 'intermediate', 'advanced', 'all_levels') then
    raise exception 'Unknown level' using errcode = '22023';
  end if;
  if p_audience is not null and p_audience not in ('private', 'group') then
    raise exception 'Unknown lesson type' using errcode = '22023';
  end if;
  if p_delivery is not null and p_delivery not in ('in_person', 'virtual') then
    raise exception 'Unknown format' using errcode = '22023';
  end if;
  if p_time is not null and p_date is null then
    raise exception 'Choose a date with the time' using errcode = '22023';
  end if;
  if p_time is not null and (p_zone is null or not exists (select 1 from pg_timezone_names z where z.name = p_zone)) then
    raise exception 'Unknown time zone' using errcode = '22023';
  end if;
  v_offer_filter := p_service is not null or v_style is not null or p_level is not null
    or p_audience is not null or p_delivery is not null;
  if p_time is not null then
    v_instant := (p_date + p_time) at time zone p_zone;
  end if;

  return coalesce((
    with candidates as (
      select i.*, t.time_zone,
        -- Best offer that satisfies every offer criterion (null when none is set).
        (select max(
            case when v_style is null then 0
                 when exists (select 1 from instructor_offer_styles s join taxonomy_terms tt on tt.id = s.term_id
                              where s.offer_id = o.id and tt.status = 'active' and tt.slug = v_style) then 2 else 1 end
          + case when p_level is null then 0 when p_level = any (o.levels) then 2 else 1 end
          + case when v_city is null then 0 when o.metro_slug = v_city then 2 else 1 end)
           from instructor_offers o
          where o.instructor_id = i.id
            and (p_service is null or o.service = p_service)
            and (p_audience is null or o.audience = p_audience)
            and (p_delivery is null or o.delivery = p_delivery or o.delivery = 'either')
            and (p_level is null or p_level = any (o.levels) or 'all_levels' = any (o.levels))
            and (v_style is null or exists (
                  select 1 from instructor_offer_styles s
                    join taxonomy_terms tt on tt.id = s.term_id
                    left join taxonomy_terms parent on parent.id = tt.parent_id
                   where s.offer_id = o.id and tt.status = 'active' and tt.category = 'dance_style'
                     and (tt.slug = v_style or parent.slug = v_style)))
            and (v_city is null or o.metro_slug = v_city or (o.metro_slug is null and i.metro_slug = v_city))
        ) as offer_fit
        from public_instructors i
        left join instructor_teaching t on t.instructor_id = i.id
       where (v_query is null or i.name ilike '%' || replace(replace(v_query, '%', ''), '_', '') || '%')
         and (not coalesce(p_accepting, false) or public.instructor_intake_effective(i.id) = 'open')
    ),
    matched as (
      select c.*,
        coalesce(c.offer_fit, 0)
        + case when v_offer_filter or v_city is null then 0 when c.metro_slug = v_city then 2 else 1 end as fit
        from candidates c
       where (not v_offer_filter or c.offer_fit is not null)
         and (v_offer_filter or v_city is null or c.metro_slug = v_city
              or exists (select 1 from instructor_offers o where o.instructor_id = c.id and o.metro_slug = v_city))
         and (p_date is null or (c.time_zone is not null and exists (
              select 1 from instructor_hours h
               where h.instructor_id = c.id
                 and case when p_time is null
                       then h.weekday = extract(isodow from p_date)
                       else h.weekday = extract(isodow from (v_instant at time zone c.time_zone))
                        and (v_instant at time zone c.time_zone)::time >= h.starts_at
                        and (v_instant at time zone c.time_zone)::time < h.ends_at
                     end)))
    )
    select jsonb_agg(jsonb_build_object(
        'kind', m.kind, 'id', m.id, 'name', m.name, 'slug', m.slug, 'description', m.description,
        'image_url', m.image_url, 'city', m.city, 'state_region', m.state_region, 'country', m.country,
        'address', m.address, 'website', m.website, 'instagram', m.instagram, 'metro_slug', m.metro_slug,
        'intake', public.instructor_intake_effective(m.id))
      order by m.fit desc, lower(m.name), m.id)
      from (select * from matched order by fit desc, lower(name), id limit p_limit offset p_offset) m
  ), '[]'::jsonb);
end $$;

revoke all on function public.public_instructor_search(text, text, text, text, text, text, text, boolean, date, time, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.public_instructor_search(text, text, text, text, text, text, text, boolean, date, time, text, integer, integer)
  to anon, authenticated;

notify pgrst, 'reload schema';
commit;
