import { describe, expect, it } from "vitest";
import { findAllConflicts, findScheduleConflicts, type Segment } from "./scheduleConflicts";

const seg = (id: string, starts: string, ends: string | null, space: string | null = null, date = "2026-12-20"): Segment => ({
  id,
  local_date: date,
  starts_at: starts,
  ends_at: ends,
  title: `Segment ${id}`,
  space,
});

describe("schedule conflicts", () => {
  it("flags two entries overlapping in the same room", () => {
    const conflicts = findScheduleConflicts(seg("new", "20:00", "22:00", "Main"), [seg("old", "21:00", "23:00", "Main")]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].message).toMatch(/overlaps "Segment old" in the Main/);
  });

  it("treats the same time in different rooms as a parallel track, not a conflict", () => {
    expect(findScheduleConflicts(seg("new", "20:00", "22:00", "Main"), [seg("old", "20:00", "22:00", "Lounge")])).toEqual([]);
  });

  it("only compares entries without a room against each other", () => {
    expect(findScheduleConflicts(seg("new", "20:00", "22:00"), [seg("old", "20:00", "22:00")])).toHaveLength(1);
    expect(findScheduleConflicts(seg("new", "20:00", "22:00"), [seg("old", "20:00", "22:00", "Main")])).toEqual([]);
  });

  it("does not conflict across dates, nor with itself", () => {
    expect(findScheduleConflicts(seg("new", "20:00", "22:00"), [seg("old", "20:00", "22:00", null, "2026-12-21")])).toEqual([]);
    expect(findScheduleConflicts(seg("same", "20:00", "22:00"), [seg("same", "20:00", "22:00")])).toEqual([]);
  });

  it("treats an entry with no end as running to the end of the day", () => {
    expect(findScheduleConflicts(seg("new", "21:00", "22:00"), [seg("open", "19:00", null)])).toHaveLength(1);
  });

  it("allows back-to-back entries that only touch", () => {
    expect(findScheduleConflicts(seg("new", "22:00", "23:00"), [seg("old", "20:00", "22:00")])).toEqual([]);
  });

  it("lists each clashing pair once across a whole day", () => {
    const entries = [seg("a", "20:00", "22:00", "Main"), seg("b", "21:00", "23:00", "Main"), seg("c", "20:00", "22:00", "Lounge")];
    const conflicts = findAllConflicts(entries);
    expect(conflicts).toHaveLength(1); // a and b only; c is another room
  });
});
