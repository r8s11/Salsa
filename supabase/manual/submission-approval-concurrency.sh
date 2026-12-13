#!/usr/bin/env bash
# On Parrot: CONTAINER=<disposable-container> bash supabase/manual/submission-approval-concurrency.sh
# Requires current migrations and a disposable PostgreSQL container with
# --network none and --label salsa.fixture=workflow-approval. Remove it after use.
set -euo pipefail
: "${CONTAINER:?Specify a disposable Parrot fixture container}"
[[ $(docker inspect --format '{{.HostConfig.NetworkMode}} {{index .Config.Labels "salsa.fixture"}}' "$CONTAINER") == 'none workflow-approval' ]] || {
  echo 'Refusing to write outside an isolated workflow-approval fixture' >&2
  exit 1
}
psql_() { docker exec -i "$CONTAINER" psql -XqAt -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"; }
fail() { echo "FAIL: $*" >&2; exit 1; }
mod=$(psql_ -c 'select gen_random_uuid()')
member=$(psql_ -c 'select gen_random_uuid()')
tag="approval-$mod"
read -r duplicate competing invalid < <(psql_ -F ' ' -c 'select gen_random_uuid(), gen_random_uuid(), gen_random_uuid()')
cleanup() {
  psql_ >/dev/null <<SQL
begin;
delete from public.event_submissions where id in ('$duplicate', '$competing', '$invalid');
delete from public.events where title like '$tag%';
delete from public.audit_logs where actor_id in ('$mod', '$member')
  or entity_id in ('$duplicate', '$competing', '$invalid');
delete from auth.users where id in ('$mod', '$member');
commit;
SQL
}
trap cleanup EXIT
psql_ <<SQL
begin;
insert into auth.users (id, email, raw_app_meta_data) values
  ('$mod', '$tag-mod@example.test', '{"role":"moderator"}'),
  ('$member', '$tag-member@example.test', '{"role":"user"}');
insert into public.event_submissions (id, submitted_data)
select id, jsonb_build_object('title', '$tag ' || label, 'event_type', 'social',
    'city', 'new-york-city', 'event_date', '2099-01-01T12:00:00Z')
from (values ('$duplicate'::uuid, 'duplicate'), ('$competing'::uuid, 'competing'),
  ('$invalid'::uuid, 'invalid')) as fixture(id, label);
commit;
SQL

actor() {
  printf "set role authenticated;\nset request.jwt.claims = '{\"sub\":\"%s\",\"role\":\"authenticated\",\"app_metadata\":{\"role\":\"%s\"}}';\n" "$1" "$2"
}
command_as() { { actor "$1" "$2"; printf '\\set VERBOSITY verbose\n%s\n' "$3"; } | psql_; }
approve() { printf "select public.approve_event_submission('%s', %s);" "$1" "${2:-'{}'}"; }
expect_error() {
  local output
  if output=$({ printf '%s\n' "$1"; } | psql_ 2>&1); then fail "expected $2"; fi
  [[ $output == *"$2"* ]] || fail "expected $2, got $output"
}
expect_error "$(actor "$member" user)
\set VERBOSITY verbose
$(approve "$invalid")" '42501: Moderator role required'
expect_error "$(actor "$mod" moderator)
$(approve "$invalid" "array['$invalid'::uuid]")" 'Approval requires known active taxonomy terms'
[[ $(psql_ -c "select status || ':' || (approved_event_id is null) from public.event_submissions where id='$invalid'") == pending:true ]] || fail 'failed approvals mutated submission'

race() {
  local id=$1 decision=$2 first second
  # Reading the marker synchronizes on the first decision, not a startup sleep.
  exec 3< <({ actor "$mod" moderator; printf 'begin;\n%s\n\\echo locked\nselect pg_sleep(3);\ncommit;\n' "$decision"; } | psql_)
  IFS= read -r first <&3 || fail 'first decision never acquired the row lock'
  if [[ $first != locked ]]; then
    IFS= read -r marker <&3 && [[ $marker == locked ]] || fail 'first decision never acquired the row lock'
  fi
  expect_error "$(actor "$mod" moderator)
\set VERBOSITY verbose
set lock_timeout='200ms';
$(approve "$id")" '55P03: canceling statement due to lock timeout'
  if [[ $first == locked ]]; then
    expect_error "$(actor "$mod" moderator)
$(approve "$id")" 'Submission is not approvable'
  else
    second=$(command_as "$mod" moderator "$(approve "$id")")
    [[ $first == "$second" ]] || fail 'duplicate approval returned a different event'
  fi
  while IFS= read -r _ <&3; do :; done
  exec 3<&-
}
race "$duplicate" "$(approve "$duplicate")"
race "$competing" "update public.event_submissions set status='rejected', rejection_reason='duplicate' where id='$competing';"
[[ $(psql_ -c "select count(*) from public.events where title like '$tag%'") == 1 ]] || fail 'expected exactly one materialized event'
[[ $(psql_ -c "select count(*) from public.event_submissions s join public.events e on e.id=s.approved_event_id where s.id='$duplicate' and s.status='approved' and s.reviewed_by='$mod' and e.status='approved' and e.source_type='moderator'") == 1 ]] || fail 'approved submission did not link to its canonical event'
[[ $(psql_ -c "select count(*) from public.event_submissions where id='$competing' and status='rejected' and approved_event_id is null") == 1 ]] || fail 'approval changed the winning rejection'
echo 'PASS: unrelated and invalid approvals refused; duplicate approval and reject-first race serialized'
