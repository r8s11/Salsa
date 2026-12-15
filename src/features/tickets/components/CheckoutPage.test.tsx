import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { CheckoutPage } from "./CheckoutPage";

const ORDER = { items: [{ name: "GA", quantity: 2, unitPrice: 25, lineTotal: 50 }], fees: [{ label: "Processing", amount: 2 }], total: 52 };

describe("CheckoutPage", () => {
  it("shows the order and payment together with the amount due", () => {
    render(<CheckoutPage order={ORDER} backHref="/events/1" paymentChildren={<p>PROVIDER FORM</p>} />);
    expect(screen.getByRole("heading", { level: 1, name: "Checkout" })).toBeInTheDocument();
    expect(screen.getByText("GA")).toBeInTheDocument();
    expect(screen.getByText("PROVIDER FORM")).toBeInTheDocument();
    expect(screen.getByText("Amount due: $52.00")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to the event" })).toHaveAttribute("href", "/events/1");
  });

  it("shows a loading state from supplied state", () => {
    render(<CheckoutPage state="loading" backHref="/e/1" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading your order…");
  });

  it("shows an unavailable state with a reload action", () => {
    const onRetryLoad = vi.fn();
    render(<CheckoutPage state="unavailable" onRetryLoad={onRetryLoad} backHref="/e/1" />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetryLoad).toHaveBeenCalled();
  });

  it("shows processing without an action bar", () => {
    render(<CheckoutPage state="processing" order={ORDER} processingMessage="Contacting the bank" elapsedSeconds={5} backHref="/e/1" />);
    expect(screen.getByText("Contacting the bank")).toBeInTheDocument();
    expect(screen.queryByText(/Amount due:/)).not.toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
  });

  it("shows a failure with recovery instead of the action bar", () => {
    const onRetryPayment = vi.fn();
    render(<CheckoutPage state="failure" failure={{ category: "network" }} onRetryPayment={onRetryPayment} backHref="/e/1" />);
    expect(screen.getByRole("alert")).toHaveTextContent(/lost the connection/);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetryPayment).toHaveBeenCalled();
  });

  it("shows validation before confirming", () => {
    render(<CheckoutPage order={ORDER} validationSummary={["Choose a payment method"]} backHref="/e/1" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a payment method");
  });

  it("wires the discount entry when supplied", () => {
    const onApply = vi.fn();
    render(<CheckoutPage order={ORDER} backHref="/e/1" discount={{ code: "X", state: "idle", onChange: vi.fn(), onApply }} />);
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onApply).toHaveBeenCalled();
  });
});
