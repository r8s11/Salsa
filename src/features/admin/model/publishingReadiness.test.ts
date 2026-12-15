import { describe, expect, it } from "vitest";
import { publishingReadiness } from "./publishingReadiness";

describe("publishingReadiness", () => {
  it("is not ready while a required field is missing, and says what blocks", () => {
    const readiness = publishingReadiness([
      { issue: "title", tier: "required" },
      { issue: "location", tier: "recommended" },
    ]);
    expect(readiness.ready).toBe(false);
    expect(readiness.blocking.map((item) => item.message)).toEqual(["Add an event title."]);
    expect(readiness.advisory.map((item) => item.label)).toEqual(["Venue/location"]);
  });

  it("is ready with only recommendations left: they never block", () => {
    const readiness = publishingReadiness([
      { issue: "event_time", tier: "recommended" },
      { issue: "image_url", tier: "optional" },
    ]);
    expect(readiness.ready).toBe(true);
    expect(readiness.blocking).toEqual([]);
    expect(readiness.advisory).toHaveLength(2);
  });

  it("is ready with nothing left", () => {
    expect(publishingReadiness([])).toEqual({ ready: true, blocking: [], advisory: [] });
  });

  it("falls back to the issue name for an unknown gap", () => {
    const readiness = publishingReadiness([{ issue: "mystery", tier: "required" }]);
    expect(readiness.blocking[0]).toMatchObject({ label: "mystery", kind: "blocking" });
  });
});
