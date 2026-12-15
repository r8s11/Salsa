import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { RegistrationErrorState } from "./RegistrationErrorState";

describe("RegistrationErrorState", () => {
  it.each([
    ["validation", /Some answers need attention/],
    ["ticket-unavailable", /no longer offered/],
    ["registration-closed", /registration for this event is closed/i],
    ["capacity-reached", /This event is full/],
    ["network", /could not reach the server/],
    ["submission", /did not go through/],
  ] as const)("explains %s in plain language", (category, copy) => {
    render(<RegistrationErrorState category={category} />);
    expect(screen.getByRole("alert")).toHaveTextContent(copy);
  });

  it("announces assertively and takes focus", () => {
    render(<RegistrationErrorState category="network" />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveAttribute("aria-live", "assertive");
    expect(alert).toHaveFocus();
  });

  it("hides technical detail and shows only supplied context", () => {
    render(<RegistrationErrorState category="submission" message="Your answers are kept." />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Your answers are kept.");
    expect(alert.textContent).not.toMatch(/stack|sqlstate|pgrst|\bat \w+\./i);
  });

  it("routes recovery actions as callbacks", () => {
    const onRetry = vi.fn();
    const onBack = vi.fn();
    render(<RegistrationErrorState category="network" onRetry={onRetry} onBack={onBack} />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(onRetry).toHaveBeenCalled();
    expect(onBack).toHaveBeenCalled();
  });

  it("falls back to the general copy for an unknown category", () => {
    render(<RegistrationErrorState category={"weird" as never} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/did not go through/);
  });

  it("can skip taking focus", () => {
    render(<RegistrationErrorState category="network" focusOnMount={false} />);
    expect(screen.getByRole("alert")).not.toHaveFocus();
  });
});
