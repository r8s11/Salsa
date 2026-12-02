begin;

create function pg_temp.dj_patch(fn regprocedure, needle text, replacement text) returns void language plpgsql as $$
declare src text := pg_get_functiondef(fn);
begin
  if (length(src)-length(replace(src,needle,'')))/length(needle) <> 1 then
    raise exception 'Unexpected definition of %', fn;
  end if;
  execute replace(src,needle,replacement);
end $$;

select pg_temp.dj_patch('public.public_dj_guestbook(text,integer,integer)'::regprocedure,
  $old$'id', q.id, 'body', q.body, 'created_at', q.created_at, 'edited_at', q.edited_at,$old$,
  $new$'id', q.id, 'body', q.body, 'created_at', q.created_at, 'edited_at', q.edited_at, 'mine', q.mine,$new$);
select pg_temp.dj_patch('public.public_dj_guestbook(text,integer,integer)'::regprocedure,
  $old$select c.id, c.body, c.created_at, c.edited_at, x.ref$old$,
  $new$select c.id, c.body, c.created_at, c.edited_at, x.ref, coalesce(c.author_id = auth.uid(), false) as mine$new$);

-- A blocked sender receives the same response as an accepted comment.
select pg_temp.dj_patch('public.dj_guestbook_post(uuid,text)'::regprocedure,
  $old$return jsonb_build_object('status', 'received', 'stored', false);$old$,
  $new$return jsonb_build_object('status', 'received', 'comment_status', case when d.guestbook_requires_approval then 'pending' else 'visible' end);$new$);
select pg_temp.dj_patch('public.dj_guestbook_post(uuid,text)'::regprocedure,
  $old$return jsonb_build_object('status', 'received', 'stored', true, 'comment_id', v_id, 'comment_status', v_status);$old$,
  $new$return jsonb_build_object('status', 'received', 'comment_status', v_status);$new$);

notify pgrst, 'reload schema';
commit;
