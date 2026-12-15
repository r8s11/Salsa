import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { CommissionDetailDrawer } from "./CommissionDetailDrawer";

const PROPS = {
  open: true,
  onClose: vi.fn(),
  reference: "COM-1",
  promoterName: "Ana",
  eventName: "Friday Social",
  ruleName: "Standard 10%",
  breakdownLines: [{ label: "Ticket sales", value: "$840.00" }, { label: "Net commission", value: "$84.00" }],
  dates: [{ label: "Earned", value: "2026-12-01" }],
  notes: "Internal note",
};

describe("CommissionDetailDrawer", () => {
  it("shows the supplied record fields and breakdown", () => {
    render(<CommissionDetailDrawer {...PROPS} />);
    const dialog = screen.getByRole("dialog", { name: "Commission detail" });
    expect(dialog).toHaveTextContent("COM-1");
    expect(dialog).toHaveTextContent("Ana");
    expect(dialog).toHaveTextContent("Standard 10%");
    expect(dialog).toHaveTextContent("2026-12-01");
    const breakdown = screen.getByRole("region", { name: "Calculation breakdown" });
    expect(breakdown).toHaveTextContent("$84.00");
    expect(screen.getByRole("region", { name: "Notes" })).toHaveTextContent("Internal note");
  });

  it("hides financial and personal fields from an unauthorized viewer", () => {
    render(<CommissionDetailDrawer {...PROPS} restricted />);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("You do not have access to this commission record.");
    expect(dialog).not.toHaveTextContent("$840.00");
    expect(dialog).not.toHaveTextContent("Ana");
    expect(dialog).not.toHaveTextContent("Internal note");
  });

  it("renders nothing when closed", () => {
    render(<CommissionDetailDrawer {...PROPS} open={false} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes on the close button and on Escape, moving focus to close", () => {
    const onClose = vi.fn();
    render(<CommissionDetailDrawer {...PROPS} onClose={onClose} />);
    const close = screen.getByRole("button", { name: "Close" });
    expect(close).toHaveFocus();
    fireEvent.click(close);
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("offers only the actions the parent supplies", () => {
    const onApprove = vi.fn();
    render(<CommissionDetailDrawer {...PROPS} actions={[{ label: "Approve", onClick: onApprove }, { label: "Mark paid", onClick: vi.fn(), disabled: true }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(onApprove).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Mark paid" })).toBeDisabled();
  });

  it("has loading, error, and missing states", () => {
    const { rerender } = render(<CommissionDetailDrawer open onClose={vi.fn()} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading commission record…");
    rerender(<CommissionDetailDrawer open onClose={vi.fn()} error="Could not load" onRetry={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load");
    rerender(<CommissionDetailDrawer open onClose={vi.fn()} missing />);
    expect(screen.getByText("This commission record is no longer here.")).toBeInTheDocument();
  });
});
