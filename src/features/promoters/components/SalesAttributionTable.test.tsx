import { render, screen, fireEvent, within } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { SalesAttributionTable } from "./SalesAttributionTable";

const RECORDS = [
  { id: "1", eventName: "Friday Social", sourceIdentity: "Ana", promoterName: "Ana", reference: "ORD-1", date: "2026-12-01", amount: "$1,120.00 USD" },
  { id: "2", eventName: "Bachata Night", sourceIdentity: "Beto", campaignName: "December", reference: "ORD-2", date: "2026-12-03", amount: "$45.10 USD" },
];

describe("SalesAttributionTable", () => {
  it("shows supplied records with the parent's formatted amounts", () => {
    render(<SalesAttributionTable records={RECORDS} />);
    const table = screen.getByRole("table", { name: /Attribution records/ });
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(within(table).getByText("$1,120.00 USD")).toBeInTheDocument();
    expect(within(table).getByText("ORD-2")).toBeInTheDocument();
    expect(within(table).getAllByText("—").length).toBeGreaterThan(0);
  });

  it("hides fields the viewer may not see and says so", () => {
    render(<SalesAttributionTable records={RECORDS} visibleFields={["eventName", "date"]} />);
    expect(screen.queryByText("$1,120.00 USD")).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Attributed amount" })).not.toBeInTheDocument();
    expect(screen.getByText("5 fields are restricted for you.")).toBeInTheDocument();
  });

  it("sorts through the parent when a sort callback is supplied", () => {
    const onSortChange = vi.fn();
    render(<SalesAttributionTable records={RECORDS} sort={{ key: "date", direction: "asc" }} onSortChange={onSortChange} />);
    const dateHeader = screen.getByRole("button", { name: /Date/ });
    expect(dateHeader).toHaveAttribute("aria-sort", "ascending");
    fireEvent.click(dateHeader);
    expect(onSortChange).toHaveBeenCalledWith({ key: "date", direction: "desc" });
  });

  it("pages through the parent", () => {
    const onPageChange = vi.fn();
    render(<SalesAttributionTable records={RECORDS} page={{ index: 0, hasMore: true, total: 42 }} onPageChange={onPageChange} />);
    expect(screen.getByText("Page 1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(onPageChange).toHaveBeenCalledWith(1);
  });

  it("opens row detail through a callback", () => {
    const onRowSelect = vi.fn();
    render(<SalesAttributionTable records={RECORDS} onRowSelect={onRowSelect} />);
    fireEvent.click(screen.getByRole("button", { name: "Details for ORD-2" }));
    expect(onRowSelect).toHaveBeenCalledWith("2");
  });

  it("has loading, empty, error and restricted states", () => {
    const { rerender } = render(<SalesAttributionTable records={[]} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading attribution records…");
    rerender(<SalesAttributionTable records={[]} />);
    expect(screen.getByText("No attribution records yet.")).toBeInTheDocument();
    rerender(<SalesAttributionTable records={[]} error="Could not load records" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load records");
    rerender(<SalesAttributionTable records={RECORDS} restricted />);
    expect(screen.getByRole("status")).toHaveTextContent("You do not have access to attribution records.");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
