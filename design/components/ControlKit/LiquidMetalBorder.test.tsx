import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { LiquidMetalBorder } from "./LiquidMetalBorder";

describe("LiquidMetalBorder", () => {
  it("stays hidden and out of the accessibility tree when inactive", () => {
    const { container } = render(<LiquidMetalBorder active={false} />);
    const border = container.querySelector(".liquid-metal-border");
    expect(border).not.toBeNull();
    expect(border).toHaveAttribute("aria-hidden", "true");
    expect(border).not.toHaveAttribute("data-active");
  });

  it("marks itself active for the caller's focus state", () => {
    const { container } = render(<LiquidMetalBorder active />);
    expect(container.querySelector(".liquid-metal-border")).toHaveAttribute("data-active");
    expect(container.querySelector(".liquid-metal-border__material")).not.toBeNull();
  });
});
