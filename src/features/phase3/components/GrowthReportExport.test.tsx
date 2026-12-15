import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { GrowthReportExport } from "./GrowthReportExport";

describe("GrowthReportExport", () => {
  it("shows supplied options and metadata", () => {
    render(
      <GrowthReportExport
        reportTypes={["Growth summary"]}
        formats={["CSV"]}
        selectedDateRange="Last 30 days"
        eventScope="Summer festival"
        metricCategories={["retained"]}
        privacyReminder="Contact details are private."
        state="success"
      />,
    );
    expect(screen.getByText(/Report types: Growth summary/)).toBeDefined();
    expect(screen.getByText(/Formats: CSV/)).toBeDefined();
    expect(screen.getByText(/Date range: Last 30 days/)).toBeDefined();
    expect(screen.getByText(/Event scope: Summer festival/)).toBeDefined();
    expect(screen.getByText(/Metric categories: retained/)).toBeDefined();
    expect(screen.getByText(/Privacy reminder: Contact details are private./)).toBeDefined();
  });

  it("wires request callbacks and shows restricted/loading/failure states", async () => {
    const onRequestExport = vi.fn();
    render(<GrowthReportExport reportTypes={["Growth summary"]} onRequestExport={onRequestExport} />);
    await userEvent.click(screen.getByRole("button", { name: /Request Growth summary/ }));
    expect(onRequestExport).toHaveBeenCalledWith("Growth summary");
    const { rerender } = render(<GrowthReportExport state="permission-restricted" />);
    expect(screen.getByText(/Permission restricted/)).toBeDefined();
    rerender(<GrowthReportExport loading />);
    expect(screen.getByRole("status").textContent).toContain("Loading");
    rerender(<GrowthReportExport state="error" />);
    expect(screen.getByRole("alert").textContent).toContain("request failed");
  });
});
