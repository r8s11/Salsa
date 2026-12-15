import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { PromoterStatusBadge } from "./PromoterStatusBadge";

describe("PromoterStatusBadge", () => {
  it.each([
    ["invited", "Invited"],
    ["applied", "Application received"],
    ["active", "Active"],
    ["paused", "Paused"],
    ["declined", "Declined"],
    ["ended", "Ended"],
  ] as const)("labels %s in words beside an icon", (status, text) => {
    render(<PromoterStatusBadge status={status} />);
    const badge = screen.getByRole("status");
    expect(badge).toHaveTextContent(text);
    expect(badge.querySelector("[aria-hidden='true']")).toBeInTheDocument();
  });

  it("handles an unrecognized status without inventing a meaning", () => {
    render(<PromoterStatusBadge status="probation" />);
    const badge = screen.getByRole("status");
    expect(badge).toHaveTextContent("Status not recognized");
    expect(badge).toHaveAttribute("data-status", "other");
    expect(badge.textContent).not.toMatch(/probation/i);
  });

  it("supports compact and regular sizes", () => {
    const { rerender } = render(<PromoterStatusBadge status="active" />);
    expect(screen.getByRole("status")).toHaveAttribute("data-size", "regular");
    rerender(<PromoterStatusBadge status="active" size="compact" />);
    expect(screen.getByRole("status")).toHaveAttribute("data-size", "compact");
  });
});
