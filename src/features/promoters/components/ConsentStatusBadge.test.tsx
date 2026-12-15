import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ConsentStatusBadge } from "./ConsentStatusBadge";

describe("ConsentStatusBadge", () => {
  it("shows email and SMS states separately", () => {
    render(<ConsentStatusBadge email={{ state: "opted_in" }} sms={{ state: "opted_out" }} />);
    const badge = screen.getByLabelText("Marketing consent");
    expect(badge).toHaveTextContent("Email: Opted in");
    expect(badge).toHaveTextContent("SMS: Opted out");
  });

  it("never implies permission for an absent or unknown channel", () => {
    render(<ConsentStatusBadge email={{ state: "unknown" }} />);
    const badge = screen.getByLabelText("Marketing consent");
    expect(badge).toHaveTextContent("Email: Consent not known");
    expect(badge).toHaveTextContent("SMS: Consent not known");
    expect(badge.textContent).not.toMatch(/opted in/i);
  });

  it("treats an unrecognized state as not known without echoing it", () => {
    render(<ConsentStatusBadge email={{ state: "maybe" }} />);
    const badge = screen.getByLabelText("Marketing consent");
    expect(badge).not.toHaveTextContent("maybe");
    expect(badge.querySelector("[data-channel='email']")).toHaveAttribute("data-state", "unknown");
  });

  it("shows source and date only when permitted in the detailed variant", () => {
    const consent = { state: "opted_in" as const, source: "Checkout form", date: "2026-11-02" };
    const { rerender } = render(<ConsentStatusBadge email={consent} variant="detailed" canViewSource />);
    expect(screen.getByText(/from Checkout form/)).toBeInTheDocument();
    expect(screen.getByText(/2026-11-02/)).toBeInTheDocument();
    rerender(<ConsentStatusBadge email={consent} variant="detailed" />);
    expect(screen.queryByText(/Checkout form/)).not.toBeInTheDocument();
    rerender(<ConsentStatusBadge email={consent} />);
    expect(screen.queryByText(/Checkout form/)).not.toBeInTheDocument();
  });

  it("uses explicit labels rather than color alone", () => {
    render(<ConsentStatusBadge email={{ state: "opted_out" }} sms={{ state: "opted_in" }} />);
    const badge = screen.getByLabelText("Marketing consent");
    expect(badge.textContent).toMatch(/Email: Opted out/);
    expect(badge.textContent).toMatch(/SMS: Opted in/);
    expect(badge.querySelector("[data-channel='email']")).toHaveAttribute("data-state", "opted_out");
  });
});
