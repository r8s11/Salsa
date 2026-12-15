import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { CheckoutActionBar } from "./CheckoutActionBar";

describe("CheckoutActionBar", () => {
  it("shows the amount due and the action label", () => {
    render(<CheckoutActionBar amountDue={50.6} label="Pay now" />);
    expect(screen.getByText("Amount due: $50.60")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pay now" })).toBeInTheDocument();
  });

  it("reports a click through the callback", () => {
    const onConfirm = vi.fn();
    render(<CheckoutActionBar onConfirm={onConfirm} />);
    fireEvent.click(screen.getByRole("button", { name: "Confirm and pay" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("reflects processing and stops repeat clicks visually", () => {
    const onConfirm = vi.fn();
    render(<CheckoutActionBar processing onConfirm={onConfirm} />);
    const button = screen.getByRole("button", { name: "Processing…" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    fireEvent.click(button);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("summarizes validation", () => {
    render(<CheckoutActionBar validationSummary={["Choose a ticket", "Enter your email"]} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a ticket");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("shows a notice and a back action only when supplied", () => {
    const onBack = vi.fn();
    const { rerender } = render(<CheckoutActionBar />);
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
    rerender(<CheckoutActionBar notice="Prices include tax" onBack={onBack} />);
    expect(screen.getByText("Prices include tax")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalled();
  });

  it("keeps the sticky variant clear of the home indicator", () => {
    render(<CheckoutActionBar layout="sticky" />);
    const bar = screen.getByRole("button", { name: "Confirm and pay" }).closest("[data-layout]");
    expect(bar).toHaveAttribute("data-layout", "sticky");
    expect(bar).toHaveClass("checkout-action-bar--sticky");
  });
});
