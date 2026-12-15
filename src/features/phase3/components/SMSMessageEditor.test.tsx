import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SMSMessageEditor } from "./SMSMessageEditor";

describe("SMSMessageEditor", () => {
  it("renders message, channel and local character count", () => {
    render(<SMSMessageEditor message="Join us!" channel="SMS" maxLength={160} />);
    expect(screen.getByLabelText(/Message/)).toBeDefined();
    expect(screen.getByText(/Channel: SMS/)).toBeDefined();
    expect(screen.getByText(/Character count: 8\/160/)).toBeDefined();
  });

  it("shows footer requirements when supplied", async () => {
    const onFooterChange = vi.fn();
    render(<SMSMessageEditor message="hi" footer="Reply STOP to opt out." onFooterChange={onFooterChange} />);
    await userEvent.type(screen.getByLabelText(/Opt-out \/ footer/), "x");
    expect(onFooterChange).toHaveBeenCalled();
  });

  it("marks required message and shows optional status", () => {
    const { rerender } = render(<SMSMessageEditor message="" required />);
    expect(screen.getByLabelText(/Message \*/)?.getAttribute("aria-required")).toBe("true");
    rerender(<SMSMessageEditor message="" />);
    expect(screen.getByText("Message is optional.")).toBeDefined();
  });

  it("shows loading and error states", () => {
    const { rerender } = render(<SMSMessageEditor loading />);
    expect(screen.getByRole("status").textContent).toContain("Loading");
    rerender(<SMSMessageEditor error="unavailable" />);
    expect(screen.getByRole("alert").textContent).toContain("unavailable");
  });
});
