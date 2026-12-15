import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { TicketSalesWindow } from "./TicketSalesWindow";

describe("TicketSalesWindow", () => {
  it("reports the edited start while keeping the end", () => {
    const onChange = vi.fn();
    render(<TicketSalesWindow startsAt={null} endsAt="2026-12-20T22:00" onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("On sale from"), { target: { value: "2026-12-01T09:00" } });
    expect(onChange).toHaveBeenCalledWith("2026-12-01T09:00", "2026-12-20T22:00");
  });

  it("clears a bound to null when emptied", () => {
    const onChange = vi.fn();
    render(<TicketSalesWindow startsAt="2026-12-01T09:00" endsAt="2026-12-20T22:00" onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Until"), { target: { value: "" } });
    expect(onChange).toHaveBeenCalledWith("2026-12-01T09:00", null);
  });

  it("shows the immediate-on-sale state and the timezone", () => {
    render(<TicketSalesWindow startsAt={null} endsAt={null} onChange={vi.fn()} timeZone="America/New_York" />);
    expect(screen.getByText("On sale immediately.")).toBeInTheDocument();
    expect(screen.getByText("Times are in America/New_York.")).toBeInTheDocument();
  });

  it("announces supplied validation without deciding it", () => {
    render(<TicketSalesWindow startsAt="2026-12-20T22:00" endsAt="2026-12-01T09:00" onChange={vi.fn()} endError="The end must be after the start" />);
    expect(screen.getByLabelText("Until")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("The end must be after the start");
  });

  it("disables both inputs together", () => {
    render(<TicketSalesWindow startsAt={null} endsAt={null} onChange={vi.fn()} disabled />);
    expect(screen.getByLabelText("On sale from")).toBeDisabled();
    expect(screen.getByLabelText("Until")).toBeDisabled();
  });
});
