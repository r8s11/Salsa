import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { TicketDeliveryStatus } from "./TicketDeliveryStatus";

describe("TicketDeliveryStatus", () => {
  it.each([
    ["pending", "Email queued"],
    ["leased", "Email being sent"],
    ["sent", "Email sent"],
    ["failed", "Email could not be sent yet"],
    ["suppressed", "Email not sent"],
  ] as const)("states %s honestly", (status, copy) => {
    render(<TicketDeliveryStatus status={status} />);
    expect(screen.getByRole("status")).toHaveTextContent(copy);
  });

  it("never claims inbox delivery", () => {
    render(<TicketDeliveryStatus status="sent" />);
    expect(screen.getByRole("status").textContent).not.toMatch(/delivered|inbox|opened/i);
  });

  it("keeps the ticket valid apart from the email", () => {
    render(<TicketDeliveryStatus status="failed" />);
    expect(screen.getByRole("status")).toHaveTextContent(/ticket stays valid/i);
  });

  it("shows the destination only when supplied", () => {
    const { rerender } = render(<TicketDeliveryStatus status="sent" />);
    expect(screen.queryByText(/Sent to/)).not.toBeInTheDocument();
    rerender(<TicketDeliveryStatus status="sent" destination="ana@example.com" />);
    expect(screen.getByText("Sent to ana@example.com")).toBeInTheDocument();
  });

  it("offers a retry only when the parent supplies one and it makes sense", () => {
    const onRetry = vi.fn();
    const { rerender } = render(<TicketDeliveryStatus status="sent" onRetry={onRetry} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    rerender(<TicketDeliveryStatus status="failed" onRetry={onRetry} />);
    fireEvent.click(screen.getByRole("button", { name: "Send it again" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("falls back safely for an unknown status", () => {
    render(<TicketDeliveryStatus status="bounced" />);
    expect(screen.getByRole("status")).toHaveTextContent("Email status not known");
  });
});
