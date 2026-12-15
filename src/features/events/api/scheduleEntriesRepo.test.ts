import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createScheduleEntry,
  deleteScheduleEntry,
  fetchScheduleEntries,
  reorderScheduleEntries,
  updateScheduleEntry,
} from "./scheduleEntriesRepo";

const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("../../../lib/supabase", () => ({ supabase: { from: (...args: unknown[]) => mocks.from(...args) } }));

type Result = { data: unknown; error: { message: string } | null };

/** A chain recording the filters applied, resolving to `result` at the end. */
function chain(result: Result) {
  const calls: [string, ...unknown[]][] = [];
  const builder: Record<string, unknown> = {};
  for (const method of ["select", "eq", "order", "insert", "update", "delete", "single"]) {
    builder[method] = vi.fn((...args: unknown[]) => {
      calls.push([method, ...args]);
      return builder;
    });
  }
  builder.then = (resolve: (value: Result) => unknown) => resolve(result);
  return { builder, calls };
}

beforeEach(() => mocks.from.mockReset());

describe("scheduleEntriesRepo", () => {
  it("reads one event's entries in explicit order", async () => {
    const { builder, calls } = chain({ data: [{ id: "s1" }], error: null });
    mocks.from.mockReturnValue(builder);
    await expect(fetchScheduleEntries("ev-1")).resolves.toEqual([{ id: "s1" }]);
    expect(mocks.from).toHaveBeenCalledWith("event_schedule_entries");
    expect(calls).toEqual([
      ["select", expect.any(String)],
      ["eq", "event_id", "ev-1"],
      ["order", "local_date"],
      ["order", "sort_order"],
    ]);
  });

  it("appends a new entry after the last one", async () => {
    const list = chain({ data: [{ sort_order: 0 }, { sort_order: 4 }], error: null });
    const inserted = chain({ data: { id: "s-new", sort_order: 5 }, error: null });
    mocks.from.mockReturnValueOnce(list.builder).mockReturnValueOnce(inserted.builder);
    const created = await createScheduleEntry("ev-1", { local_date: "2026-12-20", starts_at: "10:00", title: "Class" });
    expect(created).toMatchObject({ id: "s-new" });
    const insert = inserted.calls.find((call) => call[0] === "insert");
    expect(insert?.[1]).toMatchObject({ event_id: "ev-1", sort_order: 5, title: "Class" });
  });

  it("updates and deletes only within the parent event", async () => {
    const updated = chain({ data: { id: "s1" }, error: null });
    mocks.from.mockReturnValueOnce(updated.builder);
    await updateScheduleEntry("ev-1", "s1", { title: "Moved to 11:00" });
    expect(updated.calls).toEqual([
      ["update", { title: "Moved to 11:00" }],
      ["eq", "id", "s1"],
      ["eq", "event_id", "ev-1"],
      ["select", expect.any(String)],
      ["single"],
    ]);

    const removed = chain({ data: null, error: null });
    mocks.from.mockReturnValueOnce(removed.builder);
    await deleteScheduleEntry("ev-1", "s1");
    expect(removed.calls).toEqual([["delete"], ["eq", "id", "s1"], ["eq", "event_id", "ev-1"]]);
  });

  it("reorders by writing each index under the event filter", async () => {
    const writes = ["a", "b", "c"].map(() => chain({ data: null, error: null }));
    for (const write of writes) mocks.from.mockReturnValueOnce(write.builder);
    await reorderScheduleEntries("ev-1", ["c", "a", "b"]);
    expect(writes.map((write) => write.calls)).toEqual([
      [["update", { sort_order: 0 }], ["eq", "id", "c"], ["eq", "event_id", "ev-1"]],
      [["update", { sort_order: 1 }], ["eq", "id", "a"], ["eq", "event_id", "ev-1"]],
      [["update", { sort_order: 2 }], ["eq", "id", "b"], ["eq", "event_id", "ev-1"]],
    ]);
  });

  it("surfaces the server's message, e.g. an overlap refusal", async () => {
    mocks.from.mockReturnValue(chain({ data: null, error: { message: 'This segment overlaps "Class"' } }).builder);
    await expect(
      createScheduleEntry("ev-1", { local_date: "2026-12-20", starts_at: "10:00", title: "Clash" })
    ).rejects.toThrow(/overlaps/);
  });
});
