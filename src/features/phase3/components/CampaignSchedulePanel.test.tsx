import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CampaignSchedulePanel } from "./CampaignSchedulePanel";

describe("CampaignSchedulePanel", () => {
  it("shows send-now and schedule options and schedule controls", () => {
    render(<CampaignSchedulePanel sendNow schedule timezone="America/New_York" />);
    expect(screen.getByText("Send now")).toBeDefined();
    expect(screen.getByText("Schedule")).toBeDefined();
    expect(screen.getByText(/Timezone: America\/New_York/)).toBeDefined();
  });

  it("hides schedule controls when no option is supported", () => {
    render(<CampaignSchedulePanel />);
    expect(screen.queryByText(/Timezone:/)).toBeNull();
  });

  it("shows invalid state and disabled state", () => {
    const { rerender } = render(<CampaignSchedulePanel sendNow schedule date="" invalid />);
    expect(screen.getByRole("alert").textContent).toContain("invalid or in the past");
    rerender(<CampaignSchedulePanel sendNow schedule disabled />);
    expect(screen.getAllByRole("checkbox")[0]).toBeDisabled();
  });

  it("shows loading and error states", () => {
    const { rerender } = render(<CampaignSchedulePanel loading />);
    expect(screen.getByRole("status").textContent).toContain("Loading");
    rerender(<CampaignSchedulePanel error="boom" />);
    expect(screen.getByRole("alert").textContent).toContain("boom");
  });
});
