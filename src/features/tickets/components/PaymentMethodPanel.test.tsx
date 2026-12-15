import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PaymentMethodPanel } from "./PaymentMethodPanel";

describe("PaymentMethodPanel", () => {
  it("hosts the provider's own UI as children", () => {
    render(
      <PaymentMethodPanel>
        <iframe title="Secure card form" />
      </PaymentMethodPanel>
    );
    expect(screen.getByTitle("Secure card form")).toBeInTheDocument();
  });

  it("shows supported methods only when supplied", () => {
    const { rerender } = render(<PaymentMethodPanel />);
    expect(screen.queryByText(/Accepted:/)).not.toBeInTheDocument();
    rerender(<PaymentMethodPanel supportedMethods={["Card"]} />);
    expect(screen.getByText("Accepted: Card")).toBeInTheDocument();
  });

  it("shows a loading state", () => {
    render(<PaymentMethodPanel state="loading" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading payment options…");
  });

  it("shows the unavailable state with a retry and hides the provider slot", () => {
    const onRetry = vi.fn();
    render(<PaymentMethodPanel state="unavailable" onRetry={onRetry}><p>PROVIDER</p></PaymentMethodPanel>);
    expect(screen.queryByText("PROVIDER")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("announces validation and provider errors with the supplied message", () => {
    const { rerender } = render(<PaymentMethodPanel state="invalid" message="Card number is too short" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Check your payment details.");
    expect(screen.getByRole("alert")).toHaveTextContent("Card number is too short");
    rerender(<PaymentMethodPanel state="provider-error" />);
    expect(screen.getByRole("alert")).toHaveTextContent("payment provider reported a problem");
  });

  it("collects no card data itself", () => {
    const { container } = render(<PaymentMethodPanel />);
    expect(container.querySelector("input")).toBeNull();
  });
});
