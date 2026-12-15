import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EmailEngagementSummary } from "./EmailEngagementSummary";

describe("EmailEngagementSummary", () => {
  it("renders supplied and unavailable values with definitions", () => {
    render(
      <EmailEngagementSummary
        values={{ sent: 10, delivered: 9 }}
        definitions={{ opened: "Opens are not complete human reading." }}
        reportingPeriod="Last 30 days"
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items.some((li) => li.textContent?.includes("Sent: 10"))).toBe(true);
    expect(items.some((li) => li.textContent?.includes("Delivered: 9"))).toBe(true);
    expect(items.some((li) => li.textContent?.includes("Opened: Not available"))).toBe(true);
    expect(items.some((li) => li.textContent?.includes("Opens are not complete human reading."))).toBe(true);
    expect(screen.getByText(/Reporting period: Last 30 days/)).toBeDefined();
  });

  it("shows custom metric labels when supplied", () => {
    render(<EmailEngagementSummary metrics={[{ key: "sent", label: "Messages sent" }]} values={{ sent: 5 }} />);
    expect(screen.getAllByRole("listitem")[0].textContent).toContain("Messages sent: 5");
  });

  it("shows loading and error states", () => {
    const { rerender } = render(<EmailEngagementSummary loading />);
    expect(screen.getByRole("status").textContent).toContain("Loading");
    rerender(<EmailEngagementSummary error="boom" />);
    expect(screen.getByRole("alert").textContent).toContain("boom");
  });
});
