import assert from "node:assert/strict";
import { createInstructorInquiryWorker, instructorInquiryLinkToken, type InstructorInquiryClaim, type InstructorInquiryMail, type InstructorInquiryWorkerDependencies } from "./instructorInquiryWorker.ts";
const secret = "s".repeat(32), linkSecret = "l".repeat(32);
const facts = { instructor_id: "i-1", instructor_slug: "mara", instructor_name: "Mara Rivera", inquiry_id: "q-1", kind: "provider_new" as const };
const request = (headers: Record<string, string> = { "x-instructor-inquiry-scheduler-secret": secret }) => new Request("https://worker.test", { method: "POST", headers, body: "{}" });
const claim = (id: string): InstructorInquiryClaim => ({ id, token: `token-${id}`, kind: "provider_new", target_type: "provider", recipient_email: "[EMAIL]", facts, links: [], idempotency_key: `instructor-inquiry:${id}` });
import { INSTRUCTOR_INQUIRY_EXHAUST_AFTER_HOURS, INSTRUCTOR_INQUIRY_MAX_ATTEMPTS } from "./instructorInquiryWorker.ts";
function setup(one: InstructorInquiryClaim) {
  const sent: { mail: InstructorInquiryMail; key: string }[] = [], finished: { status: string; failure: string | null }[] = [];
  let time = 0, allowed = true;
  const deps: InstructorInquiryWorkerDependencies = {
    secret, linkSecret, siteUrl: "https://site.test", from: "Salsa <[EMAIL]>",
    due: async () => [one.id], link_inquiries: async () => one.links.map((link) => ({ inquiry_id: link.inquiry_id, replacement: one.kind === "guest_replacement" })),
    claim: async (_id, links) => ({ ...one, links: links.map((link) => ({ ...link, expires_at: "2099-01-01T00:00:00Z" })) }),
    allowed: async () => allowed,
    send: async (mail, key) => { sent.push({ mail, key }); return { data: { id: "sent" }, error: null }; },
    finish: async (_id, _token, status, _provider, failure) => { finished.push({ status, failure }); return true; },
    now: () => time, sleep: async (ms) => { time += ms; }, log: () => {},
  };
  return { deps, sent, finished, run: (req = request()) => createInstructorInquiryWorker(deps)(req), suppress: () => { allowed = false; } };
}
Deno.test("worker retries byte-identically and rechecks consent immediately before sending", async () => {
  const t = setup(claim("notice"));
  assert.equal((await t.run()).status, 200);
  const first = t.sent[0];
  t.deps.send = async (mail, key) => { t.sent.push({ mail, key }); throw Error("timeout after acceptance"); };
  await t.run(); assert.deepEqual(t.finished.at(-1), { status: "failed", failure: "ambiguous" });
  t.deps.send = async (mail, key) => { t.sent.push({ mail, key }); return { data: { id: "sent" }, error: null }; };
  t.suppress(); await t.run(); assert.equal(t.sent.length, 2); assert.deepEqual(t.sent[1].mail, t.sent[0].mail); assert.deepEqual(t.finished.at(-1), { status: "suppressed", failure: "superseded" });
  assert.equal(first.key, `instructor-inquiry:notice`);
});

Deno.test("consent suppression sends nothing and the cutoff stays below Resend key reuse", async () => {
  const t = setup(claim("suppressed")); t.suppress(); await t.run();
  assert.equal(t.sent.length, 0); assert.deepEqual(t.finished.at(-1), { status: "suppressed", failure: "superseded" });
  assert.equal(INSTRUCTOR_INQUIRY_MAX_ATTEMPTS, 5); assert.equal(INSTRUCTOR_INQUIRY_EXHAUST_AFTER_HOURS, 23);
});
Deno.test("scheduler secret guards invocation", async () => {
  const t = setup(claim("notice"));
  assert.equal((await t.run(request({ "x-instructor-inquiry-scheduler-secret": "wrong" }))).status, 401);
  assert.equal(t.sent.length, 0);
});
Deno.test("replacement tokens are distinct, deterministic, and never contain message content", async () => {
  const one = { ...claim("replacement"), kind: "guest_replacement" as const, target_type: "guest" as const, facts: { ...facts, inquiry_id: undefined, kind: "guest_replacement" as const }, links: [{ inquiry_id: "q-1", token_hash: "hash-a", expires_at: "2099-01-01T00:00:00Z" }, { inquiry_id: "q-2", token_hash: "hash-b", expires_at: "2099-01-01T00:00:00Z" }] };
  const a = await instructorInquiryLinkToken(linkSecret, one.id, "q-1"), b = await instructorInquiryLinkToken(linkSecret, one.id, "q-2");
  assert.notEqual(a, b); assert.deepEqual([a, b], await Promise.all([instructorInquiryLinkToken(linkSecret, one.id, "q-1"), instructorInquiryLinkToken(linkSecret, one.id, "q-2")]));
  const t = setup(one); await t.run(); assert.equal((t.sent[0].mail.text.match(/#t=/g) ?? []).length, 2);
  const expectedHash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(a))), (byte) => byte.toString(16).padStart(2, "0")).join("");
  let submittedHash = "";
  const originalClaim = t.deps.claim;
  t.deps.claim = async (id, links) => { submittedHash = links[0].token_hash; return originalClaim(id, links); };
  await t.run();
  assert.equal(submittedHash, expectedHash);
});
Deno.test("permanent provider failures are not retried", async () => {
  const t = setup(claim("permanent"));
  t.deps.send = async () => ({ data: null, error: { name: "provider_error" }, httpStatus: 400 });
  await t.run();
  assert.deepEqual(t.finished.at(-1), { status: "failed", failure: "permanent" });
});Deno.test("a provider notice whose recipient lost the role by send time is suppressed", async () => {
  const delegateClaim: InstructorInquiryClaim = { ...claim("delegate-reply"), kind: "provider_reply", target_type: "delegate", facts: { ...facts, kind: "provider_reply" } };
  const t = setup(delegateClaim);
  t.suppress();
  await t.run();
  assert.equal(t.sent.length, 0);
  assert.deepEqual(t.finished.at(-1), { status: "suppressed", failure: "superseded" });
});
