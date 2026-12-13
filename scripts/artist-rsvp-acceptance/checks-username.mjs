import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const legacy = { id: 'e21ec0cc-6576-4736-84ef-ead253b23f75' };
export function seedLegacyUsername(sql) {
  sql(`insert into auth.users(id,email) values ('${legacy.id}','legacy-db01@fixture.example');
    update public.profiles set username='AdMiN',public_profile=true,onboarding_completed_at=now() where id='${legacy.id}';`);
}

export async function verifyUsername({ sql, q, http, jwt, service }) {
  const member = () => {
    const id = randomUUID();
    sql(`insert into auth.users(id,email) values (${q(id)},${q(`${id}@fixture.example`)});`);
    return { id };
  };
  const a = member(), b = member(), c = member();
  const rpc = (name, user, args) => http(`rpc/${name}`, typeof user === 'string' ? user : user && jwt(user), args);
  const onboard = (user, name) => rpc('set_onboarding_profile', user, {
    p_username: name, p_display_name: 'Username Fixture', p_city: 'new-york-city', p_bio: 'Keep this bio',
  });
  const rename = (user, name, version) => rpc('change_member_username', user, {
    p_username: name, p_expected_version: version,
  });
  const available = async (user, name) => ok(await rpc('check_username_available', user, { p_username: name }));
  const lookup = async name => ok(await rpc('public_member_profile', null, { p_username: name }));
  const ok = response => {
    assert.ok(response.ok, JSON.stringify(response));
    return response.data;
  };
  const error = (response, code) => {
    assert.equal(response.ok, false, JSON.stringify(response));
    assert.equal(response.data.code, code, JSON.stringify(response));
  };
  const edit = async (user, name, version, result = version + 1) =>
    assert.deepEqual(ok(await rename(user, name, version)), { username: name.trim().toLowerCase(), username_version: result });

  assert.equal((await lookup('admin')).username, 'AdMiN');
  assert.equal(await available(legacy, 'admin'), true);
  assert.deepEqual(ok(await rename(legacy, 'ADMIN', 0)), { username: 'AdMiN', username_version: 0 });
  ok(await onboard(legacy, 'admin'));
  await edit(legacy, 'legacy_db01', 0);
  assert.equal((await lookup('admin')).username, 'legacy_db01');
  await edit(legacy, 'admin', 1);
  error(await onboard(a, 'AdMiN'), '22023');
  error(await onboard(a, 'a-b'), '22023');
  assert.equal(await available(a, null), false);
  assert.equal(await available(a, 'Ab'), false);
  assert.equal(await available(a, 'OrganiZer'), false);
  assert.equal(await available(a, 'Key'), false);
  ok(await onboard(a, '  Alpha_DB01  '));
  assert.equal(await available(a, 'ALPHA_DB01'), true);
  assert.equal(await available(b, 'ALPHA_DB01'), false);
  error(await onboard(b, 'ALPHA_DB01'), '23505');
  ok(await onboard(b, 'beta_db01'));
  const profile = () => sql(`select (to_jsonb(p)-'username'-'username_version'-'updated_at')::text from public.profiles p where id=${q(a.id)};`);
  sql(`update public.profiles set public_profile=true,stats_public=false where id=${q(a.id)};
    update public.profiles set stats_public=false where id=${q(b.id)};`);
  const before = profile();
  const lookupKeys = Object.keys(await lookup('alpha_db01')).sort();
  assert.deepEqual(lookupKeys, ['avatar_url','bio','city','city_name','cover_url','dance_styles','display_name','instagram','member_since','username','website']);
  assert.equal(ok(await http(`profiles?id=eq.${a.id}&select=username_version`, jwt(a)))[0].username_version, 1);
  error(await rename(a, 'events', 1), '22023');
  error(await rename(a, 'a!', 1), '22023');
  error(await rename(a, 'beta_DB01', 1), '23505');
  error(await rename(null, 'unused_db01', 1), '42501');
  error(await rename(service, 'unused_db01', 1), '42501');
  const guest = member();
  sql(`update auth.users set is_anonymous=true where id=${q(guest.id)};`);
  error(await onboard(guest, 'guest_db01'), '42501');
  error(await rename(guest, 'guest_db01', 0), '42501');
  error(await http(`profiles?id=eq.${a.id}`, jwt(a), { username: 'bypass_db01' }, 'PATCH'), '42501');
  error(await http(`profiles?id=eq.${a.id}`, jwt(a), { username_version: 0 }, 'PATCH'), '42501');
  error(await http('member_username_ownership', jwt(a)), '42501');
  error(await onboard(a, 'bypass_db01'), '22023');
  ok(await onboard(a, 'ALPHA_DB01'));
  assert.equal(profile(), before);

  const claims = await Promise.all([rename(a, 'Claim_DB01', 1), rename(b, 'claim_db01', 1)]);
  assert.equal(claims.filter(r => r.ok).length, 1);
  error(claims.find(r => !r.ok), '23505');
  const [winner, loser, previous] = claims[0].ok ? [a,b,'alpha_db01'] : [b,a,'beta_db01'];
  await edit(winner, 'CLAIM_DB01', 1, 2); // Exact retry, no second write.
  assert.equal(await available(loser, previous), false);
  assert.equal(await available(winner, previous), true);
  error(await onboard(c, previous), '23505');
  error(await rename(loser, previous, 1), '23505');
  const renames = await Promise.all([rename(winner, 'one_db01', 2), rename(winner, 'two_db01', 2)]);
  assert.equal(renames.filter(r => r.ok).length, 1);
  error(renames.find(r => !r.ok), 'PT409');
  const canonical = renames.find(r => r.ok).data.username;
  error(await rename(winner, 'claim_db01', 1), 'PT409');
  sql(`update public.profiles set public_profile=true where id=${q(winner.id)};`);
  assert.equal((await lookup(previous.toUpperCase())).username, canonical);
  assert.equal((await lookup('claim_db01')).username, canonical);
  assert.deepEqual(Object.keys(await lookup(previous)).sort(), lookupKeys);
  error(await rpc('member_friend_request', loser, { p_username: previous }), 'P0002');
  ok(await rpc('member_friend_request', loser, { p_username: canonical }));
  await edit(winner, previous, 3);
  error(await rename(winner, 'claim_db01', 1), 'PT409'); // ABA: same original name, different revision.
  assert.equal((await lookup(canonical)).username, previous);
  assert.equal((await lookup('claim_db01')).username, previous);
  assert.equal(profile(), before);

  sql(`update public.profiles set public_profile=false where id=${q(winner.id)};`);
  assert.equal(await lookup('claim_db01'), null);
  sql(`update public.profiles set public_profile=true,status='suspended' where id=${q(winner.id)};`);
  error(await rename(winner, 'suspended_db01', 4), '42501');
  error(await onboard(winner, previous), '42501');
  assert.equal(await lookup('claim_db01'), null);
  sql(`update public.profiles set status='active',onboarding_completed_at=null where id=${q(winner.id)};`);
  assert.equal(await lookup('claim_db01'), null);
  ok(await onboard(winner, previous));
  assert.equal((await lookup('claim_db01')).username, previous);
  assert.equal(ok(await rpc('my_member_friend_state', loser, { p_username: previous })).state, 'outgoing_pending');
  sql(`update auth.users set deleted_at=now() where id=${q(winner.id)};`);
  assert.equal(await lookup('claim_db01'), null);
  error(await rename(winner, 'softdeleted_db01', 4), '42501');
  sql(`update auth.users set deleted_at=null where id=${q(winner.id)};`);

  // Force failure after the ownership trigger wrote the reservation.
  sql(`alter table public.profiles add constraint db01_force_rollback check (username <> 'rollback_db01');`);
  error(await rename(winner, 'rollback_db01', 4), '23514');
  assert.equal(await available(loser, 'rollback_db01'), true);
  assert.equal((await lookup('claim_db01')).username, previous);
  sql(`alter table public.profiles drop constraint db01_force_rollback;`);
  await edit(winner, 'rollback_db01', 4);
  sql(`delete from auth.users where id=${q(winner.id)};`);
  assert.equal(await lookup('claim_db01'), null);
  assert.equal(await lookup('rollback_db01'), null);
  assert.equal(await available(loser, 'claim_db01'), true);
  assert.equal(sql(`select count(*) from public.member_username_ownership where member_id=${q(winner.id)}`), '0');
  error(await rename(winner, 'deleted_db01', 5), '42501');

  assert.equal(sql(`select relrowsecurity and not exists (select 1 from pg_policy where polrelid=c.oid) from pg_class c where oid='public.member_username_ownership'::regclass;`), 't');
  assert.equal(sql(`select count(*) from pg_proc where pronamespace='public'::regnamespace and proname in ('change_member_username','set_onboarding_profile','check_username_available','public_member_profile');`), '4');
  assert.equal(sql(`select count(*) from pg_indexes where schemaname='public' and indexname in ('profiles_username_lower_idx','member_username_ownership_pkey','member_username_ownership_member_idx');`), '3');
  assert.equal(sql(`select count(*) from pg_constraint where conrelid='public.member_username_ownership'::regclass and convalidated;`), '3');
  assert.equal(sql(`select count(*) from pg_proc p where pronamespace='public'::regnamespace
    and proname in ('change_member_username','set_onboarding_profile','check_username_available','public_member_profile','claim_profile_username')
    and prosecdef and proconfig @> array['search_path=""'];`), '5');
  assert.equal(sql(`select not has_table_privilege('service_role','public.member_username_ownership','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon','public.member_username_ownership','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('authenticated','public.member_username_ownership','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_function_privilege('authenticated','public.claim_profile_username()','EXECUTE')
    and not has_function_privilege('anon','public.check_username_available(text)','EXECUTE');`), 't');
}
