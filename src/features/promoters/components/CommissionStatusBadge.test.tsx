import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { CommissionStatusBadge } from "./CommissionStatusBadge";

describe("CommissionStatusBadge", () => {
  it.each([
    ["pending", "Commission pending"],
    ["approved", "Commission approved"],
    ["paid", "Commission paid"],
    ["disputed", "Commission disputed"],
    ["reversed", "Commission reversed"],
    ["declined", "Commission declined"],
  ] as const)("labels %s in commission terms", (status, text) => {
    render(<CommissionStatusBadge status={status} />);
    const badge = screen.getByRole("status");
    expect(badge).toHaveTextContent(text);
    expect(badge.querySelector("[aria-hidden='true']")).toBeInTheDocument();
  });

  it("reads as commission status, not promoter, ticket or payment status", () => {
    render(<CommissionStatusBadge status="paid" />);
    const badge = screen.getByRole("status");
    expect(badge).toHaveAccessibleName("Commission status");
    expect(badge.textContent).toMatch(/Commission/);
    expect(badge.textContent).not.toMatch(/ticket|order|promoter/i);
  });

  it("does not reclassify an unknown value", () => {
    render(<CommissionStatusBadge status="on_hold" />);
    const badge = screen.getByRole("status");
    expect(badge).toHaveTextContent("Commission status not recognized");
    expect(badge).toHaveAttribute("data-status", "other");
    expect(badge.textContent).not.toMatch(/on_hold|pending/);
  });

  it("supports compact and standard sizes", () => {
    const { rerender } = render(<CommissionStatusBadge status="paid" />);
    expect(screen.getByRole("status")).toHaveAttribute("data-size", "standard");
    rerender(<CommissionStatusBadge status="paid" size="compact" />);
    expect(screen.getByRole("status")).toHaveAttribute("data-size", "compact");
  });
});
