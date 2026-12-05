import assert from "node:assert/strict";
import { instructorInquiryEmail, type InstructorInquiryFacts, type InstructorInquiryNotificationKind } from "./instructorInquiryEmail.ts";
const facts: InstructorInquiryFacts = { instructor_id: "i-1", instructor_slug: "mara", instructor_name: "Mara\nRivera", inquiry_id: "q-1", kind: "provider_new" };
const kinds: InstructorInquiryNotificationKind[] = ["requester_received", "provider_new", "provider_reply", "requester_reply", "guest_replacement"];
Deno.test("every notice is content-free, has no reply-to, and keeps tokens in fragments", () => {
  for (const kind of kinds) {
    const tokens = kind === "guest_replacement" ? ["private-A", "private-B"] : ["private-A"];
    const target = kind === "guest_replacement" || kind === "requester_received" ? "guest" : "provider";
    const email = instructorInquiryEmail(kind, { ...facts, kind }, "https://site.test/path", tokens, target);
    for (const value of [email.subject, email.html, email.text]) {
      assert.ok(!value.includes("reply_to") && !value.includes("?t="));
      assert.ok(!value.includes("Mara\nRivera"));
    }
    const expected = kind === "guest_replacement" || kind === "requester_received" ? tokens.length : 0;
    assert.equal((email.html.match(/#t=/g) ?? []).length, expected);
    assert.equal((email.text.match(/#t=/g) ?? []).length, expected);
    if (kind === "requester_received") assert.match(email.subject, /not reserved/);
    if (kind === "guest_replacement") {
      assert.ok(email.html.indexOf("private-A") < email.html.indexOf("private-B"));
      assert.ok(!email.html.includes("q-1"));
    }
  }
});

Deno.test("requester links route by recipient rather than notification kind", () => {
  for (const kind of ["requester_received", "requester_reply"] as const) {
    const member = instructorInquiryEmail(kind, { ...facts, kind }, "https://site.test", [], "member");
    const guest = instructorInquiryEmail(kind, { ...facts, kind }, "https://site.test", ["private"], "guest");
    assert.match(member.text, /https:\/\/site\.test\/account\/inquiries\/q-1/);
    assert.match(guest.text, /https:\/\/site\.test\/inquiries\/open#t=private/);
  }
});
Deno.test("delegate notices carry a count and a link, never text, a student name or an address", () => {
  const assigned = instructorInquiryEmail("delegate_assigned", { ...facts, inquiry_id: undefined, kind: "delegate_assigned", count: 3 }, "https://site.test", [], "delegate");
  assert.equal(assigned.subject, "3 conversations were assigned to you");
  assert.match(assigned.text, /https:\/\/site\.test\/account\/inquiries(?!\/)/);
  for (const value of [assigned.subject, assigned.html, assigned.text]) {
    assert.ok(!value.includes("@") && !value.includes("#t=") && !value.includes("q-1"));
  }
  const reply = instructorInquiryEmail("provider_reply", { ...facts, kind: "provider_reply" }, "https://site.test", [], "delegate");
  assert.match(reply.text, /https:\/\/site\.test\/account\/assigned-inquiries\/q-1/);
  assert.ok(!reply.text.includes("/host/"));
  const owner = instructorInquiryEmail("provider_reply", { ...facts, kind: "provider_reply" }, "https://site.test", [], "provider");
  assert.match(owner.text, /\/host\/instructors\/i-1\/inquiries\/q-1/);
});
