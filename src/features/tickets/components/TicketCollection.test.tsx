import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { TicketCollection } from "./TicketCollection";

const T = (id: string, title: string) => ({ id, eventTitle: title, date: "Dec 20", venue: "Hall", status: "confirmed" as const, qrValue: `qr-${id}` });

describe("TicketCollection", () => {
  it("renders many tickets, one card each", () => {
    render(<TicketCollection tickets={[T("a", "Noche"), T("b", "Matinee")]} />);
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(screen.getByRole("article", { name: "Ticket for Noche" })).toBeInTheDocument();
  });

  it("renders one ticket without extra structure", () => {
    render(<TicketCollection tickets={[T("a", "Noche")]} />);
    expect(screen.getAllByRole("article")).toHaveLength(1);
  });

  it("drops repeated tickets with the same identity", () => {
    render(<TicketCollection tickets={[T("a", "Noche"), T("a", "Noche")]} />);
    expect(screen.getAllByRole("article")).toHaveLength(1);
  });

  it("groups by order or event when supplied", () => {
    render(<TicketCollection groups={[{ key: "o1", label: "Order 1", tickets: [T("a", "Noche")] }, { key: "o2", label: "Order 2", tickets: [] }]} />);
    expect(screen.getByRole("heading", { level: 2, name: "Order 1" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Order 2" })).not.toBeInTheDocument();
  });

  it("identifies the attendee only when permitted", () => {
    render(<TicketCollection tickets={[{ ...T("a", "Noche"), attendeeLabel: "Ana" }]} />);
    expect(screen.getByText("Ana")).toBeInTheDocument();
  });

  it("has loading, empty and error states", () => {
    const { rerender } = render(<TicketCollection loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading your tickets…");
    rerender(<TicketCollection tickets={[]} />);
    expect(screen.getByText("No tickets yet.")).toBeInTheDocument();
    rerender(<TicketCollection error="Could not load tickets" onRetry={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load tickets");
  });
});
