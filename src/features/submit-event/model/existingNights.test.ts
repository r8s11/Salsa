import { describe, expect, it } from "vitest";
import type { DatabaseEvent } from "../../events/model/types";
import { canLookUpNights, findExistingNights, nightLookupWindow, type NightDraft } from "./existingNights";

const event = (overrides: Partial<DatabaseEvent>): DatabaseEvent =>
  ({
    id: "e1",
    title: "Noche Caliente",
    event_date: "2026-07-19T00:00:00Z", // 8pm 18 July in New York
    location: "Copacabana",
    venue_id: null,
    status: "approved",
    city: "new-york-city",
    ...overrides,
  }) as DatabaseEvent;

const draft: NightDraft = {
  title: "Noche Caliente Salsa Social",
  city: "new-york-city",
  event_date: "2026-07-18",
  location: "",
  venue_id: "",
};

describe("findExistingNights", () => {
  it("matches a public night on the same local date by title words", () => {
    const [match] = findExistingNights([event({})], draft);
    expect(match).toMatchObject({ time: "20:00", similarTitle: true, sameVenue: false });
  });

  it("uses the event's local date, not the UTC date", () => {
    expect(findExistingNights([event({ event_date: "2026-07-18T03:00:00Z" })], draft)).toEqual([]);
  });

  it("never offers non-public events", () => {
    for (const status of ["draft", "pending", "rejected", "cancelled"] as const) {
      expect(findExistingNights([event({ status })], draft)).toEqual([]);
    }
  });

  it("does not match on shared dance words alone", () => {
    expect(findExistingNights([event({ title: "Bachata Social Night" })], draft)).toEqual([]);
  });

  it("matches the same linked venue and ranks it first", () => {
    const nights = findExistingNights(
      [
        event({ id: "early", event_date: "2026-07-18T23:00:00Z" }),
        event({ id: "room-b", title: "Kizomba Room", venue_id: "v1", event_date: "2026-07-19T01:00:00Z" }),
      ],
      { ...draft, venue_id: "v1" }
    );
    expect(nights.map((night) => [night.event.id, night.sameVenue])).toEqual([
      ["room-b", true],
      ["early", false],
    ]);
  });

  it("matches a typed venue name loosely", () => {
    const [match] = findExistingNights([event({ title: "Other" })], { ...draft, title: "", location: "The Copacabana NYC" });
    expect(match?.sameVenue).toBe(true);
  });

  it("ignores other metros", () => {
    expect(findExistingNights([event({ city: "chicago" })], draft)).toEqual([]);
  });
});

describe("lookup inputs", () => {
  it("needs a metro, a full date and a title or venue", () => {
    expect(canLookUpNights(draft)).toBe(true);
    expect(canLookUpNights({ ...draft, event_date: "2026-07" })).toBe(false);
    expect(canLookUpNights({ ...draft, title: "", location: "" })).toBe(false);
  });

  it("spans the local day with a day of slack each side", () => {
    expect(nightLookupWindow("new-york-city", "2026-07-18")).toEqual({
      startISO: "2026-07-17T04:00:00Z",
      endISO: "2026-07-20T04:00:00Z",
    });
  });
});
