import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { TicketManagementPanel } from "./TicketManagementPanel";

const ITEMS = [{ id: "a", name: "GA", price: 10 }];
const FORM = { name: "GA", price: 10, quantity: 5, visibility: "public" as const, startsAt: null, endsAt: null };

describe("TicketManagementPanel", () => {
  it("shows the summary and list together", () => {
    render(<TicketManagementPanel items={ITEMS} sold={3} capacity={10} remaining={7} />);
    expect(screen.getByRole("group", { name: "Capacity" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "GA" })).toBeInTheDocument();
  });

  it("opens the create form through the add action", () => {
    const onModeChange = vi.fn();
    render(<TicketManagementPanel items={ITEMS} onModeChange={onModeChange} />);
    screen.getByRole("button", { name: "Add ticket type" }).click();
    expect(onModeChange).toHaveBeenCalledWith({ kind: "create" });
  });

  it("renders the create form when the parent says so", () => {
    render(<TicketManagementPanel items={ITEMS} mode={{ kind: "create" }} formValue={FORM} onFormChange={vi.fn()} onFormSubmit={vi.fn()} onModeChange={vi.fn()} />);
    expect(screen.getByRole("form", { name: "New ticket type" })).toBeInTheDocument();
  });

  it("renders the edit form with its initial values", () => {
    render(<TicketManagementPanel items={ITEMS} mode={{ kind: "edit", initial: FORM }} formValue={FORM} onFormChange={vi.fn()} onFormSubmit={vi.fn()} />);
    expect(screen.getByRole("form", { name: "Edit ticket type" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("GA");
  });

  it("explains when the person may not manage tickets", () => {
    render(<TicketManagementPanel items={ITEMS} canManage={false} />);
    expect(screen.getByText(/do not have permission/)).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Capacity" })).not.toBeInTheDocument();
  });

  it("passes loading and error states through the list", () => {
    const { rerender } = render(<TicketManagementPanel items={[]} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading ticket types…");
    rerender(<TicketManagementPanel items={[]} error="Load failed" onRetry={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Load failed");
  });
});
