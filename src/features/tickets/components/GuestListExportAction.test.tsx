import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { GuestListExportAction } from "./GuestListExportAction";

describe("GuestListExportAction", () => {
  it("requests the export with the chosen format", () => {
    const onExport = vi.fn();
    render(<GuestListExportAction onExport={onExport} />);
    fireEvent.click(screen.getByRole("button", { name: "Export guest list" }));
    expect(onExport).toHaveBeenCalledWith("csv");
  });

  it("offers the supplied formats", () => {
    const onFormatChange = vi.fn();
    const onExport = vi.fn();
    render(<GuestListExportAction onExport={onExport} formats={["csv", "xlsx"]} onFormatChange={onFormatChange} />);
    fireEvent.change(screen.getByLabelText("Format"), { target: { value: "xlsx" } });
    expect(onFormatChange).toHaveBeenCalledWith("xlsx");
  });

  it("explains what the file contains and warns about privacy", () => {
    render(<GuestListExportAction onExport={vi.fn()} />);
    expect(screen.getByText(/names, emails, categories and check-in status/)).toBeInTheDocument();
    expect(screen.getByText(/Keep the file private/)).toBeInTheDocument();
  });

  it("blocks a second request while loading", () => {
    const onExport = vi.fn();
    render(<GuestListExportAction onExport={onExport} state="loading" />);
    const button = screen.getByRole("button", { name: "Preparing the export…" });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onExport).not.toHaveBeenCalled();
  });

  it("reports success and failure from supplied state", () => {
    const { rerender } = render(<GuestListExportAction onExport={vi.fn()} state="success" />);
    expect(screen.getByRole("status")).toHaveTextContent("Your export is ready.");
    rerender(<GuestListExportAction onExport={vi.fn()} state="failed" errorMessage="Export limit reached" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Export limit reached");
  });

  it("shows a permission-denied state without the action", () => {
    render(<GuestListExportAction onExport={vi.fn()} state="permission-denied" />);
    expect(screen.getByRole("alert")).toHaveTextContent(/not allowed/);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
