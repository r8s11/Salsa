import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { AttendeeStatusBadge } from "./AttendeeStatusBadge";

describe("AttendeeStatusBadge", () => {
  it("shows registration and attendance as separate statements", () => {
    render(<AttendeeStatusBadge registration="confirmed" attendance="checked-in" />);
    const statuses = screen.getAllByRole("status").map((el) => el.textContent);
    expect(statuses).toEqual(["Registered", "Checked in"]);
  });

  it("shows only what is supplied", () => {
    const { rerender } = render(<AttendeeStatusBadge registration="pending" />);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    rerender(<AttendeeStatusBadge attendance="not-checked-in" />);
    expect(screen.getByRole("status")).toHaveTextContent("Not checked in");
  });

  it("never conflates payment or ticket status", () => {
    render(<AttendeeStatusBadge registration="confirmed" attendance="checked-in" />);
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/paid|unpaid|refunded|ticket (valid|used)/i);
  });

  it("distinguishes a reversed check-in", () => {
    render(<AttendeeStatusBadge attendance="check-in-reversed" />);
    expect(screen.getByRole("status")).toHaveTextContent("Check-in reversed");
  });

  it("handles unknown states safely", () => {
    render(<AttendeeStatusBadge registration="transferred" attendance="maybe" />);
    const text = document.body.textContent ?? "";
    expect(text).toContain("Registration state not known");
    expect(text).toContain("Check-in state not known");
  });

  it("renders nothing when no state is supplied", () => {
    const { container } = render(<AttendeeStatusBadge />);
    expect(container).toBeEmptyDOMElement();
  });

  it("uses words, not colour alone", () => {
    render(<AttendeeStatusBadge registration="cancelled" compact />);
    expect(screen.getByRole("status")).toHaveTextContent("Registration cancelled");
    expect(document.querySelector("[data-compact]")).toBeInTheDocument();
  });
});
