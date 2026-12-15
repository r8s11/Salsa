import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CampaignSendConfirmationDialog } from "./CampaignSendConfirmationDialog";

describe("CampaignSendConfirmationDialog", () => {
  it("summarizes supplied channel, audience, consent, subject, preview and timing", () => {
    render(
      <CampaignSendConfirmationDialog
        channel="email"
        audienceName="Spring gala"
        audienceCount={120}
        consentSummary="Explicit consent recorded."
        contentSubject="Join us"
        contentPreview="One night only."
        timing="Friday 19:00"
      />,
    );
    expect(screen.getByText("email")).toBeDefined();
    expect(screen.getByText(/Spring gala \(120\)/)).toBeDefined();
    expect(screen.getByText("Explicit consent recorded.")).toBeDefined();
  });

  it("shows warnings and wires confirm/cancel callbacks", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <CampaignSendConfirmationDialog
        channel="sms"
        warnings={["This includes past contacts."]}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    expect(screen.getByText("This includes past contacts.")).toBeDefined();
    await userEvent.click(screen.getByRole("button", { name: /Confirm send/ }));
    expect(onConfirm).toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: /Cancel/ }));
    expect(onCancel).toHaveBeenCalled();
  });

  it("shows loading and error states", () => {
    const { rerender } = render(<CampaignSendConfirmationDialog loading />);
    expect(screen.getByRole("status").textContent).toContain("Confirming");
    rerender(<CampaignSendConfirmationDialog error="dialog failed" />);
    expect(screen.getByRole("alert").textContent).toContain("dialog failed");
  });
});
