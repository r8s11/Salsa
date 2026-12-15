import assert from "node:assert/strict";
import { test } from "node:test";
import { createRegistrationWorker, type RegistrationClaim, type RegistrationMail, type RegistrationWorkerDependencies } from "./registrationWorker.ts";
import type { RegistrationFacts } from "./registrationEmail.ts";

// Runs under `node --experimental-strip-types` on a machine without Deno, the
// same dependency-injected shape as artistRsvpWorker.test.ts.
const secret = "a".repeat(32);
const facts: RegistrationFacts = {
  event_id: "event", event_title: "Free Social", event_slug: "free-social",
  event_date: "2099-12-05T19:00:00Z", event_time: "19:00", location: "The Studio",
  city: "boston", display_name: "Jordan Lee", cancel_token: "opaque-token",
  time_zone: "America/New_York",
};
const request = (headers: Record<string, string> = { "x-rsvp-scheduler-secret": secret }) =>
  new Request("https://worker.test", { method: "POST", headers, body: JSON.stringify({ to: "attacker@evil.test", html: "FORGED" }) });

function claim(id: string, kind: RegistrationClaim["kind"] = "confirmation", email = "guest@fixture.test"): RegistrationClaim {
  return { id, token: `token-${id}`, kind, registration_id: "reg", recipient_email: email, event_id: "event", facts: structuredClone(facts), idempotency_key: `event_registration:${kind}:reg` };
}

function setup(claims: RegistrationClaim[]) {
  const sent: { mail: RegistrationMail; key: string; time: number }[] = [];
  const finished: { id: string; token: string; status: string; failure: string | null }[] = [];
  let time = 0;
  const deps: RegistrationWorkerDependencies = {
    secret, siteUrl: "https://site.test", from: "Salsa <hello@site.test>",
    due: async () => claims.map((c) => c.id),
    claim: async (id) => claims.find((c) => c.id === id) ?? null,
    send: async (mail, key) => { sent.push({ mail, key, time }); return { data: { id: `provider-${sent.length}` }, error: null }; },
    finish: async (id, token, status, _providerId, failure) => { finished.push({ id, token, status, failure }); return true; },
    now: () => time, sleep: async (ms) => { time += ms; }, log: () => {},
  };
  return { deps, sent, finished, run: (req = request()) => createRegistrationWorker(deps)(req) };
}

test("sends only stored recipients, never the request body, with a paced idempotency key", async () => {
  const t = setup([claim("a"), claim("b", "cancellation", "second@fixture.test")]);
  assert.equal((await t.run()).status, 200);
  assert.deepEqual(t.sent.map((s) => s.mail.to), ["guest@fixture.test", "second@fixture.test"]);
  assert.ok(t.sent.every((s) => !s.mail.html.includes("FORGED") && s.mail.to !== "attacker@evil.test"));
  assert.deepEqual(t.sent.map((s) => s.time), [0, 1000]);
  assert.equal(t.sent[0].key, "event_registration:confirmation:reg");
  assert.match(t.sent[0].mail.text, /registered/);
  assert.match(t.sent[1].mail.text, /cancelled/);
  assert.deepEqual(t.finished.map((f) => f.status), ["sent", "sent"]);
});

test("fails closed on a wrong secret or method, and keeps the key through an ambiguous send", async () => {
  const t = setup([claim("retry")]);
  assert.equal((await t.run(request({ "x-rsvp-scheduler-secret": "wrong" }))).status, 401);
  assert.equal((await t.run(new Request("https://worker.test"))).status, 405);
  assert.equal(t.sent.length, 0);
  const originalSend = t.deps.send;
  t.deps.send = async (mail, key) => { await originalSend(mail, key); throw Error("timeout after acceptance"); };
  await t.run();
  assert.deepEqual(t.finished.map((f) => [f.status, f.failure]), [["failed", "ambiguous"]]);
  t.deps.send = originalSend;
  await t.run();
  assert.equal(t.sent[1].key, t.sent[0].key);
  assert.deepEqual(t.sent[1].mail, t.sent[0].mail);
});

test("a configuration failure in the template is recorded, not thrown, and caps at 20 per run", async () => {
  const t = setup([claim("bad")]);
  t.deps.siteUrl = "javascript:alert(1)";
  await t.run();
  assert.deepEqual(t.finished.map((f) => [f.status, f.failure]), [["failed", "configuration"]]);
  const bounded = setup(Array.from({ length: 25 }, (_, i) => claim(String(i))));
  await bounded.run();
  assert.equal(bounded.sent.length, 20);
});
