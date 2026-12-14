import { describe, expect, it } from "vitest";
import type { ScheduleXEvent } from "./types";
import { soloConfidence } from "./soloConfidence";

const base: ScheduleXEvent = {
  id: "a",
  title: "Night",
  start: "2026-12-20 20:00",
  end: "2026-12-21 00:00",
  calendarId: "class",
};
const cue = (event: ScheduleXEvent, id: string) => soloConfidence(event).find((c) => c.id === id)!;

describe("soloConfidence", () => {
  it("marks a class as a class and lists beginner only when the attribute exists", () => {
    expect(cue(base, "class")).toMatchObject({ state: "yes", value: "Yes" });
    expect(cue(base, "beginner")).toMatchObject({ state: "not_listed", value: "Not listed" });
    expect(cue({ ...base, eventAttributes: ["Beginner-Friendly"] }, "beginner")).toMatchObject({ state: "yes" });
  });

  it("never says a partner is not required without an explicit note", () => {
    expect(cue(base, "partner")).toMatchObject({ state: "not_listed", value: "Not listed" });
    expect(cue({ ...base, practicalFacts: { arrival: "No partner required, we rotate." } }, "partner")).toMatchObject({ value: "Not required" });
    expect(cue({ ...base, description: "Bring a partner for this one." }, "partner")).toMatchObject({ value: "Required" });
  });

  it("marks a social as not a class", () => {
    expect(cue({ ...base, calendarId: "social" }, "class")).toMatchObject({ state: "no", value: "No" });
  });
});
