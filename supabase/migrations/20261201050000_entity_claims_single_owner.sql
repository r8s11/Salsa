-- A listing with an approved owner is no longer claimable.
--
-- entity_has_owner tells public pages to hide the claim prompt. It returns only a boolean,
-- the same fact the DJ profile already publishes as "claimed". entity_claim_submit refuses
-- new claims on an owned listing; the owner adds teammates from the workspace instead.
begin;

create function public.entity_has_owner(p_kind text, p_id uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.entity_members m
     where m.entity_kind = p_kind and m.entity_id = p_id and m.member_role = 'owner' and m.status = 'active'
       and public.account_is_active(m.user_id)
  )
$$;

revoke all on function public.entity_has_owner(text, uuid) from public, anon, authenticated;
grant execute on function public.entity_has_owner(text, uuid) to anon, authenticated;

create function pg_temp.claim_patch(fn regprocedure, needle text, replacement text) returns void language plpgsql as $$
declare src text := pg_get_functiondef(fn);
begin
  if (length(src)-length(replace(src,needle,'')))/length(needle) <> 1 then raise exception 'Unexpected definition of %: %', fn, needle; end if;
  execute replace(src,needle,replacement);
end $$;

-- The member check runs first, so an owner still sees "You already manage this listing."
select pg_temp.claim_patch('public.entity_claim_submit(text,uuid,text,text)', '  if exists (
    select 1 from public.entity_claims', $body$  if public.entity_has_owner(p_kind, p_id) then
    raise exception 'This listing already has an owner.' using errcode = '23505';
  end if;
  if exists (
    select 1 from public.entity_claims$body$);

commit;
