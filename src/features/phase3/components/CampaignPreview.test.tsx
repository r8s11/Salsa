import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CampaignPreview } from "./CampaignPreview";
import { resolvePreviewPlaceholders } from "../utils/resolvePreviewPlaceholders";

describe("resolvePreviewPlaceholders", () => {
  it("replaces supplied sample values and labels unknown placeholders", () => {
    expect(resolvePreviewPlaceholders("Hi {first name}, join {event name}!", { "first name": "Ana" })).toBe("Hi Ana, join [sample: event name]!");
  });
});

describe("CampaignPreview", () => {
  const draft = { subject: "Hi {first name}", body: "Join {event name}" };

  it("renders email desktop and mobile previews and SMS preview", () => {
    render(<CampaignPreview draft={{ ...draft, channels: ["email", "sms"] }} sampleValues={{ "first name": "Ana", "event name": "Friday's salsa night" }} />);
    expect(screen.getByTestId("email-desktop")).toBeDefined();
    expect(screen.getByTestId("email-mobile")).toBeDefined();
    expect(screen.getAllByText(/Hi Ana/).length).toBeGreaterThan(0);
  });

  it("shows empty state when no draft or channels", () => {
    render(<CampaignPreview draft={null} />);
    expect(screen.getByText("No campaign draft supplied.")).toBeDefined();
    render(<CampaignPreview draft={{ channels: [] }} />);
    expect(screen.getByText("No supported channels in draft.")).toBeDefined();
  });

  it("shows loading and error states", () => {
    const { rerender } = render(<CampaignPreview loading />);
    expect(screen.getByRole("status").textContent).toContain("Loading");
    rerender(<CampaignPreview error="boom" />);
    expect(screen.getByRole("alert").textContent).toContain("boom");
  });
});
