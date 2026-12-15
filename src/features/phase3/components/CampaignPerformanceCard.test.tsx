import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CampaignPerformanceCard } from "./CampaignPerformanceCard";

describe("CampaignPerformanceCard", () => {
  it("shows only supplied metrics with distinct delivery/engagement labels", () => {
    render(
      <CampaignPerformanceCard
        channel="email"
        status="sent"
        sent={42}
        target={50}
        delivery={40}
        clicks={12}
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items.some((li) => li.textContent?.includes("Delivery") && li.textContent.includes("40"))).toBe(true);
    expect(items.some((li) => li.textContent?.includes("Clicks") && li.textContent.includes("12"))).toBe(true);
    expect(items.some((li) => li.textContent?.includes("Conversions"))).toBe(false);
    expect(screen.queryByText("Reporting period:")).toBeNull();
  });

  it("calls onDetail from the Details button", async () => {
    const onDetail = vi.fn();
    render(<CampaignPerformanceCard onDetail={onDetail} />);
    await userEvent.click(screen.getByRole("button", { name: /Details/ }));
    expect(onDetail).toHaveBeenCalled();
  });

  it("shows loading and error states", () => {
    const { rerender } = render(<CampaignPerformanceCard loading />);
    expect(screen.getByRole("status").textContent).toContain("Loading");
    rerender(<CampaignPerformanceCard error="boom" />);
    expect(screen.getByRole("alert").textContent).toContain("boom");
  });
});
