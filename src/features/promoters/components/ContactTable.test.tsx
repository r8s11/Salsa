import { render, screen, fireEvent, within } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ContactTable } from "./ContactTable";

const ROWS = [
  { id: "1", displayName: "Ana", email: "ana@example.com", tags: ["vip", "nyc"], source: "Import", lastInteraction: "2026-11-20", consent: "Email yes" },
  { id: "2", displayName: "Beto", phone: "+1 555 0100", consent: "None" },
];

describe("ContactTable", () => {
  it("renders only the permitted fields", () => {
    render(<ContactTable rows={ROWS} fields={["displayName", "email", "consent"]} />);
    expect(screen.getByRole("columnheader", { name: "Name" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Consent" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Phone" })).not.toBeInTheDocument();
    expect(screen.queryByText("+1 555 0100")).not.toBeInTheDocument();
  });

  it("shows no field absent from the data and marks gaps as not shared", () => {
    render(<ContactTable rows={ROWS} />);
    expect(screen.getByRole("row", { name: /Beto/ })).toHaveTextContent("Not shared");
    expect(screen.queryByText("Wallet balance")).not.toBeInTheDocument();
  });

  it("supports selection and select all", () => {
    const onSelectionChange = vi.fn();
    render(<ContactTable rows={ROWS} onSelectionChange={onSelectionChange} />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Ana" }));
    expect(onSelectionChange).toHaveBeenCalledWith(["1"]);
    fireEvent.click(screen.getByRole("checkbox", { name: "Select all contacts on this page" }));
    expect(onSelectionChange).toHaveBeenCalledWith(["1", "2"]);
  });

  it("sorts and pages through the parent", () => {
    const onSortChange = vi.fn();
    const onPageChange = vi.fn();
    render(<ContactTable rows={ROWS} sort={{ key: "displayName", direction: "asc" }} onSortChange={onSortChange} page={{ index: 0, hasMore: true }} onPageChange={onPageChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Name" }));
    expect(onSortChange).toHaveBeenCalledWith({ key: "displayName", direction: "desc" });
    expect(screen.getByRole("button", { name: "Name" })).toHaveAttribute("aria-sort", "ascending");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(onPageChange).toHaveBeenCalledWith(1);
  });

  it("shows row action slots from the parent", () => {
    render(<ContactTable rows={ROWS} rowActions={(row) => <button type="button">Edit {row.displayName}</button>} />);
    expect(screen.getByRole("button", { name: "Edit Beto" })).toBeInTheDocument();
  });

  it("has loading, empty, error and restricted states", () => {
    const { rerender } = render(<ContactTable rows={[]} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading contacts…");
    rerender(<ContactTable rows={[]} />);
    expect(screen.getByText("No contacts yet.")).toBeInTheDocument();
    rerender(<ContactTable rows={[]} error="Could not load" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load");
    rerender(<ContactTable rows={ROWS} restricted />);
    expect(screen.getByRole("status")).toHaveTextContent("You do not have access to contacts.");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("carries a label per cell so rows stack as cards on mobile", () => {
    render(<ContactTable rows={ROWS} />);
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("cell")[0]).toHaveAttribute("data-label", "Name");
  });
});
