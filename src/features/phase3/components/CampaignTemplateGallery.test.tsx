import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CampaignTemplateGallery } from "./CampaignTemplateGallery";

const TEMPLATES = [
  { id: "t1", title: "Event announcement", channel: "email" as const, category: "Announcements", purpose: "event announcement", summary: "For upcoming events." },
  { id: "t2", title: "Lineup reveal", channel: "sms" as const, category: "Reveals", purpose: "lineup reveal" },
  { id: "t3", title: "Reminder", channel: "mixed" as const, category: "Reminders", purpose: "reminder" },
];

describe("CampaignTemplateGallery", () => {
  it("lists supplied templates with title, channel and category", () => {
    render(<CampaignTemplateGallery templates={TEMPLATES} />);
    expect(screen.getByText("Event announcement")).toBeDefined();
    expect(screen.getByText("Lineup reveal")).toBeDefined();
    expect(screen.getByText("Reminder")).toBeDefined();
    expect(screen.getByText(/email ·/)).toBeDefined();
  });

  it("filters by purpose through the supplied select", async () => {
    const onPurposeChange = vi.fn();
    render(<CampaignTemplateGallery templates={TEMPLATES} purposeFilter={null} onPurposeChange={onPurposeChange} />);
    await userEvent.selectOptions(screen.getByRole("combobox"), "lineup reveal");
    expect(onPurposeChange).toHaveBeenCalledWith("lineup reveal");
  });

  it("calls onSelect for a chosen template", async () => {
    const onSelect = vi.fn();
    render(<CampaignTemplateGallery templates={TEMPLATES} onSelect={onSelect} />);
    await userEvent.click(screen.getByRole("button", { name: /Event announcement/ }));
    expect(onSelect).toHaveBeenCalledWith(TEMPLATES[0]);
  });

  it("shows loading, error and empty states", () => {
    const { rerender } = render(<CampaignTemplateGallery templates={[]} loading />);
    expect(screen.getByRole("status").textContent).toContain("Loading templates");
    rerender(<CampaignTemplateGallery templates={[]} error="network down" />);
    expect(screen.getByRole("alert").textContent).toContain("network down");
    rerender(<CampaignTemplateGallery templates={[]} />);
    expect(screen.getByText("No campaign templates yet.")).toBeDefined();
  });
});
