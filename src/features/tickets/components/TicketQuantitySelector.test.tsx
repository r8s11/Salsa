import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { TicketQuantitySelector } from "./TicketQuantitySelector";

describe("TicketQuantitySelector", () => {
  it("steps within the permitted bounds and never beyond", () => {
    const onChange = vi.fn();
    const { rerender } = render(<TicketQuantitySelector value={1} min={1} max={2} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Decrease quantity" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }));
    expect(onChange).toHaveBeenCalledWith(2);
    rerender(<TicketQuantitySelector value={2} min={1} max={2} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Increase quantity" })).toBeDisabled();
  });

  it("shows the selected quantity and the permitted range", () => {
    render(<TicketQuantitySelector value={3} min={1} max={6} onChange={vi.fn()} />);
    expect(screen.getByLabelText("Quantity: 3")).toHaveTextContent("3");
    expect(screen.getByText("Choose 1 to 6.")).toBeInTheDocument();
  });

  it("explains sold-out and ended states and blocks the controls", () => {
    const { rerender } = render(<TicketQuantitySelector value={1} availability="sold-out" onChange={vi.fn()} />);
    expect(screen.getByText("This ticket is sold out.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Increase quantity" })).toBeDisabled();
    rerender(<TicketQuantitySelector value={1} availability="sales-ended" onChange={vi.fn()} />);
    expect(screen.getByText("Sales for this ticket have ended.")).toBeInTheDocument();
  });

  it("shows a supplied purchase-limit message only while on sale", () => {
    const { rerender } = render(<TicketQuantitySelector value={1} limitMessage="Two per person" onChange={vi.fn()} />);
    expect(screen.getByText("Two per person")).toBeInTheDocument();
    rerender(<TicketQuantitySelector value={1} availability="sold-out" limitMessage="Two per person" onChange={vi.fn()} />);
    expect(screen.queryByText("Two per person")).not.toBeInTheDocument();
  });

  it("does not claim to reserve inventory", () => {
    render(<TicketQuantitySelector value={1} onChange={vi.fn()} />);
    expect(screen.getByText(/not a reservation/)).toBeInTheDocument();
  });

  it("disables every control when told to", () => {
    render(<TicketQuantitySelector value={2} disabled onChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Increase quantity" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Decrease quantity" })).toBeDisabled();
  });
});
