import { describe, expect, it } from "vitest";
import type { ScheduleXEvent } from "./types";
import { addToComparison, buildComparison, compareEventFacts, removeFromComparison } from "./eventComparison";

const base: ScheduleXEvent = {
  id: "a",
  title: "Social A",
  start: "2026-12-20 20:00",
  end: "2026-12-21 00:00",
  calendarId: "social",
  location: "Studio Azul",
  priceType: "free",
  danceStyles: ["salsa", "bachata"],
};
const fact = (event: ScheduleXEvent, field: string) => compareEventFacts(event).find((f) => f.field === field)!;

describe("compareEventFacts", () => {
  it("keeps a recorded free price, amount and facts", () => {
    expect(fact(base, "cost")).toMatchObject({ state: "known", value: "Free" });
    expect(fact(base, "style")).toMatchObject({ state: "known", value: "salsa, bachata" });
    expect(fact(base, "venue")).toMatchObject({ state: "known", value: "Studio Azul" });
    expect(fact(base, "date")).toMatchObject({ state: "known", value: "2026-12-20 20:00" });
  });

  it("never labels an unrecorded price as free", () => {
    expect(fact({ ...base, priceType: undefined, priceAmount: undefined }, "cost")).toEqual({ field: "cost", state: "unknown", value: "Not listed" });
    expect(fact({ ...base, priceType: "paid", priceAmount: 15 }, "cost")).toMatchObject({ state: "known", value: "$15" });
  });

  it("marks a missing style or venue as unknown, not as a rank", () => {
    const sparse = { ...base, location: undefined, danceStyles: [] } as ScheduleXEvent;
    expect(fact(sparse, "style").state).toBe("unknown");
    expect(fact(sparse, "venue").state).toBe("unknown");
  });
});

describe("addToComparison", () => {
  const ev = (id: string, start: string): ScheduleXEvent => ({ ...base, id, start });

  it("orders by start time and caps at three", () => {
    let list: ScheduleXEvent[] = [];
    for (const e of [ev("b", "2026-12-21 20:00"), ev("a", "2026-12-20 20:00"), ev("d", "2026-12-24 20:00"), ev("c", "2026-12-22 20:00")]) {
      list = addToComparison(list, e);
    }
    expect(list.map((e) => e.id)).toEqual(["a", "b", "c"]);
  });

  it("ignores a repeated event so it never hides another", () => {
    const list = addToComparison([ev("a", "2026-12-20 20:00")], ev("a", "2026-12-20 20:00"));
    expect(list).toHaveLength(1);
  });

  it("removes any one event and keeps the rest", () => {
    const list = [ev("a", "2026-12-20 20:00"), ev("b", "2026-12-21 20:00")];
    expect(removeFromComparison(list, "a").map((e) => e.id)).toEqual(["b"]);
    expect(removeFromComparison(list, "missing")).toHaveLength(2);
  });
});

describe("buildComparison", () => {
  it("gives one sorted comparison per event with a start-time key", () => {
    const rows = buildComparison([
      { ...base, id: "later", start: "2026-12-22 20:00" },
      { ...base, id: "earlier", start: "2026-12-20 20:00" },
    ]);
    expect(rows.map((r) => r.event.id)).toEqual(["earlier", "later"]);
    expect(rows.map((r) => r.sortKey)).toEqual(["2026-12-20 20:00", "2026-12-22 20:00"]);
  });
});
