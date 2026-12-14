import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  readReturnRoutine,
  removeReturnRoutine,
  routineBookmark,
  routineTimeZone,
  saveReturnRoutine,
} from "./returnRoutine";

const routine = { city: "new-york-city", day: "2026-12-19" };

beforeEach(() => window.localStorage.clear());

describe("return routine", () => {
  it("stores nothing until an explicit save, then reads and removes it", () => {
    expect(readReturnRoutine()).toBeNull();
    expect(saveReturnRoutine(routine)).toBe(true);
    expect(readReturnRoutine()).toEqual(routine);
    removeReturnRoutine();
    expect(readReturnRoutine()).toBeNull();
  });

  it("ignores a malformed stored value", () => {
    window.localStorage.setItem("salsa.return-routine", JSON.stringify({ city: "", day: "soon" }));
    expect(readReturnRoutine()).toBeNull();
  });

  it("survives denied storage and still builds a bookmark", () => {
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("denied"); });
    try {
      expect(saveReturnRoutine(routine)).toBe(false);
    } finally {
      spy.mockRestore();
    }
    // The bookmark carries the choice itself, so it works without storage.
    expect(routineBookmark(routine)).toBe("/calendar?city=new-york-city&week=2026-12-19");
  });

  it("labels the day in the city's zone", () => {
    expect(routineTimeZone("new-york-city")).toBe("America/New_York");
    expect(routineTimeZone("chicago")).toBe("America/Chicago");
    expect(routineTimeZone("not-a-metro")).toBe("America/New_York");
  });
});
