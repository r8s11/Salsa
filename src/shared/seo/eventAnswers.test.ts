import { describe, expect, it } from "vitest";
import "temporal-polyfill/global";
import { buildEventAnswers, eventAnswerSummary, eventHasFlyer, whenLabel } from "./eventAnswers.mjs";

const night = (over = {}) => ({
  title: "Friday Social",
  event_date: "2026-12-19T01:00:00.000Z",
  event_type: "social",
  event_types: ["social", "live_music"],
  city: "new-york-city",
  location: "The Copper Room",
  address: "288 Green St",
  host: "Copper Room Events",
  price_type: "paid",
  price_amount: 15,
  taxonomy_terms: [
    { name: "Salsa", category: "dance_style" },
    { name: "Bachata", category: "dance_style" },
    { name: "Beginner-Friendly", category: "event_attribute" },
  ],
  ...over,
});

const byId = (event: Parameters<typeof buildEventAnswers>[0]) => Object.fromEntries(buildEventAnswers(event).map((answer) => [answer.id, answer.answer]));

describe("whenLabel", () => {
  it("names the day and clock in the given zone, and says which zone", () => {
    expect(whenLabel(night(), "America/New_York")).toBe("Friday, December 18, 2026 at 8:00 PM (America/New_York)");
    expect(whenLabel(night(), "America/Los_Angeles")).toBe("Friday, December 18, 2026 at 5:00 PM (America/Los_Angeles)");
  });

  it("returns nothing for an unusable date instead of today's date", () => {
    expect(whenLabel({ event_date: "soon" }, "America/New_York")).toBe("");
  });
});

describe("buildEventAnswers", () => {
  it("answers what, when, where, cost, type, styles and who from recorded facts", () => {
    const answers = byId(night());
    expect(answers.what).toBe("Friday Social");
    expect(answers.when).toBe("Friday, December 18, 2026 at 8:00 PM (America/New_York)");
    expect(answers.where).toBe("The Copper Room, 288 Green St, New York City");
    expect(answers.cost).toBe("$15");
    expect(answers.type).toBe("Social, Live Music");
    expect(answers.styles).toBe("Salsa, Bachata");
    expect(answers.who).toBe("Copper Room Events");
  });

  it("prefers the linked venue and organizer names over typed text", () => {
    const answers = byId(
      night({ public_entities: { venue: { name: "Copper Room" }, organizer: { name: "CRE" } } })
    );
    expect(answers.where).toContain("Copper Room");
    expect(answers.who).toBe("CRE");
  });

  it("omits every answer the record does not support", () => {
    const answers = byId(
      night({
        price_type: null,
        taxonomy_terms: [],
        host: null,
        location: null,
        address: null,
        public_entities: null,
        event_types: [],
        event_type: "social",
      })
    );
    for (const id of ["cost", "styles"]) expect(answers[id], id).toBeUndefined();
  });

  it("says free only when the record says free, and never invents a currency", () => {
    expect(byId(night({ price_type: "free", price_amount: null })).cost).toBe("Free");
    expect(byId(night({ price_type: "paid", price_amount: null })).cost).toBeUndefined();
  });

  it("includes access details only when recorded", () => {
    expect(byId(night()).accessibility).toBeUndefined();
    expect(byId(night({ accessibility_note: "Step-free entrance on Green St." })).accessibility).toBe(
      "Step-free entrance on Green St."
    );
  });

  it("never answers a question with a default", () => {
    const answers = buildEventAnswers(night());
    expect(answers.every((answer) => answer.answer.length > 0)).toBe(true);
    expect(JSON.stringify(answers)).not.toMatch(/four hours|4 hours/);
  });
});

describe("eventAnswerSummary", () => {
  it("joins the first answers after the title, and nothing when there are none", () => {
    expect(eventAnswerSummary(night())).toBe("Friday, December 18, 2026 at 8:00 PM (America/New_York) · The Copper Room, 288 Green St, New York City");
    expect(eventAnswerSummary({ title: "Bare" })).toBe("");
  });
});

describe("eventHasFlyer", () => {
  it("is true only for a usable http(s) flyer", () => {
    expect(eventHasFlyer({ image_url: "https://images.example.com/a.jpg" })).toBe(true);
    expect(eventHasFlyer({ image_url: "data:image/png;base64,xx" })).toBe(false);
    expect(eventHasFlyer({})).toBe(false);
  });
});
