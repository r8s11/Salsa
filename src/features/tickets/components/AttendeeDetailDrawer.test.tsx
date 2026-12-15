import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { AttendeeDetailDrawer } from "./AttendeeDetailDrawer";

const DETAIL = { name: "Ana", email: "ana@example.com", ticketType: "VIP", registration: "confirmed", attendance: "checked-in", responses: [{ question: "How did you hear?", answer: "A friend" }] };

describe("AttendeeDetailDrawer", () => {
  it("shows the permitted detail with an accessible title and description", () => {
    render(<AttendeeDetailDrawer open onClose={vi.fn()} attendee={DETAIL} />);
    expect(screen.getByRole("dialog", { name: "Ana" })).toBeInTheDocument();
    expect(screen.getByText("Registration and attendance details for one guest.")).toBeInTheDocument();
    expect(screen.getByText("VIP")).toBeInTheDocument();
  });

  it("hides contact and answers without explicit permission", () => {
    render(<AttendeeDetailDrawer open onClose={vi.fn()} attendee={DETAIL} />);
    expect(screen.queryByText("ana@example.com")).not.toBeInTheDocument();
    expect(screen.queryByText("A friend")).not.toBeInTheDocument();
  });

  it("shows contact and answers when permitted", () => {
    render(<AttendeeDetailDrawer open onClose={vi.fn()} attendee={DETAIL} showContact showResponses />);
    expect(screen.getByText("ana@example.com")).toBeInTheDocument();
    expect(screen.getByText("How did you hear?")).toBeInTheDocument();
  });

  it("closes on the close control and on Escape", () => {
    const onClose = vi.fn();
    render(<AttendeeDetailDrawer open onClose={onClose} attendee={DETAIL} />);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Close details" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("has loading, missing and error states", () => {
    const { rerender } = render(<AttendeeDetailDrawer open onClose={vi.fn()} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading attendee…");
    rerender(<AttendeeDetailDrawer open onClose={vi.fn()} attendee={null} />);
    expect(screen.getByText(/could not be found/)).toBeInTheDocument();
    rerender(<AttendeeDetailDrawer open onClose={vi.fn()} error="Could not load" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load");
  });

  it("shows actions only when provided", () => {
    const { rerender } = render(<AttendeeDetailDrawer open onClose={vi.fn()} attendee={DETAIL} />);
    expect(screen.queryByRole("button", { name: "Check in" })).not.toBeInTheDocument();
    rerender(<AttendeeDetailDrawer open onClose={vi.fn()} attendee={DETAIL} actions={<button type="button">Check in</button>} />);
    expect(screen.getByRole("button", { name: "Check in" })).toBeInTheDocument();
  });

  it("renders nothing when closed", () => {
    render(<AttendeeDetailDrawer open={false} onClose={vi.fn()} attendee={DETAIL} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
