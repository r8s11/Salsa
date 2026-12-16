import { render } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import * as Components from "./index";

describe("phase3 smoke", () => {
  it("renders all components", () => {
    const keys = Object.keys(Components);
    for (const k of keys) {
      const Comp = Components[k as keyof typeof Components] as (props?: unknown) => unknown;
      if (typeof Comp === "function") {
        const { unmount } = render(Comp({}) as never);
        unmount();
      }
    }
    expect(keys.length).toBeGreaterThan(0);
  });
});
