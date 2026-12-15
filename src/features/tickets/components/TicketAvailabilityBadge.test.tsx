import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { TicketAvailabilityBadge } from "./TicketAvailabilityBadge";

describe("TicketAvailabilityBadge", () => {
  it.each([
    ["available", "Available"],
    ["limited", "Limited availability"],
    ["sold-out", "Sold out"],
    ["not-yet-on-sale", "Not yet on sale"],
    ["sales-ended", "Sales ended"],
    ["unavailable", "Unavailable"],
  ] as const)("labels %s in words", (state, label) => {
    render(<TicketAvailabilityBadge state={state} />);
    expect(screen.getByRole("status")).toHaveTextContent(label);
  });

  it("falls back to the supplied state for an unknown value", () => {
    render(<TicketAvailabilityBadge state="paused" />);
    const badge = screen.getByRole("status");
    expect(badge).toHaveTextContent("paused");
    expect(badge).toHaveAttribute("data-state", "unknown");
  });

  it("prefers the parent's label and shows optional detail", () => {
    render(<TicketAvailabilityBadge state="limited" label="Few left" detail="2 of 10" />);
    expect(screen.getByRole("status")).toHaveTextContent("Few left 2 of 10");
  });

  it("supports compact and regular sizes", () => {
    const { rerender } = render(<TicketAvailabilityBadge state="available" />);
    expect(screen.getByRole("status").className).toContain("--regular");
    rerender(<TicketAvailabilityBadge state="available" size="compact" />);
    expect(screen.getByRole("status").className).toContain("--compact");
  });
});
