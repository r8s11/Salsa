import assert from "node:assert/strict";
import { cityPicksConfirmationEmail } from "./cityPicks.ts";

const base = {
  siteUrl: "https://www.salsasegura.com",
  metroName: "New York City",
  confirmUrl: "https://www.salsasegura.com/functions/v1/city-picks-confirm?t=abc",
  unsubscribeUrl: "https://www.salsasegura.com/functions/v1/city-picks-unsubscribe?t=def",
};

Deno.test("confirmation names the city and carries both links", () => {
  const mail = cityPicksConfirmationEmail(base);
  assert.ok(mail.subject.includes("New York City"));
  assert.ok(mail.html.includes(base.confirmUrl));
  assert.ok(mail.text.includes(base.confirmUrl));
  assert.ok(mail.text.includes(base.unsubscribeUrl), "the opt-out is in the plain text");
  assert.ok(mail.text.includes("https://www.salsasegura.com/calendar"));
  assert.ok(!mail.text.includes("<"), "plain text carries no markup");
});

Deno.test("a name with markup is escaped in the html", () => {
  const mail = cityPicksConfirmationEmail({ ...base, metroName: "<Boston & Co>" });
  assert.ok(!mail.html.includes("<Boston"));
  assert.ok(mail.html.includes("&lt;Boston"));
});

Deno.test("a non-https link is refused", () => {
  assert.throws(() => cityPicksConfirmationEmail({ ...base, confirmUrl: "http://insecure.example/x" }));
});

Deno.test("same city gives the same subject", () => {
  assert.equal(cityPicksConfirmationEmail(base).subject, cityPicksConfirmationEmail({ ...base }).subject);
});
