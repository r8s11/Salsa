import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SMSPerformanceSummary } from "./SMSPerformanceSummary";

describe("SMSPerformanceSummary", () => {
  it("renders supplied values with sent/delivered distinct and definitions", () => {
    render(
      <SMSPerformanceSummary
        values={{ sent: 8, delivered: 7 }}
        definitions={{ clicked: "Click data is not read receipts." }}
        reportingPeriod="Last 7 days"
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items.some((li) => li.textContent?.includes("Sent: 8"))).toBe(true);
    expect(items.some((li) => li.textContent?.includes("Delivered: 7"))).toBe(true);
    expect(items.some((li) => li.textContent?.includes("Clicked: Not available"))).toBe(true);
    expect(items.some((li) => li.textContent?.includes("Click data is not read receipts."))).toBe(true);
    expect(screen.getByText(/Reporting period: Last 7 days/)).toBeDefined();
  });

  it("shows loading and error states", () => {
    const { rerender } = render(<SMSPerformanceSummary loading />);
    expect(screen.getByRole("status").textContent).toContain("Loading");
    rerender(<SMSPerformanceSummary error="boom" />);
    expect(screen.getByRole("alert").textContent).toContain("boom");
  });
});
