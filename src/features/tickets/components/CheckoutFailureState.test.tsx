import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { CheckoutFailureState } from "./CheckoutFailureState";

describe("CheckoutFailureState", () => {
  it.each([
    ["declined", /was declined/],
    ["method-unavailable", /not available right now/],
    ["session-expired", /checkout expired/],
    ["network", /lost the connection/],
    ["general", /did not finish/],
  ] as const)("explains %s in plain words", (category, copy) => {
    render(<CheckoutFailureState category={category} />);
    expect(screen.getByRole("alert")).toHaveTextContent(copy);
  });

  it("never says an order was completed on its own", () => {
    render(<CheckoutFailureState category="network" />);
    expect(screen.getByRole("alert").textContent).not.toMatch(/completed|confirmed|paid/i);
    expect(screen.getByRole("alert")).toHaveTextContent(/Nothing was charged|unchanged/i);
  });

  it("shows a confirmed order only when the parent supplies one", () => {
    render(<CheckoutFailureState category="general" confirmedOrderId="ORD-42" />);
    expect(screen.getByText("Order ORD-42 was received.")).toBeInTheDocument();
  });

  it("routes retry, back and contact slots", () => {
    const onRetry = vi.fn();
    const onBack = vi.fn();
    render(<CheckoutFailureState onRetry={onRetry} onBack={onBack} contactHref="/contact" />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    fireEvent.click(screen.getByRole("button", { name: "Back to the event" }));
    expect(onRetry).toHaveBeenCalled();
    expect(onBack).toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Contact support" })).toHaveAttribute("href", "/contact");
  });

  it("does not offer a retry for an expired session", () => {
    render(<CheckoutFailureState category="session-expired" onRetry={vi.fn()} onBack={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back to the event" })).toBeInTheDocument();
  });

  it("shows only supplied context, never provider detail", () => {
    render(<CheckoutFailureState context="Order ref 1234" />);
    expect(screen.getByText("Order ref 1234")).toBeInTheDocument();
    expect(screen.getByRole("alert").textContent).not.toMatch(/error_code|stack|decline_code|pgrst/i);
  });
});
