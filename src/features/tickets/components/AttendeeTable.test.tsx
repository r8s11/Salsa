import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { AttendeeTable } from "./AttendeeTable";

const ROWS = [
  { id: "1", name: "Ana", email: "ana@example.com", ticketType: "VIP", registration: "confirmed", attendance: "checked-in" },
  { id: "2", name: "Beto", email: "beto@example.com", registration: "pending" },
];

describe("AttendeeTable", () => {
  it("lists each attendee once with their states", () => {
    render(<AttendeeTable rows={ROWS} />);
    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(screen.getByText("Ana")).toBeInTheDocument();
    expect(screen.getByText("Checked in")).toBeInTheDocument();
  });

  it("composes search and filters when the parent wires them", () => {
    const onSearchChange = vi.fn();
    const onFilterChange = vi.fn();
    render(<AttendeeTable rows={ROWS} search="" onSearchChange={onSearchChange} filterGroups={[{ id: "check-in", label: "Check-in", options: [{ value: "yes", label: "Checked in" }] }]} filterSelection={{}} onFilterChange={onFilterChange} />);
    fireEvent.change(screen.getByLabelText("Search attendees"), { target: { value: "ana" } });
    fireEvent.change(screen.getByLabelText("Check-in"), { target: { value: "yes" } });
    expect(onSearchChange).toHaveBeenCalledWith("ana");
    expect(onFilterChange).toHaveBeenCalledWith({ "check-in": "yes" });
  });

  it("distinguishes empty from no results", () => {
    const { rerender } = render(<AttendeeTable rows={[]} />);
    expect(screen.getByText("No attendees yet.")).toBeInTheDocument();
    rerender(<AttendeeTable rows={[]} search="zzz" />);
    expect(screen.getByText("No attendees match these filters.")).toBeInTheDocument();
  });

  it("has loading and error states", () => {
    const { rerender } = render(<AttendeeTable rows={[]} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading the guest list…");
    rerender(<AttendeeTable rows={[]} error="Could not load" onRetry={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load");
  });

  it("sorts only through the parent's callback", () => {
    const onSortChange = vi.fn();
    render(<AttendeeTable rows={ROWS} sort={{ column: "name", direction: "asc" }} onSortChange={onSortChange} />);
    expect(screen.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "ascending");
    fireEvent.click(screen.getByRole("button", { name: "Name" }));
    expect(onSortChange).toHaveBeenCalledWith({ column: "name", direction: "desc" });
  });

  it("allows selection only when configured", () => {
    const onSelectChange = vi.fn();
    const { rerender } = render(<AttendeeTable rows={ROWS} />);
    expect(screen.queryByLabelText("Select Ana")).not.toBeInTheDocument();
    rerender(<AttendeeTable rows={ROWS} selectedIds={["1"]} onSelectChange={onSelectChange} />);
    fireEvent.click(screen.getByLabelText("Select Beto"));
    expect(onSelectChange).toHaveBeenCalledWith("2");
    expect(screen.getByLabelText("Select Ana")).toBeChecked();
  });

  it("adds row actions from the parent and pages through supplied data", () => {
    const onPageChange = vi.fn();
    const onAction = vi.fn();
    render(<AttendeeTable rows={ROWS} rowActions={() => [{ label: "Check in", onAction }]} pagination={{ page: 2, pageCount: 3, onPageChange }} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Check in" })[0]);
    expect(onAction).toHaveBeenCalled();
    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(onPageChange).toHaveBeenCalledWith(1);
  });

  it("hides pagination when there is one page", () => {
    render(<AttendeeTable rows={ROWS} pagination={{ page: 1, pageCount: 1, onPageChange: vi.fn() }} />);
    expect(screen.queryByText(/Page 1 of 1/)).not.toBeInTheDocument();
  });
});
