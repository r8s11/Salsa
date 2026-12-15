import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { TicketTypeList } from "./TicketTypeList";

const ITEMS = [
  { id: "a", name: "Early bird", price: 15, availability: "sold-out" as const, total: 10, sold: 10 },
  { id: "b", name: "GA", price: 25 },
  { id: "c", name: "VIP", price: 60, visibility: "hidden" as const },
];

describe("TicketTypeList", () => {
  it("keeps the parent's order", () => {
    render(<TicketTypeList items={ITEMS} />);
    const headings = screen.getAllByRole("heading").map((h) => h.textContent);
    expect(headings).toEqual(["Early bird", "GA", "VIP"]);
  });

  it("handles the empty state with an add action", () => {
    const onAdd = vi.fn();
    render(<TicketTypeList items={[]} onAdd={onAdd} />);
    expect(screen.getByText("No ticket types yet.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add ticket type" }));
    expect(onAdd).toHaveBeenCalled();
  });

  it("shows a loading state", () => {
    render(<TicketTypeList items={[]} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading ticket types…");
  });

  it("shows an error with retry", () => {
    const onRetry = vi.fn();
    render(<TicketTypeList items={[]} error="Could not load" onRetry={onRetry} />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load");
  });

  it("distinguishes hidden tickets and routes per-item actions", () => {
    const onEdit = vi.fn();
    render(<TicketTypeList items={ITEMS} onEdit={onEdit} />);
    expect(screen.getByText("Hidden from attendees")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Edit VIP" }));
    expect(onEdit).toHaveBeenCalledWith("c");
  });

  it("renders one item without list noise", () => {
    render(<TicketTypeList items={[ITEMS[1]]} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });
});
