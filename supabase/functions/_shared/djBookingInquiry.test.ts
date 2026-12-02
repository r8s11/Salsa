import assert from "node:assert/strict";
import { createDjBookingInquiry, type DjBookingDependencies, type DjBookingInput } from "./djBookingInquiry.ts";

const body = {
  dj_slug: "dj-segura", name: "Ana Ruiz", email: "Ana@Example.test", organization: "Bronx Salsa Club",
  event_date: "2026-12-20", event_location: "The Bronx", event_type: "social",
  message: "Looking for a salsa DJ for our holiday social.\n\nFour hours, 9 PM start.", website: "", elapsed_ms: 12000,
};
const request = (value: unknown = body, init: RequestInit = {}) => new Request("https://edge.test", {
  method: "POST", headers: { "content-type": "application/json", origin: "https://site.test", "x-forwarded-for": "192.0.2.1" },
  body: JSON.stringify(value), ...init,
});

function harness() {
  const calls = { submit: [] as { input: DjBookingInput; ip: string; email: string; user: string | null }[], auth: [] as (string | null)[], sent: [] as { to: string; reply_to: string; subject: string; text: string; key: string }[], delivered: [] as unknown[][] };
  const deps: DjBookingDependencies = {
    secret: "s".repeat(32), origins: ["https://site.test"], siteUrl: "https://site.test", from: "Salsa Segura <hello@site.test>",
    today: () => "2026-12-01",
    user: async (authorization) => { calls.auth.push(authorization); return authorization === "Bearer member-token" ? "member-1" : null; },
    submit: async (input, ip, email, user) => { calls.submit.push({ input, ip, email, user }); return { status: "received", deliver: true, inquiry_id: "inq-1", recipient_email: "owner@private.test", dj_name: "DJ Segura", dj_slug: "dj-segura", dj_id: "dj-1" }; },
    send: async (mail, key) => { calls.sent.push({ ...mail, key }); return { data: { id: "re_1" }, error: null }; },
    delivered: async (...args) => { calls.delivered.push(args); },
  };
  return { deps, calls, run: () => createDjBookingInquiry(deps) };
}

Deno.test("booking boundary refuses malformed input before persistence", async () => {
  const { calls, run } = harness();
  const handler = run();
  const invalid = [null, [], { ...body, extra: 1 }, { ...body, name: " " }, { ...body, email: "nope" }, { ...body, event_date: "2026-02-30" },
    { ...body, event_date: "2026-11-01" }, { ...body, event_date: "2029-12-01" }, { ...body, event_type: "rave" }, { ...body, message: "short" },
    { ...body, message: "see http://a.test http://b.test http://c.test for details please" }, { ...body, name: "a\u0000b" }, { ...body, dj_slug: "../x" }];
  for (const value of invalid) assert.equal((await handler(request(value))).status, 400, JSON.stringify(value));
  assert.equal((await handler(request(body, { method: "GET", body: undefined }))).status, 405);
  assert.equal((await handler(request(body, { headers: { "content-type": "text/plain" } }))).status, 415);
  assert.equal((await handler(request(body, { body: " ".repeat(8193) }))).status, 413);
  assert.equal((await handler(request(body, { headers: { "content-type": "application/json", origin: "https://evil.test" } }))).status, 403);
  assert.equal(calls.submit.length, 0);
});

Deno.test("spam traps answer like success without storing or sending", async () => {
  const { calls, run } = harness();
  const handler = run();
  for (const value of [{ ...body, website: "http://spam.test" }, { ...body, elapsed_ms: 400 }, { ...body, elapsed_ms: undefined }]) {
    const response = await handler(request(value));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "received" });
  }
  assert.equal(calls.submit.length, 0);
  assert.equal(calls.sent.length, 0);
});

Deno.test("received inquiry is emailed to the private owner and never echoed", async () => {
  const { calls, run } = harness();
  const response = await run()(request());
  assert.equal(response.status, 200);
  const text = await response.text();
  assert.equal(text, JSON.stringify({ status: "received" }));
  assert.ok(!text.includes("owner@private.test"));
  assert.equal(calls.submit[0].input.email, "ana@example.test");
  assert.match(calls.submit[0].ip, /^[a-f0-9]{64}$/);
  assert.notEqual(calls.submit[0].ip, calls.submit[0].email);
  assert.equal(calls.sent[0].to, "owner@private.test");
  assert.equal(calls.sent[0].reply_to, "ana@example.test");
  assert.equal(calls.sent[0].key, "dj-booking:inq-1");
  assert.match(calls.sent[0].text, /Four hours, 9 PM start\./);
  assert.match(calls.sent[0].text, /https:\/\/site\.test\/host\/djs\/dj-1\/bookings/);
  assert.deepEqual(calls.delivered[0], ["inq-1", "sent", "re_1"]);
});

Deno.test("email failure keeps the inquiry and still confirms receipt", async () => {
  const { deps, calls, run } = harness();
  deps.send = async () => ({ data: null, error: { name: "provider_error" } });
  assert.equal((await run()(request())).status, 200);
  assert.deepEqual(calls.delivered[0], ["inq-1", "failed", null]);
});

Deno.test("rate limits, closed profiles and outages map to safe responses", async () => {
  const { deps, run } = harness();
  deps.submit = async () => ({ status: "rate_limited", retry_after: 9999 });
  const limited = await run()(request());
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("retry-after"), "600");
  deps.submit = async () => ({ status: "unavailable" });
  assert.equal((await run()(request())).status, 409);
  deps.submit = async () => { throw Error("SQL service_key owner@private.test"); };
  const failed = await run()(request());
  assert.equal(failed.status, 503);
  assert.ok(!/SQL|service_key|owner@/.test(await failed.text()));
  deps.secret = "";
  assert.equal((await run()(request())).status, 503);
});

Deno.test("a repeat within a day is acknowledged without another email", async () => {
  const { deps, calls, run } = harness();
  deps.submit = async () => ({ status: "received", deliver: false });
  assert.equal((await run()(request())).status, 200);
  assert.equal(calls.sent.length, 0);
});

Deno.test("a signed-in sender reaches the database so a DJ block applies; anonymous stays anonymous", async () => {
  const { calls, run } = harness();
  const handler = run();
  await handler(request());
  await handler(request(body, { headers: { "content-type": "application/json", origin: "https://site.test", authorization: "Bearer member-token" } }));
  assert.deepEqual(calls.auth, [null, "Bearer member-token"]);
  assert.deepEqual(calls.submit.map((call) => call.user), [null, "member-1"]);
});
