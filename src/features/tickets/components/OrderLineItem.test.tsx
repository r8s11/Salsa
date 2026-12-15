import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { OrderLineItem } from "./OrderLineItem";

describe("OrderLineItem", () => {
  it("shows supplied amounts exactly", () => {
    render(<ul><OrderLineItem name="VIP" quantity={2} unitPrice={25} lineTotal={49.99} currency="USD" /></ul>);
    expect(screen.getByText("2 × $25.00")).toBeInTheDocument();
    expect(screen.getByText("Line total: $49.99")).toBeInTheDocument();
  });

  it("never computes a line total", () => {
    render(<ul><OrderLineItem name="GA" quantity={3} unitPrice={10} /></ul>);
    expect(screen.queryByText(/Line total/)).not.toBeInTheDocument();
  });

  it("keeps a zero amount visible", () => {
    render(<ul><OrderLineItem name="Free" quantity={1} unitPrice={0} lineTotal={0} /></ul>);
    expect(screen.getByText("Line total: $0.00")).toBeInTheDocument();
  });

  it("shows an optional ticket type or description", () => {
    render(<ul><OrderLineItem name="GA" quantity={1} ticketType="General admission" /></ul>);
    expect(screen.getByText("General admission")).toBeInTheDocument();
  });

  it("offers actions only when callbacks are supplied", () => {
    const onRemove = vi.fn();
    const { rerender } = render(<ul><OrderLineItem name="GA" quantity={1} /></ul>);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    rerender(<ul><OrderLineItem name="GA" quantity={1} onRemove={onRemove} /></ul>);
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(onRemove).toHaveBeenCalled();
  });

  it("keeps a long name whole and readable", () => {
    const long = "VIP table for six with bottle service and a reserved area by the stage";
    render(<ul><OrderLineItem name={long} quantity={1} variant="compact" /></ul>);
    expect(screen.getByText(long)).toHaveAttribute("title", long);
    expect(screen.getByRole("listitem")).toHaveAttribute("data-variant", "compact");
  });
});
