import { describe, expect, it } from "vitest";
import { workspaceSections } from "./workspaceSections";

const keys = (...args: Parameters<typeof workspaceSections>) => workspaceSections(...args).map((section) => section.key);

describe("workspaceSections", () => {
  it("links the private inquiries inbox for an instructor's owner only", () => {
    expect(keys("instructor", "i1", "owner")).toContain("inquiries");
    for (const role of ["manager", "editor", "admin"] as const) expect(keys("instructor", "i1", role)).not.toContain("inquiries");
    for (const kind of ["school", "venue", "dj"] as const) expect(keys(kind, "x1", "owner")).not.toContain("inquiries");
  });

  it("offers the professional profile to instructor owners, managers and admins only", () => {
    for (const role of ["owner", "manager", "admin"] as const) expect(keys("instructor", "i1", role)).toContain("professional");
    expect(keys("instructor", "i1", "editor")).not.toContain("professional");
    for (const kind of ["school", "venue", "dj"] as const) expect(keys(kind, "x1", "owner")).not.toContain("professional");
  });
});
