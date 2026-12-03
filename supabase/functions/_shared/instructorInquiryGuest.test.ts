import assert from "node:assert/strict";
import { createInstructorInquiryGuest, GuestRpcError, type InstructorInquiryGuestDependencies } from "./instructorInquiryGuest.ts";

const LINK = "L".repeat(43);
const SESSION = "S".repeat(43);
const INQUIRY = "11111111-2222-4333-8444-555555555555";
const OTHER = "99999999-2222-4333-8444-555555555555";
const SECRET = "x".repeat(40);
const THREAD = { id: INQUIRY, status: "new", message_count: 1, messages: [], events: [] };
const sha = async (text: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))), (b) => b.toString(16).padStart(2, "0")).join("");

const request = (value: unknown, headers: Record<string, string> = {}, init: RequestInit = {}) => new Request("https://edge.test", {
  method: "POST",
  headers: { "content-type": "application/json", origin: "https://site.test", "x-forwarded-for": "192.0.2.1", "x-inquiry-session": SESSION, ...headers },
  body: JSON.stringify(value), ...init,
});

function harness(overrides: Partial<InstructorInquiryGuestDependencies> = {}) {
  const calls: { name: string; args: unknown[] }[] = [];
  const results = {
    exchange: { status: "ok", inquiry_id: INQUIRY, instructor_id: "i1", instructor_slug: "ana", instructor_name: "Ana", session_hash: "leak" },
    replace: { status: "ok" }, read: THREAD, reply: THREAD, cancel: THREAD, signout: { status: "ok" },
  };
  const deps = { secret: SECRET, origins: ["https://site.test"] } as unknown as InstructorInquiryGuestDependencies;
  // Every database call is recorded, whether the test supplies its own answer or the default.
  for (const name of Object.keys(results) as (keyof typeof results)[]) {
    const answer = (overrides[name] as ((...args: unknown[]) => Promise<unknown>) | undefined) ?? (() => Promise.resolve(results[name]));
    (deps as unknown as Record<string, unknown>)[name] = (...args: unknown[]) => { calls.push({ name, args }); return answer(...args); };
  }
  return { deps, calls, run: () => createInstructorInquiryGuest(deps) };
}

Deno.test("boundary refuses bad origin, method, type, size, keys and actions before the database", async () => {
  const { calls, run } = harness();
  const handler = run();
  const call = { action: "read", inquiry_id: INQUIRY };
  assert.equal((await handler(request(call, { origin: "https://evil.test" }))).status, 403);
  assert.equal((await handler(request(call, {}, { method: "GET", body: undefined }))).status, 405);
  assert.equal((await handler(request(call, { "content-type": "text/plain" }))).status, 415);
  assert.equal((await handler(request(call, {}, { body: " ".repeat(12289) }))).status, 413);
  assert.equal((await handler(request(call, {}, { body: "{" }))).status, 400);
  for (const bad of [null, [], { inquiry_id: INQUIRY }, { action: "drop" }, { action: "toString" }, { ...call, extra: 1 }, { action: "replace", email: "a@b.test", inquiry_id: INQUIRY }, { action: "signout", inquiry_id: INQUIRY, all: "yes" }]) {
    assert.equal((await handler(request(bad))).status, 400, JSON.stringify(bad));
  }
  assert.equal(calls.length, 0);
  const preflight = await handler(new Request("https://edge.test", { method: "OPTIONS", headers: { origin: "https://site.test" } }));
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers.get("access-control-allow-headers") ?? "", /x-inquiry-session/);
  assert.equal((await createInstructorInquiryGuest({ ...harness().deps, secret: "short" })(request(call))).status, 503);
});

