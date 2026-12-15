import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { RegistrationSummary } from "./RegistrationSummary";

describe("RegistrationSummary", () => {
  it("shows the supplied selection and total verbatim", () => {
    render(<RegistrationSummary ticketName="VIP" quantity={2} total={50} currency="USD" attendeeCount={2} />);
    expect(screen.getByText("VIP × 2")).toBeInTheDocument();
    expect(screen.getByText("Total: $50.00")).toBeInTheDocument();
    expect(screen.getByText("2 attendees")).toBeInTheDocument();
  });

  it("never invents a total it was not given", () => {
    render(<RegistrationSummary ticketName="GA" quantity={3} />);
    expect(screen.queryByText(/Total:/)).not.toBeInTheDocument();
  });

  it("keeps a zero total visible", () => {
    render(<RegistrationSummary ticketName="Free" quantity={1} total={0} />);
    expect(screen.getByText("Total: $0.00")).toBeInTheDocument();
  });

  it("shows event details when supplied", () => {
    render(<RegistrationSummary ticketName="GA" quantity={1} eventDetails={{ title: "Salsa Night", when: "Dec 20, 9 pm", venue: "The Hall" }} />);
    expect(screen.getByRole("heading", { name: "Salsa Night" })).toBeInTheDocument();
    expect(screen.getByText("Dec 20, 9 pm · The Hall")).toBeInTheDocument();
  });

  it("offers edit and back actions only in the expanded layout", () => {
    const onEdit = vi.fn();
    const onBack = vi.fn();
    const { rerender } = render(<RegistrationSummary ticketName="GA" quantity={1} onEdit={onEdit} onBack={onBack} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    rerender(<RegistrationSummary ticketName="GA" quantity={1} layout="expanded" onEdit={onEdit} onBack={onBack} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(onEdit).toHaveBeenCalled();
    expect(onBack).toHaveBeenCalled();
  });

  it("falls back to a plain amount for an unrecognized currency", () => {
    render(<RegistrationSummary ticketName="GA" quantity={1} total={12} currency="XYZ" />);
    expect(screen.getByText(/Total:/)).toBeInTheDocument();
  });
});
