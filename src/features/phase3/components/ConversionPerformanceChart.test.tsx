import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ConversionPerformanceChart } from "./ConversionPerformanceChart";

describe("ConversionPerformanceChart", () => {
  it("renders supplied stages, denominators and conversion values", () => {
    render(
      <ConversionPerformanceChart
        stages={[
          { key: "invited", label: "Invited" },
          { key: "attended", label: "Attended", denominator: 100 },
        ]}
        conversions={{ invited: 5 }}
        stageDefinitions={{ invited: "Share of invited who attended." }}
        reportingPeriod="Last 30 days"
      />,
    );
    expect(screen.getByText(/Invited/)).toBeDefined();
    expect(screen.getByText(/Attended \(denominator 100\)/)).toBeDefined();
    expect(screen.getByText(/Not available/)).toBeDefined();
    expect(screen.getByText("Share of invited who attended.")).toBeDefined();
    expect(screen.getByText("Reporting period: Last 30 days")).toBeDefined();
  });

  it("shows metric selector change and empty/error states", () => {
    const onMetricKeyChange = () => {};
    const { rerender } = render(<ConversionPerformanceChart stages={[{ key: "a", label: "A" }]} onMetricKeyChange={onMetricKeyChange} metricKey="a" />);
    expect(screen.getByText("Metric")).toBeDefined();
    rerender(<ConversionPerformanceChart stages={[]} />);
    expect(screen.getByText("No conversion stages supplied.")).toBeDefined();
    rerender(<ConversionPerformanceChart error="boom" />);
    expect(screen.getByRole("alert").textContent).toContain("boom");
  });
});
