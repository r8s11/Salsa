import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AudienceGrowthChart } from "./AudienceGrowthChart";

describe("AudienceGrowthChart", () => {
  const timeSeries = [
    { date: "2026-01-01", values: { total_contacts: 10, channel_consent: 4 } },
    { date: "2026-01-02" },
  ];

  it("renders the supplied time series in an accessible table", () => {
    render(<AudienceGrowthChart timeSeries={timeSeries} period="Last 2 days" />);
    const table = screen.getByRole("table");
    expect(table).toBeDefined();
    expect(screen.getByText("Total contacts")).toBeDefined();
    expect(screen.getByText("Channel-consented audience")).toBeDefined();
    expect(screen.getAllByText("Not available").length).toBeGreaterThan(0);
    expect(screen.getByText(/Period: Last 2 days/)).toBeDefined();
  });

  it("shows empty, loading and error states", () => {
    const { rerender } = render(<AudienceGrowthChart timeSeries={[]} />);
    expect(screen.getByText("No audience growth data supplied.")).toBeDefined();
    rerender(<AudienceGrowthChart loading />);
    expect(screen.getByRole("status").textContent).toContain("Loading");
    rerender(<AudienceGrowthChart error="boom" />);
    expect(screen.getByRole("alert").textContent).toContain("boom");
  });
});
