import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { TicketStatusBadge } from "./TicketStatusBadge";

describe("TicketStatusBadge", () => {
  it.each([
    ["pending", "Pending"],
    ["confirmed", "Confirmed"],
    ["cancelled", "Cancelled"],
    ["expired", "Expired"],
  ] as const)("labels %s in words", (status, label) => {
    render(<TicketStatusBadge status={status} />);
    expect(screen.getByRole("status")).toHaveTextContent(label);
  });

  it("does not reuse payment, registration or check-in wording", () => {
    render(<TicketStatusBadge status="confirmed" />);
    const text = screen.getByRole("status").textContent ?? "";
    expect(text).not.toMatch(/paid|checked in|attended|registered/i);
  });

  it("falls back safely for a future status", () => {
    render(<TicketStatusBadge status="transferred" />);
    const badge = screen.getByRole("status");
    expect(badge).toHaveTextContent("Status: transferred");
    expect(badge).toHaveAttribute("data-status", "other");
  });

  it("supports a compact display", () => {
    render(<TicketStatusBadge status="pending" compact />);
    expect(screen.getByRole("status")).toHaveAttribute("data-compact", "true");
  });
});
