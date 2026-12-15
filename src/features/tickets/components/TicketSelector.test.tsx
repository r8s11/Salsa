import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { TicketSelector } from "./TicketSelector";

const OPTIONS = [
  { id: "a", name: "Early", price: 15, availability: "available" as const, min: 1, max: 4 },
  { id: "b", name: "GA", price: 25, availability: "sold-out" as const },
  { id: "c", name: "VIP", price: 60, availability: "not-yet-on-sale" as const, salesWindowText: "Opens Dec 18" },
];

describe("TicketSelector", () => {
  it("shows each supplied state and sales window", () => {
    render(<TicketSelector options={OPTIONS} selectedId={null} onSelect={vi.fn()} />);
    expect(screen.getByText("Available")).toBeInTheDocument();
    expect(screen.getByText("Sold out")).toBeInTheDocument();
    expect(screen.getByText("Not yet on sale")).toBeInTheDocument();
    expect(screen.getByText("Opens Dec 18")).toBeInTheDocument();
  });

  it("reports the chosen ticket and marks it selected", () => {
    const onSelect = vi.fn();
    render(<TicketSelector options={OPTIONS} selectedId="a" onSelect={onSelect} />);
    expect(screen.getByRole("button", { name: "Selected" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Select" }));
    expect(onSelect).toHaveBeenCalledWith("c");
  });

  it("offers no select action for a sold-out ticket", () => {
    render(<TicketSelector options={[OPTIONS[1]]} selectedId={null} onSelect={vi.fn()} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows the quantity control only for the selected ticket", () => {
    const onQuantityChange = vi.fn();
    const { rerender } = render(<TicketSelector options={OPTIONS} selectedId={null} onSelect={vi.fn()} onQuantityChange={onQuantityChange} />);
    expect(screen.queryByRole("group", { name: "Quantity" })).not.toBeInTheDocument();
    rerender(<TicketSelector options={OPTIONS} selectedId="a" onSelect={vi.fn()} onQuantityChange={onQuantityChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }));
    expect(onQuantityChange).toHaveBeenCalledWith("a", 2);
  });

  it("respects the option's quantity bounds", () => {
    render(<TicketSelector options={[{ ...OPTIONS[0], quantity: 4 }]} selectedId="a" onSelect={vi.fn()} onQuantityChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Increase quantity" })).toBeDisabled();
  });

  it("explains an empty ticket set", () => {
    render(<TicketSelector options={[]} selectedId={null} onSelect={vi.fn()} />);
    expect(screen.getByText("No tickets are offered for this event.")).toBeInTheDocument();
  });
});
