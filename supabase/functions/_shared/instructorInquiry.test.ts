import assert from "node:assert/strict";
import { createInstructorInquiry, type InstructorInquiryDependencies, type InstructorInquiryInput } from "./instructorInquiry.ts";

const body = {
  instructor_slug: "ana-ruiz", name: "Ana Ruiz", email: "Ana@Example.test", service: "private_lesson", style_id: null, level: "beginner",
  participants: 2, preferred_date: "2026-12-20", preferred_time: "18:30", time_zone: "America/New_York", format: "in_person",
  location: "The Bronx", budget_note: "$80 per hour", details: "Looking for weekly lessons.\n\nWednesday evenings.", offer_id: null,
  website: "", elapsed_ms: 12000,
};
const request = (value: unknown = body, init: RequestInit = {}) => new Request("https://edge.test", {
  method: "POST", headers: { "content-type": "application/json", origin: "https://site.test", "x-forwarded-for": "192.0.2.1" },
  body: JSON.stringify(value), ...init,
});

function harness() {
  const calls = { submit: [] as { input: InstructorInquiryInput; ip: string; email: string; user: string | null }[], auth: [] as (string | null)[], dispatch: [] as string[] };
  const deps: InstructorInquiryDependencies = {
    secret: "s".repeat(32), origins: ["https://site.test"], today: () => "2026-12-01",
    user: async (authorization) => { calls.auth.push(authorization); return authorization === "Bearer member-token" ? "member-1" : null; },
    submit: async (input, ip, email, user) => { calls.submit.push({ input, ip, email, user }); return { status: "received", deliver: true, inquiry_id: "inq-1" }; },
    dispatch: async (id) => { calls.dispatch.push(id); },
  };
  return { deps, calls, run: () => createInstructorInquiry(deps) };
}

Deno.test("intake refuses malformed input before persistence", async () => {
  const { calls, run } = harness();
  const handler = run();
  const invalid = [null, [], { ...body, extra: 1 }, { ...body, name: " " }, { ...body, email: "nope" }, { ...body, email: null }, { ...body, service: "rave" },
    { ...body, participants: 0 }, { ...body, participants: "2" }, { ...body, preferred_date: "2026-02-30" }, { ...body, preferred_date: "2026-11-01" },
    { ...body, preferred_date: "2029-12-01" }, { ...body, preferred_time: "25:00" }, { ...body, time_zone: null }, { ...body, time_zone: "../x" },
    { ...body, format: "remote" }, { ...body, location: null }, { ...body, budget_note: "x".repeat(81) }, { ...body, style_id: "nope" },
    { ...body, details: "x".repeat(2001) }, { ...body, details: "see http://a.test http://b.test http://c.test" },
    { ...body, name: "a\u0000b" }, { ...body, location: "a\nb" }, { ...body, details: "a\u0007b" }, { ...body, instructor_slug: "../x" }, { ...body, level: 3 }];
  for (const value of invalid) assert.equal((await handler(request(value))).status, 400, JSON.stringify(value));
  assert.equal((await handler(request(body, { method: "GET", body: undefined }))).status, 405);
  assert.equal((await handler(request(body, { headers: { "content-type": "text/plain" } }))).status, 415);
  assert.equal((await handler(request(body, { body: " ".repeat(16385) }))).status, 413);
  assert.equal((await handler(request(body, { headers: { "content-type": "application/json", origin: "https://evil.test" } }))).status, 403);
  assert.equal(calls.submit.length, 0);
  assert.equal(calls.dispatch.length, 0);
});

Deno.test("a virtual inquiry may omit the location and every optional field", async () => {
  const { calls, run } = harness();
  const minimal = { instructor_slug: "ana-ruiz", name: "Ana", email: "ana@example.test", service: "virtual_lesson", participants: 1, format: "virtual", elapsed_ms: 5000 };
  assert.equal((await run()(request(minimal))).status, 200);
  assert.equal(calls.submit[0].input.location, null);
  assert.equal(calls.submit[0].input.details, null);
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
  assert.equal(calls.dispatch.length, 0);
});

Deno.test("a guest inquiry is keyed by hashes, dispatched once and never echoed", async () => {
  const { calls, run } = harness();
  const response = await run()(request());
  assert.equal(response.status, 200);
  assert.equal(await response.text(), JSON.stringify({ status: "received" }));
  assert.equal(calls.submit[0].input.email, "ana@example.test");
  assert.equal(calls.submit[0].user, null);
  assert.match(calls.submit[0].ip, /^[a-f0-9]{64}$/);
  assert.match(calls.submit[0].email, /^[a-f0-9]{64}$/);
  assert.notEqual(calls.submit[0].ip, calls.submit[0].email);
  assert.ok(!JSON.stringify(calls.submit[0]).includes("192.0.2.1"));
  assert.deepEqual(calls.dispatch, ["inq-1"]);
});

Deno.test("a signed-in member gets the thread path and no typed address is stored or keyed", async () => {
  const { calls, run } = harness();
  const handler = run();
  const guest = await handler(request());
  const member = await handler(request(body, { headers: { "content-type": "application/json", origin: "https://site.test", authorization: "Bearer member-token" } }));
  assert.deepEqual(calls.auth, [null, "Bearer member-token"]);
  assert.deepEqual(await member.json(), { status: "received", thread_path: "/account/inquiries/inq-1" });
  assert.deepEqual(await guest.json(), { status: "received" });
  assert.equal(calls.submit[1].user, "member-1");
  assert.equal(calls.submit[1].input.email, null);
  assert.notEqual(calls.submit[1].email, calls.submit[0].email);
  // A member needs no address; an unverifiable token is a guest and does.
  const noEmail = { ...body, email: null };
  assert.equal((await handler(request(noEmail, { headers: { "content-type": "application/json", origin: "https://site.test", authorization: "Bearer member-token" } }))).status, 200);
  assert.equal((await handler(request(noEmail, { headers: { "content-type": "application/json", origin: "https://site.test", authorization: "Bearer forged" } }))).status, 400);
});

Deno.test("a duplicate answers like a first send and dispatches nothing", async () => {
  const { deps, calls, run } = harness();
  deps.submit = async () => ({ status: "received", deliver: false });
  const response = await run()(request());
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "received" });
  assert.equal(calls.dispatch.length, 0);
});

Deno.test("a failed or stuck dispatch never changes the receipt", async () => {
  const { deps, run } = harness();
  deps.dispatch = async () => { throw Error("resend owner@private.test"); };
  assert.deepEqual(await (await run()(request())).json(), { status: "received" });
  deps.dispatch = () => new Promise<void>(() => {});
  deps.dispatchBudgetMs = 20;
  const started = performance.now();
  const response = await run()(request());
  assert.equal(response.status, 200);
  assert.ok(performance.now() - started < 2000);
});

Deno.test("rate limits, unavailable instructors and outages map to safe responses", async () => {
  const { deps, run } = harness();
  deps.submit = async () => ({ status: "rate_limited", retry_after: 9999 });
  const limited = await run()(request());
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("retry-after"), "600");
  deps.submit = async () => ({ status: "unavailable" });
  const closed = await run()(request());
  assert.equal(closed.status, 409);
  assert.deepEqual(await closed.json(), { status: "unavailable" });
  deps.submit = async () => ({ status: "invalid" });
  assert.equal((await run()(request())).status, 400);
  deps.submit = async () => { throw Error("SQL service_key owner@private.test"); };
  const failed = await run()(request());
  assert.equal(failed.status, 503);
  assert.ok(!/SQL|service_key|owner@/.test(await failed.text()));
  deps.secret = "";
  assert.equal((await run()(request())).status, 503);
});
