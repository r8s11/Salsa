import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CampaignStatusPanel } from "./CampaignStatusPanel";

describe("CampaignStatusPanel", () => {
  it("renders supplied status, counts, schedule and completion", () => {
    render(
      <CampaignStatusPanel
        status="sending"
        counts={{ sent: 3, delivered: 2, failed: 1 }}
        schedule="Tomorrow 18:00"
        completedAt="2026-12-14"
      />,
    );
    expect(screen.getByText("Status: sending")).toBeDefined();
    expect(screen.getByText("Sent: 3")).toBeDefined();
    expect(screen.getByText("Delivered: 2")).toBeDefined();
    expect(screen.getByText("Failed: 1")).toBeDefined();
    expect(screen.getByText("Schedule: Tomorrow 18:00")).toBeDefined();
    expect(screen.getByText("Completed: 2026-12-14")).toBeDefined();
  });

  it("renders unknown statuses unchanged and omits missing counts", () => {
    render(<CampaignStatusPanel status="weird-state" />);
    expect(screen.getByText("Status: weird-state")).toBeDefined();
    expect(screen.queryByText(/Sent:/)).toBeNull();
  });

  it("shows no-status, loading and error states", () => {
    const { rerender } = render(<CampaignStatusPanel />);
    expect(screen.getByText("No campaign status supplied.")).toBeDefined();
    rerender(<CampaignStatusPanel loading />);
    expect(screen.getByRole("status").textContent).toContain("Loading");
    rerender(<CampaignStatusPanel error="boom" />);
    expect(screen.getByRole("alert").textContent).toContain("boom");
  });
});
