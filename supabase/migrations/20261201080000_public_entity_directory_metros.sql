-- Discover narrows its city list to cities that have the chosen type. The client used
-- to send one public_entity_directory probe per metro; this answers the same question
-- in one call. Each slug runs the exact single-row directory probe, so the result
-- matches the per-metro behaviour, including events linked through entity_access_events.
create or replace function public.public_entity_directory_metros(p_kind text, p_cities text[])
returns text[] language plpgsql stable security definer
set search_path = public, pg_temp as $$
begin
  if p_kind is null or p_cities is null then return '{}'::text[]; end if;
  if cardinality(p_cities) > 100 then
    raise exception 'too many cities' using errcode = '22023';
  end if;
  return coalesce((
    select array_agg(city order by ord)
    from unnest(p_cities) with ordinality as given(city, ord)
    where city is not null
      and jsonb_array_length(public.public_entity_directory(p_kind, '', city, 1, 0)) > 0
  ), '{}'::text[]);
end $$;

revoke all on function public.public_entity_directory_metros(text, text[]) from public, anon, authenticated;
grant execute on function public.public_entity_directory_metros(text, text[]) to anon, authenticated;
