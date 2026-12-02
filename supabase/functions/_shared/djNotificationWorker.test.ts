import assert from "node:assert/strict";
import { createDjNotificationWorker, type DjNotificationClaim, type DjNotificationMail, type DjNotificationWorkerDependencies } from "./djNotificationWorker.ts";
import { djNotificationEmail, type DjNotificationFacts } from "./djNotificationEmail.ts";

const secret = "s".repeat(32);
const facts: DjNotificationFacts = { dj_id: "dj-1", dj_slug: "dj-nova", dj_name: "DJ Nova", actor_name: "Ana Rivera", awaiting_approval: false };
const request = (headers: Record<string, string> = { "x-dj-notification-scheduler-secret": secret }) =>
  new Request("https://worker.test", { method: "POST", headers, body: JSON.stringify({ to: "attacker@evil.test", html: "FORGED" }) });
const claim = (id: string, kind: DjNotificationClaim["kind"], extra: Partial<DjNotificationFacts> = {}): DjNotificationClaim =>
  ({ id, token: `token-${id}`, kind, recipient_email: `${id}@owner.test`, facts: { ...facts, ...extra }, idempotency_key: `dj-notification:${id}` });

/** `optedIn` stands in for the database's consent recheck (dj_notification_email_allowed). */
function setup(claims: DjNotificationClaim[], optedIn: Record<string, boolean>) {
  const sent: { mail: DjNotificationMail; key: string }[] = [];
  const finished: { id: string; status: string; failure: string | null }[] = [];
  let time = 0;
  const deps: DjNotificationWorkerDependencies = {
    secret, siteUrl: "https://site.test", from: "Salsa <hello@site.test>",
    due: async () => claims.map((c) => c.id), claim: async (id) => claims.find((c) => c.id === id) ?? null,
    allowed: async (id) => optedIn[id] === true,
    send: async (mail, key) => { sent.push({ mail, key }); return { data: { id: `provider-${sent.length}` }, error: null }; },
    finish: async (id, _token, status, _provider, failure) => { finished.push({ id, status, failure }); return true; },
    now: () => time, sleep: async (ms) => { time += ms; }, log: () => {},
  };
  return { deps, sent, finished, run: (req = request()) => createDjNotificationWorker(deps)(req) };
}

Deno.test("sends each kind only to owners whose matching preference is still on", async () => {
  const t = setup(
    [claim("follow-on", "dj_new_follower"), claim("follow-off", "dj_new_follower"), claim("comment-on", "dj_guestbook_comment", { awaiting_approval: true }), claim("comment-off", "dj_guestbook_comment")],
    { "follow-on": true, "follow-off": false, "comment-on": true, "comment-off": false },
  );
  const response = await t.run();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { sent: 2, failed: 0, suppressed: 2 });
  assert.deepEqual(t.sent.map((s) => s.mail.to), ["follow-on@owner.test", "comment-on@owner.test"]);
  assert.deepEqual(t.sent.map((s) => s.key), ["dj-notification:follow-on", "dj-notification:comment-on"]);
  assert.deepEqual(t.finished.filter((f) => f.status === "suppressed").map((f) => [f.id, f.failure]), [["follow-off", "superseded"], ["comment-off", "superseded"]]);
  assert.equal(t.sent[0].mail.subject, "New follower on DJ Nova");
  assert.match(t.sent[1].mail.text, /waiting for your approval/);
  assert.ok(t.sent.every((s) => !s.mail.html.includes("FORGED") && s.mail.to !== "attacker@evil.test"));
});

Deno.test("rejects callers without the scheduler secret and keeps the key through a retry", async () => {
  const t = setup([claim("retry", "dj_new_follower")], { retry: true });
  assert.equal((await t.run(request({ "x-dj-notification-scheduler-secret": "wrong" }))).status, 401);
  assert.equal((await t.run(new Request("https://worker.test"))).status, 405);
  assert.equal(t.sent.length, 0);
  t.deps.send = async (mail, key) => { t.sent.push({ mail, key }); throw Error("timeout after provider acceptance"); };
  await t.run();
  assert.deepEqual(t.finished.map((f) => [f.status, f.failure]), [["failed", "ambiguous"]]);
  t.deps.send = async (mail, key) => { t.sent.push({ mail, key }); return { data: { id: "provider" }, error: null }; };
  await t.run();
  assert.equal(t.sent[1].key, t.sent[0].key);
  assert.deepEqual(t.sent[1].mail, t.sent[0].mail);
});

Deno.test("never names a private member and links to the owner's tools", () => {
  const follower = djNotificationEmail("dj_new_follower", { ...facts, actor_name: null }, "https://site.test");
  assert.match(follower.text, /A member started following DJ Nova/);
  assert.match(follower.html, /https:\/\/site\.test\/dj\/dj-nova#dj-followers/);
  const comment = djNotificationEmail("dj_guestbook_comment", { ...facts, dj_name: "<b>DJ\nNova</b>" }, "https://site.test");
  assert.ok(!comment.html.includes("<b>DJ"));
  assert.match(comment.html, /https:\/\/site\.test\/host\/djs\/dj-1\/guestbook/);
  assert.match(comment.html, /https:\/\/site\.test\/profile\/edit/);
  assert.throws(() => djNotificationEmail("dj_new_follower", facts, "javascript:alert(1)"));
});
