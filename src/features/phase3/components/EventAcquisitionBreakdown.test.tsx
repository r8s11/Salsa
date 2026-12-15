import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EventAcquisitionBreakdown } from "./EventAcquisitionBreakdown";

describe("EventAcquisitionBreakdown", () => {
  it("renders supplied sources with counts and metadata", () => {
    render(
      <EventAcquisitionBreakdown
        entries={[
          { source: "promoter", count: 5 },
          { source: "unknown" },
        ]}
        metricLabel="Acquisition count"
        reportingPeriod="Last 30 days"
        eventScope="Summer festival"
      />,
    );
    expect(screen.getByText("Metric: Acquisition count")).toBeDefined();
    expect(screen.getByText("Reporting period: Last 30 days")).toBeDefined();
    expect(screen.getByText("Event scope: Summer festival")).toBeDefined();
    const items = screen.getAllByRole("listitem");
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain("promoter");
    expect(items[1].textContent).toContain("unknown");
  });

  it("shows empty, loading and error states", () => {
    const { rerender } = render(<EventAcquisitionBreakdown entries={[]} />);
    expect(screen.getByText("No acquisition entries supplied.")).toBeDefined();
    rerender(<EventAcquisitionBreakdown loading />);
    expect(screen.getByRole("status").textContent).toContain("Loading");
    rerender(<EventAcquisitionBreakdown error="boom" />);
    expect(screen.getByRole("alert").textContent).toContain("boom");
  });
});
