import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { RegistrationSuccessPage } from "./RegistrationSuccessPage";

const TICKET = { id: "t1", eventTitle: "Noche", date: "Dec 20", venue: "Hall", status: "confirmed", qrValue: "qr-1" };

describe("RegistrationSuccessPage", () => {
  it("claims success only for a confirmed state", () => {
    const { rerender } = render(<RegistrationSuccessPage state="pending" backHref="/e/1" />);
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveTextContent(/registered$/);
    expect(screen.getByText(/not final yet/)).toBeInTheDocument();
    rerender(<RegistrationSuccessPage state="confirmed" backHref="/e/1" />);
    expect(screen.getByRole("heading", { level: 1, name: "You’re registered" })).toBeInTheDocument();
  });

  it("shows the issued tickets on a confirmed page", () => {
    render(<RegistrationSuccessPage state="confirmed" eventTitle="Noche" eventWhen="Dec 20 · 9 PM" venue="Hall" reference="R-7" tickets={[TICKET]} deliveryNote="Check your email." backHref="/e/1" />);
    expect(screen.getByRole("heading", { level: 2, name: "Noche" })).toBeInTheDocument();
    expect(screen.getByText("Reference: R-7")).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Ticket for Noche" })).toBeInTheDocument();
    expect(screen.getByText("Check your email.")).toBeInTheDocument();
  });

  it("does not claim success when tickets did not load, and offers a retry", () => {
    const onRetryTickets = vi.fn();
    render(<RegistrationSuccessPage state="retrieval-error" onRetryTickets={onRetryTickets} backHref="/e/1" tickets={[TICKET]} />);
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveTextContent(/You’re registered/);
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Load my tickets again" }));
    expect(onRetryTickets).toHaveBeenCalled();
  });

  it("hides the calendar action until confirmed", () => {
    const { rerender } = render(<RegistrationSuccessPage state="pending" calendarHref="/cal.ics" backHref="/e/1" />);
    expect(screen.queryByRole("link", { name: "Add to calendar" })).not.toBeInTheDocument();
    rerender(<RegistrationSuccessPage state="confirmed" calendarHref="/cal.ics" backHref="/e/1" />);
    expect(screen.getByRole("link", { name: "Add to calendar" })).toHaveAttribute("href", "/cal.ics");
  });

  it("always offers a way back", () => {
    render(<RegistrationSuccessPage state="tickets-unavailable" backHref="/events/9" />);
    expect(screen.getByRole("link", { name: "Back to the event" })).toHaveAttribute("href", "/events/9");
  });
});
