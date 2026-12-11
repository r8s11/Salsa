-- Private Scene Board foundation. No metro is enabled by this migration.
begin;

create table public.scene_pilot_metros (
  metro text primary key references public.metros(slug) on update cascade on delete cascade
);
create table public.scene_labels (
  author_id uuid primary key references public.profiles(id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 60)
);
create table public.scene_threads (
  id uuid primary key default gen_random_uuid(),
  metro text not null references public.metros(slug) on update cascade,
  author_id uuid not null references public.scene_labels(author_id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  body text not null check (char_length(btrim(body)) between 1 and 10000),
  created_at timestamptz not null default now()
);
create index scene_threads_metro_created_idx on public.scene_threads(metro, created_at desc, id);
create table public.scene_replies (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.scene_threads(id) on delete cascade,
  author_id uuid not null references public.scene_labels(author_id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 10000),
  created_at timestamptz not null default now()
);
create index scene_replies_thread_created_idx on public.scene_replies(thread_id, created_at, id);

alter table public.scene_pilot_metros enable row level security;
alter table public.scene_labels enable row level security;
alter table public.scene_threads enable row level security;
alter table public.scene_replies enable row level security;
revoke all on public.scene_pilot_metros, public.scene_labels, public.scene_threads, public.scene_replies from public, anon, authenticated;

-- Read current account rows, never claims or public profile/directory settings.
create function public.scene_require_member() returns void
language plpgsql security definer set search_path = pg_catalog, public, auth as $$
begin
  if not exists (
    select 1 from public.profiles p join auth.users u on u.id = p.id
    where p.id = auth.uid() and p.status = 'active'
      and u.email_confirmed_at is not null and u.deleted_at is null
      and not coalesce(u.is_anonymous, false)
      and (u.banned_until is null or u.banned_until <= clock_timestamp())
  ) then
    raise exception 'Scene access denied' using errcode = '42501';
  end if;
end $$;
create function public.scene_require_metro(p_metro text) returns void
language plpgsql security definer set search_path = pg_catalog, public, auth as $$
begin
  perform public.scene_require_member();
  if not exists (select 1 from public.scene_pilot_metros enabled
                 join public.metros m on m.slug = enabled.metro
                 where m.slug = p_metro and m.status = 'active') then
    raise exception 'Scene access denied' using errcode = '42501';
  end if;
end $$;
revoke all on function public.scene_require_member(), public.scene_require_metro(text) from public, anon, authenticated;

create function public.scene_metros() returns table(slug text, name text)
language plpgsql security definer set search_path = pg_catalog, public, auth as $$
begin
  perform public.scene_require_member();
  return query select m.slug, m.name from public.metros m
    join public.scene_pilot_metros enabled on enabled.metro = m.slug
    where m.status = 'active' order by m.name, m.slug;
end $$;
create function public.scene_get_label() returns text
language plpgsql security definer set search_path = pg_catalog, public, auth as $$
begin
  perform public.scene_require_member();
  return (select l.label from public.scene_labels l where l.author_id = auth.uid());
end $$;
create function public.scene_set_label(p_label text) returns text
language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare v_label text := btrim(p_label);
begin
  perform public.scene_require_member();
  if v_label is null or char_length(v_label) not between 1 and 60 then
    raise exception 'Invalid board label' using errcode = '22023';
  end if;
  insert into public.scene_labels(author_id, label) values (auth.uid(), v_label)
    on conflict (author_id) do update set label = excluded.label;
  return v_label;
end $$;

create function public.scene_list_threads(p_metro text)
returns table(id uuid, metro text, title text, body text, author_label text, created_at timestamptz)
language plpgsql security definer set search_path = pg_catalog, public, auth as $$
begin
  perform public.scene_require_metro(p_metro);
  return query select t.id, t.metro, t.title, t.body, l.label, t.created_at
    from public.scene_threads t join public.scene_labels l on l.author_id = t.author_id
    where t.metro = p_metro order by t.created_at desc, t.id;
end $$;
create function public.scene_get_thread(p_metro text, p_thread_id text)
returns table(id uuid, metro text, title text, body text, author_label text, created_at timestamptz)
language plpgsql security definer set search_path = pg_catalog, public, auth as $$
begin
  perform public.scene_require_metro(p_metro);
  return query select t.id, t.metro, t.title, t.body, l.label, t.created_at
    from public.scene_threads t join public.scene_labels l on l.author_id = t.author_id
    where t.metro = p_metro and t.id::text = p_thread_id;
end $$;
create function public.scene_list_replies(p_metro text, p_thread_id text)
returns table(id uuid, body text, author_label text, created_at timestamptz)
language plpgsql security definer set search_path = pg_catalog, public, auth as $$
begin
  perform public.scene_require_metro(p_metro);
  return query select r.id, r.body, l.label, r.created_at
    from public.scene_replies r join public.scene_threads t on t.id = r.thread_id
    join public.scene_labels l on l.author_id = r.author_id
    where t.metro = p_metro and t.id::text = p_thread_id order by r.created_at, r.id;
end $$;
create function public.scene_search_threads(p_metro text, p_query text)
returns table(id uuid, metro text, title text, body text, author_label text, created_at timestamptz)
language plpgsql security definer set search_path = pg_catalog, public, auth as $$
begin
  perform public.scene_require_metro(p_metro);
  return query select t.id, t.metro, t.title, t.body, l.label, t.created_at
    from public.scene_threads t join public.scene_labels l on l.author_id = t.author_id
    where t.metro = p_metro and p_query is not null and btrim(p_query) <> ''
      and (strpos(lower(t.title), lower(btrim(p_query))) > 0 or strpos(lower(t.body), lower(btrim(p_query))) > 0)
    order by t.created_at desc, t.id;
end $$;
create function public.scene_create_thread(p_metro text, p_title text, p_body text) returns uuid
language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare v_id uuid;
begin
  perform public.scene_require_metro(p_metro);
  if not exists (select 1 from public.scene_labels l where l.author_id = auth.uid()) then
    raise exception 'Board label required' using errcode = '22023';
  end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 160 or
     p_body is null or char_length(btrim(p_body)) not between 1 and 10000 then
    raise exception 'Invalid thread' using errcode = '22023';
  end if;
  insert into public.scene_threads(metro, author_id, title, body)
    values (p_metro, auth.uid(), btrim(p_title), btrim(p_body)) returning id into v_id;
  return v_id;
end $$;
create function public.scene_create_reply(p_metro text, p_thread_id text, p_body text) returns uuid
language plpgsql security definer set search_path = pg_catalog, public, auth as $$
declare v_thread uuid; v_id uuid;
begin
  perform public.scene_require_metro(p_metro);
  select t.id into v_thread from public.scene_threads t where t.metro = p_metro and t.id::text = p_thread_id;
  if v_thread is null then raise exception 'Scene access denied' using errcode = '42501'; end if;
  if not exists (select 1 from public.scene_labels l where l.author_id = auth.uid()) then
    raise exception 'Board label required' using errcode = '22023';
  end if;
  if p_body is null or char_length(btrim(p_body)) not between 1 and 10000 then
    raise exception 'Invalid reply' using errcode = '22023';
  end if;
  insert into public.scene_replies(thread_id, author_id, body)
    values (v_thread, auth.uid(), btrim(p_body)) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.scene_metros(), public.scene_get_label(), public.scene_set_label(text),
  public.scene_list_threads(text), public.scene_get_thread(text,text), public.scene_list_replies(text,text),
  public.scene_search_threads(text,text), public.scene_create_thread(text,text,text), public.scene_create_reply(text,text,text)
  from public, anon, authenticated;
grant execute on function public.scene_metros(), public.scene_get_label(), public.scene_set_label(text),
  public.scene_list_threads(text), public.scene_get_thread(text,text), public.scene_list_replies(text,text),
  public.scene_search_threads(text,text), public.scene_create_thread(text,text,text), public.scene_create_reply(text,text,text)
  to authenticated;
notify pgrst, 'reload schema';
commit;
