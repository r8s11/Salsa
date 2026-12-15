import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { CheckoutProcessingState } from "./CheckoutProcessingState";

describe("CheckoutProcessingState", () => {
  it("announces processing politely and never claims success", () => {
    render(<CheckoutProcessingState />);
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(status).toHaveTextContent("Confirming your payment…");
    expect(status.textContent).not.toMatch(/paid|success|complete[dr]/i);
  });

  it("shows the supplied message and status", () => {
    render(<CheckoutProcessingState message="Contacting the bank" statusMessage="Waiting on your bank" />);
    expect(screen.getByText("Contacting the bank")).toBeInTheDocument();
    expect(screen.getByText("Waiting on your bank")).toBeInTheDocument();
  });

  it("adds a slow hint only after the supplied threshold, without deciding the outcome", () => {
    const { rerender } = render(<CheckoutProcessingState elapsedSeconds={5} />);
    expect(screen.queryByText(/taking longer than usual/)).not.toBeInTheDocument();
    rerender(<CheckoutProcessingState elapsedSeconds={45} />);
    expect(screen.getByText(/taking longer than usual/)).toBeInTheDocument();
    expect(screen.getByRole("status").textContent).not.toMatch(/paid|success/i);
  });

  it("keeps the parent's status ahead of the slow hint", () => {
    render(<CheckoutProcessingState elapsedSeconds={60} statusMessage="Verifying with the provider" />);
    expect(screen.queryByText(/taking longer than usual/)).not.toBeInTheDocument();
  });

  it("shows the keep-open instruction only when asked", () => {
    const { rerender } = render(<CheckoutProcessingState />);
    expect(screen.queryByText(/keep this page open/)).not.toBeInTheDocument();
    rerender(<CheckoutProcessingState warnAgainstRefresh />);
    expect(screen.getByText(/keep this page open/)).toBeInTheDocument();
  });

  it("shows elapsed time only when supplied", () => {
    const { rerender } = render(<CheckoutProcessingState />);
    expect(screen.queryByText(/elapsed/)).not.toBeInTheDocument();
    rerender(<CheckoutProcessingState elapsedSeconds={12} />);
    expect(screen.getByText("12s elapsed")).toBeInTheDocument();
  });
});
