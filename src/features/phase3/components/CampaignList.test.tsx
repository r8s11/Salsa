import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CampaignList } from "./CampaignList";

const CAMPAIGNS = [
  {
    id: "1",
    name: "December social announcement",
    channel: "email" as const,
    status: "scheduled" as const,
    audience: "Wheelhouse regulars",
    scheduledAt: "2026-12-20 18:00",
    updatedAt: "2026-12-15",
  },
  {
    id: "2",
    name: "New year door reminder",
    channel: "sms" as const,
    status: "draft" as const,
  },
];

describe("CampaignList", () => {
  it("renders supplied name, channel, status, audience, and times without inventing results", () => {
    render(<CampaignList campaigns={CAMPAIGNS} />);
    expect(screen.getByText("December social announcement")).toBeDefined();
    expect(screen.getByText("New year door reminder")).toBeDefined();
    expect(screen.getByText("Email")).toBeDefined();
    expect(screen.getByText("SMS")).toBeDefined();
    expect(screen.getAllByText("Scheduled").length).toBeGreaterThan(0);
    expect(screen.getByText("Draft")).toBeDefined();
    expect(screen.getByText("Wheelhouse regulars")).toBeDefined();
    expect(screen.getByText("2026-12-20 18:00")).toBeDefined();
    expect(screen.getByText("Not scheduled")).toBeDefined();
    expect(screen.queryByText(/delivered|opened|clicked/i)).toBeNull();
  });

  it("renders the parent toolbar slot", () => {
    render(<CampaignList campaigns={CAMPAIGNS} toolbar={<input aria-label="Search campaigns" />} />);
    expect(screen.getByLabelText("Search campaigns")).toBeDefined();
  });

  it("fires open always when supplied, manage actions only when permitted", async () => {
    const onOpen = vi.fn();
    const onDuplicate = vi.fn();
    const onArchive = vi.fn();
    const onDelete = vi.fn();
    const { rerender } = render(
      <CampaignList campaigns={CAMPAIGNS} onOpen={onOpen} onDuplicate={onDuplicate} onArchive={onArchive} onDelete={onDelete} />,
    );
    expect(screen.getByRole("button", { name: "Open December social announcement" })).toBeDefined();
    expect(screen.queryByRole("button", { name: /Duplicate/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Archive/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Delete/ })).toBeNull();

    rerender(
      <CampaignList campaigns={CAMPAIGNS} canManage onOpen={onOpen} onDuplicate={onDuplicate} onArchive={onArchive} onDelete={onDelete} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Open December social announcement" }));
    await userEvent.click(screen.getByRole("button", { name: "Duplicate December social announcement" }));
    await userEvent.click(screen.getByRole("button", { name: "Archive December social announcement" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete December social announcement" }));
    expect(onOpen).toHaveBeenCalledWith(CAMPAIGNS[0]);
    expect(onDuplicate).toHaveBeenCalledWith(CAMPAIGNS[0]);
    expect(onArchive).toHaveBeenCalledWith(CAMPAIGNS[0]);
    expect(onDelete).toHaveBeenCalledWith(CAMPAIGNS[0]);
  });

  it("shows loading, error, restricted, and empty states", () => {
    const { rerender } = render(<CampaignList campaigns={[]} loading />);
    expect(screen.getByRole("status").textContent).toContain("Loading campaigns");
    rerender(<CampaignList campaigns={[]} error="network down" />);
    expect(screen.getByRole("alert").textContent).toContain("network down");
    rerender(<CampaignList campaigns={[]} restricted />);
    expect(screen.getByRole("status").textContent).toContain("do not have access");
    rerender(<CampaignList campaigns={[]} />);
    expect(screen.getByText("No campaigns yet.")).toBeDefined();
  });
});
