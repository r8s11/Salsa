import assert from "node:assert/strict";
import { memberEngagementEmail } from "./memberEngagementEmail.ts";

const facts = {
  instructor_name: "Ana <Dance>",
  instructor_slug: "ana-dance",
  event_title: "Salsa & Steps",
  event_start: "2026-11-13T01:00:00Z",
  time_zone: "America/Chicago",
  event_slug: "salsa-steps",
  private_message: "PRIVATE INQUIRY TEXT",
};
const site = "https://www.salsasegura.com";
const unsubscribe = "https://example.test/unsubscribe?t=token";

Deno.test("lesson reminder renders the source-zone time and public event link without private text", () => {
  const mail = memberEngagementEmail("lesson_reminders", facts, site, unsubscribe);
  for (const body of [mail.text, mail.html]) {
    assert.match(body, /Nov 12, 2026/);
    assert.match(body, /7:00 PM/);
    assert.match(body, /America\/Chicago/);
    assert.match(body, /https:\/\/www\.salsasegura\.com\/events\/salsa-steps/);
    assert.doesNotMatch(body, /PRIVATE INQUIRY TEXT/);
    assert.doesNotMatch(body, /not a reservation or a confirmed time/);
  }
  assert.match(mail.text, /Ana <Dance>/);
  assert.match(mail.text, /Salsa & Steps/);
  assert.match(mail.html, /Ana &lt;Dance&gt;/);
  assert.match(mail.html, /Salsa &amp; Steps/);
  assert.match(mail.html, /https:\/\/example\.test\/unsubscribe\?t=token/);
  assert.equal(mail.headers["List-Unsubscribe"], `<${unsubscribe}>`);
  assert.equal(mail.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
});

Deno.test("lesson reminders reject missing, malformed or ambiguous facts", () => {
  for (const invalid of [
    { instructor_name: " " }, { instructor_name: undefined },
    { instructor_slug: "../other" }, { instructor_slug: undefined },
    { event_title: "\n " }, { event_title: undefined },
    { event_start: undefined }, { event_start: "2026-11-13T01:00:00" },
    { event_start: "2026-02-30T01:00:00Z" }, { event_start: "not a date" },
    { time_zone: undefined }, { time_zone: "Invalid/Zone" },
    { event_slug: undefined }, { event_slug: "../private" },
  ]) {
    assert.throws(() => memberEngagementEmail("lesson_reminders", { ...facts, ...invalid }, site, unsubscribe));
  }
});

Deno.test("other engagement categories retain their existing content", () => {
  const mail = memberEngagementEmail("instructor_announcements", facts, site, unsubscribe);
  assert.match(mail.text, /not a reservation or a confirmed time/);
  assert.match(mail.text, /https:\/\/www\.salsasegura\.com\/i\/ana-dance/);
  assert.doesNotMatch(mail.text, /Salsa & Steps/);
});