Deno.test("exchange hashes the link and session, keys the address and echoes no token", async () => {
  const { calls, run } = harness();
  const response = await run()(request({ action: "exchange", link_token: LINK }, { "x-forwarded-for": "198.51.100.7, 10.0.0.1" }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const text = await response.text();
  assert.deepEqual(JSON.parse(text), { status: "ok", inquiry_id: INQUIRY, instructor_id: "i1", instructor_slug: "ana", instructor_name: "Ana" });
  const [linkHash, sessionHash, ipKey] = calls[0].args as string[];
  assert.equal(linkHash, await sha(LINK));
  assert.equal(sessionHash, await sha(SESSION));
  assert.match(ipKey, /^[0-9a-f]{64}$/);
  assert.ok(!JSON.stringify([...response.headers]).includes(LINK) && !text.includes(LINK) && !text.includes(SESSION));
  assert.ok(!JSON.stringify(calls).includes(LINK) && !JSON.stringify(calls).includes(SESSION) && !JSON.stringify(calls).includes("198.51.100.7"));
});

Deno.test("unknown, used, expired, malformed and sessionless exchanges answer the same invalid body", async () => {
  const { calls, run } = harness({ exchange: () => Promise.resolve({ status: "invalid" }) });
  const bodies = await Promise.all([
    run()(request({ action: "exchange", link_token: LINK })),
    run()(request({ action: "exchange", link_token: "short" })),
    run()(request({ action: "exchange", link_token: LINK }, { "x-inquiry-session": "" })),
    run()(request({ action: "exchange" })),
  ].map(async (pending) => { const response = await pending; assert.equal(response.status, 200); return response.text(); }));
  for (const body of bodies) assert.equal(body, '{"status":"invalid"}');
  assert.equal(calls.length, 1);
});

Deno.test("exchange and replacement limits answer 429 with Retry-After", async () => {
  const limited = { status: "rate_limited", retry_after: 120 };
  const { run } = harness({ exchange: () => Promise.resolve(limited), replace: () => Promise.resolve(limited) });
  for (const body of [{ action: "exchange", link_token: LINK }, { action: "replace", email: "ana@example.test" }]) {
    const response = await run()(request(body));
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("retry-after"), "120");
    assert.deepEqual(await response.json(), { status: "rate_limited", retry_after: 120 });
  }
});

Deno.test("replacement answers identically for a matched and an unmatched address and sends only keys", async () => {
  const matched = harness({ replace: () => Promise.resolve({ status: "ok", inquiries: [INQUIRY], notification: "n1" }) });
  const unmatched = harness({ replace: () => Promise.resolve({ status: "ok" }) });
  const a = await matched.run()(request({ action: "replace", email: " Ana@Example.test " }, { "x-inquiry-session": "" }));
  const b = await unmatched.run()(request({ action: "replace", email: "nobody@example.test" }));
  assert.equal(a.status, 200);
  assert.equal(await a.text(), await b.text());
  assert.deepEqual([...a.headers].filter(([k]) => ["content-type", "cache-control"].includes(k)), [...b.headers].filter(([k]) => ["content-type", "cache-control"].includes(k)));
  const [email, emailKey, ipKey] = matched.calls[0].args as string[];
  assert.equal(email, "ana@example.test");
  assert.match(emailKey, /^[0-9a-f]{64}$/);
  assert.match(ipKey, /^[0-9a-f]{64}$/);
  assert.notEqual(emailKey, ipKey);
  assert.equal((await matched.run()(request({ action: "replace", email: "not an address" }))).status, 400);
  assert.equal((await matched.run()(request({ action: "replace", email: `${"a".repeat(250)}@b.test` }))).status, 400);
});

Deno.test("read, reply, cancel and signout carry the session hash and the one inquiry", async () => {
  const { calls, run } = harness();
  const sessionHash = await sha(SESSION);
  const clientKey = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  for (const body of [{ action: "read", inquiry_id: INQUIRY }, { action: "reply", inquiry_id: INQUIRY, body: " Hello\r\nthere ", client_key: clientKey }, { action: "cancel", inquiry_id: INQUIRY }]) {
    const response = await run()(request(body));
    assert.equal(response.status, 200);
    assert.equal((await response.json()).id, INQUIRY);
  }
  assert.deepEqual((await (await run()(request({ action: "signout", inquiry_id: INQUIRY, all: true }))).json()), { status: "ok" });
  assert.deepEqual(calls.map((call) => call.name), ["read", "reply", "cancel", "signout"]);
  assert.deepEqual(calls[1].args, [sessionHash, INQUIRY, "Hello\nthere", clientKey]);
  assert.deepEqual(calls[3].args, [sessionHash, INQUIRY, true]);
});

Deno.test("a missing, malformed or wrong-inquiry session is invalid and a thread for another inquiry is never returned", async () => {
  const { calls, run } = harness({ read: () => Promise.resolve({ status: "invalid" }), cancel: () => Promise.resolve({ ...THREAD, id: OTHER }) });
  const read = { action: "read", inquiry_id: INQUIRY };
  for (const response of [await run()(request(read)), await run()(request(read, { "x-inquiry-session": "" })), await run()(request(read, { "x-inquiry-session": "bad token" })), await run()(request({ action: "read", inquiry_id: "nope" })), await run()(request({ action: "cancel", inquiry_id: INQUIRY }))]) {
    assert.equal(response.status, 200);
    assert.equal(await response.text(), '{"status":"invalid"}');
  }
  // Only the well-formed read and the wrong-inquiry cancel reached the database.
  assert.deepEqual(calls.map((call) => call.name), ["read", "cancel"]);
});

Deno.test("database refusals map to safe responses", async () => {
  const fail = (code: string, message: string) => () => Promise.reject(new GuestRpcError(code, message));
  const reply = { action: "reply", inquiry_id: INQUIRY, body: "Hello there" };
  const closed = await harness({ reply: fail("55000", "This inquiry is closed.") }).run()(request(reply));
  assert.equal(closed.status, 400);
  assert.deepEqual(await closed.json(), { error: "This inquiry is closed." });
  const gone = await harness({ reply: fail("P0002", "Inquiry not found.") }).run()(request(reply));
  assert.equal(await gone.text(), '{"status":"invalid"}');
  const down = await harness({ reply: fail("", "boom"), replace: () => Promise.reject(new Error("db down")) });
  const outage = await down.run()(request(reply));
  assert.equal(outage.status, 503);
  assert.ok(!JSON.stringify(await outage.json()).includes("boom"));
  assert.equal((await down.run()(request({ action: "replace", email: "a@b.test" }))).status, 503);
  for (const bad of [{ ...reply, body: " " }, { ...reply, body: "x".repeat(2001) }, { ...reply, body: "a\u0000b" }, { ...reply, body: "http://a.test http://b.test www.c.test" }, { ...reply, client_key: "nope" }]) {
    assert.equal((await harness().run()(request(bad))).status, 400, JSON.stringify(bad).slice(0, 60));
  }
});

Deno.test("no response header, body or log call carries a token, address or message text", async () => {
  const seen: string[] = [];
  const names = ["log", "info", "warn", "error", "debug"] as const;
  const originals = names.map((name) => console[name]);
  for (const name of names) console[name] = (...args: unknown[]) => { seen.push(args.map(String).join(" ")); };
  const secretText = "private message text here";
  const outputs: string[] = [];
  try {
    const { run } = harness({ reply: () => Promise.reject(new Error(`${LINK} ${SESSION} ana@example.test ${secretText}`)) });
    for (const body of [{ action: "exchange", link_token: LINK }, { action: "reply", inquiry_id: INQUIRY, body: secretText }, { action: "replace", email: "ana@example.test" }, { action: "read", inquiry_id: INQUIRY }]) {
      const response = await run()(request(body));
      outputs.push(JSON.stringify([...response.headers]), await response.text());
    }
  } finally { names.forEach((name, index) => { console[name] = originals[index]; }); }
  assert.deepEqual(seen, []);
  for (const output of outputs) for (const needle of [LINK, SESSION, "ana@example.test", secretText]) assert.ok(!output.includes(needle), needle);
});
