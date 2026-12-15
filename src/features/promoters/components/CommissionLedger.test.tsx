import { render, screen, fireEvent, within } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { CommissionLedger } from "./CommissionLedger";

const ENTRIES = [
  { id: "1", eventName: "Friday Social", promoterName: "Ana", date: "2026-12-01", reference: "COM-1", amount: "$84.00", currency: "USD", status: "Finalized" },
  { id: "2", eventName: "Bachata Night", promoterName: "Beto", date: "2026-12-03", reference: "COM-2", status: "Pending" },
];

describe("CommissionLedger", () => {
  it("shows supplied entries and labels missing values", () => {
    render(<CommissionLedger entries={ENTRIES} />);
    const table = screen.getByRole("table", { name: "Commission records" });
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(within(table).getByText("$84.00")).toBeInTheDocument();
    expect(within(table).getByText("Not reported")).toBeInTheDocument();
    expect(within(table).getByText("Pending")).toBeInTheDocument();
  });

  it("searches when enabled", () => {
    render(<CommissionLedger entries={ENTRIES} searchable />);
    fireEvent.change(screen.getByLabelText("Search records"), { target: { value: "beto" } });
    expect(screen.getByText("Bachata Night")).toBeInTheDocument();
    expect(screen.queryByText("Friday Social")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search records"), { target: { value: "zzz" } });
    expect(screen.getByText("No records match your search.")).toBeInTheDocument();
  });

  it("accepts filter and pagination slots from the parent", () => {
    const onPageChange = vi.fn();
    render(<CommissionLedger entries={ENTRIES} filters={<div>Filters go here</div>} page={{ index: 0, hasMore: true }} onPageChange={onPageChange} />);
    expect(screen.getByText("Filters go here")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(onPageChange).toHaveBeenCalledWith(1);
  });

  it("opens a record through the callback by click and keyboard", () => {
    const onSelect = vi.fn();
    render(<CommissionLedger entries={ENTRIES} onSelect={onSelect} />);
    fireEvent.click(screen.getByText("COM-2"));
    expect(onSelect).toHaveBeenCalledWith("2");
    fireEvent.keyDown(screen.getByText("COM-1"), { key: "Enter" });
    expect(onSelect).toHaveBeenCalledWith("1");
  });

  it("never renders records when the viewer is restricted", () => {
    render(<CommissionLedger entries={ENTRIES} restricted />);
    expect(screen.getByRole("status")).toHaveTextContent("You do not have access to commission records.");
    expect(screen.queryByText("Friday Social")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("has loading, empty and error states", () => {
    const { rerender } = render(<CommissionLedger entries={[]} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading commission records…");
    rerender(<CommissionLedger entries={[]} />);
    expect(screen.getByText("No commission records yet.")).toBeInTheDocument();
    rerender(<CommissionLedger entries={[]} error="Could not load" onRetry={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});
