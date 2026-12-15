import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { GuestListPanel } from "./GuestListPanel";

const ROWS = [{ id: "1", name: "Ana", email: "ana@example.com", registration: "confirmed", attendance: "checked-in" }];

describe("GuestListPanel", () => {
  it("heads the workspace and shows the summary with the list", () => {
    render(<GuestListPanel eventTitle="Salsa Night" rows={ROWS} summary={{ checkedIn: 1, expectedAttendees: 3 }} />);
    expect(screen.getByRole("heading", { level: 1, name: "Salsa Night" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Attendance" })).toBeInTheDocument();
    expect(screen.getByText("Ana")).toBeInTheDocument();
  });

  it("opens the detail drawer from a contextual row action", () => {
    render(<GuestListPanel eventTitle="Night" rows={ROWS} />);
    fireEvent.click(screen.getByRole("button", { name: "View Ana" }));
    expect(screen.getByRole("dialog", { name: "Ana" })).toBeInTheDocument();
  });

  it("keeps the main list uncrowded: one contextual action per row by default", () => {
    render(<GuestListPanel eventTitle="Night" rows={ROWS} />);
    expect(screen.getAllByRole("button", { name: /^View / })).toHaveLength(1);
  });

  it("shows the permission-restricted state", () => {
    render(<GuestListPanel eventTitle="Night" rows={ROWS} canManage={false} />);
    expect(screen.getByText(/do not have permission/)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("passes loading, error and no-results states through the table", () => {
    const { rerender } = render(<GuestListPanel eventTitle="Night" rows={[]} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading the guest list…");
    rerender(<GuestListPanel eventTitle="Night" rows={[]} error="Could not load" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load");
    rerender(<GuestListPanel eventTitle="Night" rows={[]} search="zzz" />);
    expect(screen.getByText("No attendees match these filters.")).toBeInTheDocument();
  });

  it("reveals manual entry on request and hides it on cancel", () => {
    const onCancel = vi.fn();
    render(<GuestListPanel eventTitle="Night" rows={ROWS} manualEntry={{ value: { name: "", category: "guest" }, onChange: vi.fn(), onAdd: vi.fn(), onCancel }} />);
    fireEvent.click(screen.getByRole("button", { name: "Add a guest" }));
    expect(screen.getByRole("group", { name: "Add a guest by hand" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
    expect(screen.queryByRole("group", { name: "Add a guest by hand" })).not.toBeInTheDocument();
  });

  it("offers the export only when the parent wires it", () => {
    const { rerender } = render(<GuestListPanel eventTitle="Night" rows={ROWS} />);
    expect(screen.queryByRole("button", { name: "Export guest list" })).not.toBeInTheDocument();
    rerender(<GuestListPanel eventTitle="Night" rows={ROWS} onExport={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Export guest list" })).toBeInTheDocument();
  });
});
