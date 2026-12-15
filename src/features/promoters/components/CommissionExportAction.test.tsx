import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { CommissionExportAction } from "./CommissionExportAction";

const FORMATS = [{ value: "csv", label: "CSV" }, { value: "pdf", label: "PDF" }];

describe("CommissionExportAction", () => {
  it("offers only the formats the parent supplies and its scope", () => {
    render(<CommissionExportAction formats={FORMATS} scope="Your November commissions" onExport={vi.fn()} />);
    expect(screen.getByRole("combobox")).toHaveDisplayValue("CSV");
    expect(screen.getAllByRole("option")).toHaveLength(2);
    expect(screen.getByText("Your November commissions")).toBeInTheDocument();
  });

  it("warns about scope and privacy before exporting", () => {
    render(<CommissionExportAction formats={FORMATS} scope="All promoters' commissions" includesFinancials onExport={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Export" }));
    const dialog = screen.getByRole("alertdialog", { name: "Confirm export" });
    expect(dialog).toHaveTextContent("all promoters' commissions");
    expect(dialog).toHaveTextContent("includes financial totals");
    expect(dialog).not.toHaveTextContent("$");
  });

  it("calls the parent with the chosen format and reports its outcome", async () => {
    const onExport = vi.fn().mockResolvedValue({ ok: true, message: "Download started" });
    render(<CommissionExportAction formats={FORMATS} scope="Your commissions" onExport={onExport} />);
    fireEvent.change(screen.getByLabelText("Format"), { target: { value: "pdf" } });
    fireEvent.click(screen.getByRole("button", { name: "Export" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, export" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Download started");
    expect(onExport).toHaveBeenCalledWith("pdf");
  });

  it("shows processing while the parent works", async () => {
    let finish: (o: { ok: true }) => void = () => {};
    const onExport = vi.fn(() => new Promise<{ ok: true }>((r) => (finish = r)));
    render(<CommissionExportAction formats={FORMATS} scope="Your commissions" onExport={onExport} />);
    fireEvent.click(screen.getByRole("button", { name: "Export" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, export" }));
    expect(screen.getByRole("button", { name: "Preparing…" })).toBeDisabled();
    expect(screen.getByLabelText("Format")).toBeDisabled();
    finish({ ok: true });
    await waitFor(() => expect(screen.getByRole("status")).toBeInTheDocument());
  });

  it("communicates a parent-reported problem and a thrown error", async () => {
    const onExport = vi.fn().mockResolvedValueOnce({ ok: false, message: "No records in this range" }).mockRejectedValueOnce(new Error("network"));
    render(<CommissionExportAction formats={FORMATS} scope="Your commissions" onExport={onExport} />);
    fireEvent.click(screen.getByRole("button", { name: "Export" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, export" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No records in this range");
    fireEvent.click(screen.getByRole("button", { name: "Export" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, export" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The export did not finish. Please try again.");
  });

  it("lets the organizer back out of the confirmation", () => {
    const onExport = vi.fn();
    render(<CommissionExportAction formats={FORMATS} scope="Your commissions" onExport={onExport} />);
    fireEvent.click(screen.getByRole("button", { name: "Export" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(onExport).not.toHaveBeenCalled();
  });

  it("shows nothing actionable without authorization", () => {
    render(<CommissionExportAction formats={FORMATS} scope="Everyone's commissions" onExport={vi.fn()} authorized={false} />);
    expect(screen.getByRole("status")).toHaveTextContent("You do not have access to export commission records.");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
