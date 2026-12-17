import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useNoindex } from "./useNoindex";

afterEach(() => {
  cleanup();
  document.querySelector('meta[name="robots"]')?.remove();
});

describe("useNoindex", () => {
  it("marks the mounted route noindex and restores the shell directive on unmount", () => {
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "index, follow";
    document.head.append(robots);

    const { unmount } = renderHook(() => useNoindex());
    expect(robots.content).toBe("noindex, follow");

    unmount();
    expect(robots.content).toBe("index, follow");
  });

  it("removes the tag it created when the shell had none", () => {
    expect(document.querySelector('meta[name="robots"]')).toBeNull();

    const { unmount } = renderHook(() => useNoindex());
    expect(document.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe(
      "noindex, follow"
    );

    unmount();
    expect(document.querySelector('meta[name="robots"]')).toBeNull();
  });
});
