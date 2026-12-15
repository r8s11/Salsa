import { describe, expect, it } from "vitest";
import { filterAttendees } from "./attendeeFilter";
import type { AttendeeCategory } from "./attendance";

const attendee = (displayName: string, overrides: Partial<{ email: string | null; notes: string | null; category: AttendeeCategory }> = {}) => ({
  displayName,
  email: null,
  notes: null,
  category: "guest" as AttendeeCategory,
  ...overrides,
});

const all = [
  attendee("Ana Cruz", { email: "ana@example.com", category: "instructor" }),
  attendee("Beto Diaz", { notes: "paid at door" }),
  attendee("Carla Ruiz", { category: "comp" }),
];

describe("filterAttendees", () => {
  it("returns everyone with no query and no category", () => {
    expect(filterAttendees(all, "", "all")).toHaveLength(3);
  });

  it("matches the name, email or notes, ignoring case and surrounding space", () => {
    expect(filterAttendees(all, "  ana ", "all").map((a) => a.displayName)).toEqual(["Ana Cruz"]);
    expect(filterAttendees(all, "EXAMPLE", "all").map((a) => a.displayName)).toEqual(["Ana Cruz"]);
    expect(filterAttendees(all, "door", "all").map((a) => a.displayName)).toEqual(["Beto Diaz"]);
  });

  it("narrows by category, alone or with a query", () => {
    expect(filterAttendees(all, "", "instructor").map((a) => a.displayName)).toEqual(["Ana Cruz"]);
    expect(filterAttendees(all, "carla", "comp").map((a) => a.displayName)).toEqual(["Carla Ruiz"]);
    expect(filterAttendees(all, "carla", "instructor")).toEqual([]);
  });

  it("returns nothing when nothing matches, not a fallback list", () => {
    expect(filterAttendees(all, "zzz", "all")).toEqual([]);
  });
});
