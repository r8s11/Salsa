import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { CheckInDashboard } from "./CheckInDashboard";

describe("CheckInDashboard", () => {
  it("shows the event identity and scanner first", () => {
    render(<CheckInDashboard eventTitle="Salsa Night" />);
    expect(screen.getByRole("heading", { level: 1, name: "Salsa Night" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "QR scanner" })).toBeInTheDocument();
  });

  it("never presents a captured code as a validated ticket", () => {
    render(<CheckInDashboard eventTitle="Night" scannerState="scan-received" />);
    expect(screen.getByText("Code captured. Checking it with the server…")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm check-in" })).not.toBeInTheDocument();
  });

  it("offers check-in confirmation only for a trusted valid outcome", () => {
    const onConfirmCheckIn = vi.fn();
    render(<CheckInDashboard eventTitle="Night" scannerState="scan-received" outcome="valid" outcomeName="Ana" onConfirmCheckIn={onConfirmCheckIn} />);
    expect(screen.getByText("Ticket valid. Confirm check-in to record arrival. (Ana)")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm check-in" }));
    expect(onConfirmCheckIn).toHaveBeenCalled();
  });

  it.each([
    ["invalid", /not valid/],
    ["already-used", /already checked in/],
    ["cancelled", /was cancelled/],
    ["unrecognized", /do not recognize/],
  ] as const)("explains the %s outcome and offers another scan", (outcome, copy) => {
    const onScanAgain = vi.fn();
    render(<CheckInDashboard eventTitle="Night" scannerState="scan-received" outcome={outcome} onScanAgain={onScanAgain} />);
    expect(screen.getByRole("alert")).toHaveTextContent(copy);
    fireEvent.click(screen.getByRole("button", { name: "Scan another" }));
    expect(onScanAgain).toHaveBeenCalled();
  });

  it("shows the attendance summary and the network state", () => {
    render(<CheckInDashboard eventTitle="Night" summary={{ checkedIn: 4, expectedAttendees: 10 }} online={false} />);
    expect(screen.getByText("Checked in").nextSibling).toHaveTextContent("4");
    expect(screen.getByText(/offline/)).toBeInTheDocument();
  });

  it("keeps the guest list to a search entry point", () => {
    render(<CheckInDashboard eventTitle="Night" search="" onSearchChange={vi.fn()} rows={[{ id: "1", name: "Ana" }]} />);
    expect(screen.getByLabelText("Search attendees")).toBeInTheDocument();
    expect(screen.getByText("Ana")).toBeInTheDocument();
  });
});
