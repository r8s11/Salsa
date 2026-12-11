import assert from "node:assert/strict";
import {
  createMemberEngagementWorker,
  type MemberEngagementRow,
  type MemberEngagementWorkerDependencies,
} from "./memberEngagementWorker.ts";

const secret = "e".repeat(32),
  id = "00000000-0000-4000-8000-000000000001",
  token = "00000000-0000-4000-8000-000000000002",
  unsubscribe = "00000000-0000-4000-8000-000000000003";
const row: MemberEngagementRow = {
  id,
  category: "instructor_announcements",
  facts: { instructor_name: "Ari Rivera", instructor_slug: "ari-rivera" },
  attempts: 0,
  created_at: "2026-12-10T12:00:00Z",
};

function setup(overrides: Partial<MemberEngagementWorkerDependencies> = {}) {
  const sent: Array<{ email: { to: string; subject: string; text: string; headers: Record<string, string> }; key: string }> = [];
  const finished: string[] = [];
  const deps: MemberEngagementWorkerDependencies = {
    secret,
    siteUrl: "https://www.salsasegura.com",
    unsubscribeUrl: "https://db.example.test/functions/v1/member-email-unsubscribe",
    from: "Salsa <hello@example.test>",
    now: () => Date.parse("2026-12-10T12:05:00Z"),
    sleep: async () => {},
    due: async () => [row],
    claim: async () => ({
      id,
      token,
      category: "instructor_announcements",
      recipient_email: "member@example.test",
      facts: row.facts,
      unsubscribe_token: unsubscribe,
    }),
    allowed: async () => true,
    send: async (email, key) => {
      sent.push({ email, key });
      return { data: { id: "provider-1" }, error: null };
    },
    finish: async (_id, _token, status) => {
      finished.push(status);
      return true;
    },
    log: () => {},
    ...overrides,
  };
  return {
    deps,
    sent,
    finished,
    run: (request?: Request) =>
      createMemberEngagementWorker(deps)(
        request ??
          new Request("https://worker.test", {
            method: "POST",
            headers: { "x-member-engagement-scheduler-secret": secret },
            body: JSON.stringify({ to: "attacker@evil.test" }),
          }),
      ),
  };
}

Deno.test("scheduler rejects unauthenticated and misconfigured requests without loading rows", async () => {
  const unauthenticated = setup({
    due: () => {
      throw Error("must not query");
    },
  });
  assert.equal(
    (await unauthenticated.run(new Request("https://worker.test", { method: "POST" }))).status,
    401,
  );
  assert.equal((await unauthenticated.run(new Request("https://worker.test", { method: "GET" }))).status, 405);
  unauthenticated.deps.secret = "short";
  assert.equal((await unauthenticated.run()).status, 503);
  const misconfigured = setup({ siteUrl: "http://www.salsasegura.com" });
  assert.equal((await misconfigured.run()).status, 503);
  assert.equal(unauthenticated.sent.length + misconfigured.sent.length, 0);
});

Deno.test("one row sends one mail to the claimed recipient with a stable key and one-click opt-out", async () => {
  const t = setup();
  assert.equal((await t.run()).status, 200);
  const delivery = t.sent[0];
  assert.equal(delivery.email.to, "member@example.test");
  assert.match(delivery.email.subject, /Ari Rivera/);
  assert.match(delivery.email.text, /https:\/\/www\.salsasegura\.com\/i\/ari-rivera/);
  assert.doesNotMatch(delivery.email.text, /inquiry (id|message)|reply from|#t=/i, "no private inquiry text or token");
  assert.equal(
    delivery.email.headers["List-Unsubscribe"],
    `<https://db.example.test/functions/v1/member-email-unsubscribe?t=${unsubscribe}>`,
  );
  assert.equal(delivery.key, `instructor_announcements:${id}`);
  assert.deepEqual(t.finished, ["sent"]);
});

Deno.test("a revoked recipient suppresses instead of sending", async () => {
  const t = setup({ allowed: async () => false });
  await t.run();
  assert.equal(t.sent.length, 0);
  assert.deepEqual(t.finished, ["suppressed"]);
});

Deno.test("a provider failure is retried as transient and exhausted at the attempt cap", async () => {
  for (
    const [attempts, expected] of [[0, "transient"], [4, "exhausted"]] as const
  ) {
    const failures: Array<string | null> = [];
    const t = setup({
      due: async () => [{ ...row, attempts }],
      send: async () => ({ data: null, error: { name: "provider_error" }, httpStatus: 503 }),
      finish: async (_id, _token, status, _provider, failure) => {
        failures.push(`${status}:${failure}`);
        return true;
      },
    });
    await t.run();
    assert.equal(t.sent.length, 0);
    assert.deepEqual(failures, [`failed:${expected}`]);
  }
});

Deno.test("a thrown provider call finishes failed with ambiguous, never sent", async () => {
  const failures: Array<string | null> = [];
  const t = setup({
    send: async () => {
      throw new Error("network_error");
    },
    finish: async (_id, _token, _status, _provider, failure) => {
      failures.push(failure);
      return true;
    },
  });
  await t.run();
  assert.deepEqual(failures, ["ambiguous"]);
});
