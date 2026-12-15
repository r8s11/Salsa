import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { OrderSummary } from "./OrderSummary";

const ITEMS = [
  { name: "GA", quantity: 2, unitPrice: 25, lineTotal: 50 },
  { name: "VIP", quantity: 1, unitPrice: 60, lineTotal: 60 },
];
const FEES = [{ label: "Processing", amount: 3, mandatory: true, description: "Card processing" }];

describe("OrderSummary", () => {
  it("assembles lines, fees and the amount due", () => {
    render(<OrderSummary items={ITEMS} fees={FEES} total={113} subtotal={110} feesTotal={3} />);
    expect(screen.getByText("GA")).toBeInTheDocument();
    expect(screen.getByText("Processing")).toBeInTheDocument();
    expect(screen.getByText("Total due: $113.00")).toBeInTheDocument();
  });

  it("updates from props without keeping stale values", () => {
    const { rerender } = render(<OrderSummary items={ITEMS} fees={FEES} total={113} />);
    rerender(<OrderSummary items={[ITEMS[0]]} fees={[]} total={50} />);
    expect(screen.getByText("Total due: $50.00")).toBeInTheDocument();
    expect(screen.queryByText("VIP")).not.toBeInTheDocument();
  });

  it("shows the discount input only when the parent wires it", () => {
    const onChange = vi.fn();
    const onApply = vi.fn();
    const { rerender } = render(<OrderSummary items={ITEMS} fees={[]} total={110} />);
    expect(screen.queryByLabelText("Discount code")).not.toBeInTheDocument();
    rerender(<OrderSummary items={ITEMS} fees={[]} total={110} discountCode="DANCE" onDiscountChange={onChange} onDiscountApply={onApply} />);
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onApply).toHaveBeenCalled();
  });

  it("handles the empty order", () => {
    render(<OrderSummary items={[]} fees={[]} total={0} />);
    expect(screen.getByText("Your order is empty.")).toBeInTheDocument();
  });

  it("says when prices are still being confirmed", () => {
    render(<OrderSummary items={[{ name: "GA", quantity: 1 }]} fees={[]} total={0} />);
    expect(screen.getByText("Some prices are still being confirmed.")).toBeInTheDocument();
  });

  it("supports a compact variant", () => {
    render(<OrderSummary items={ITEMS} fees={FEES} total={113} variant="compact" />);
    expect(screen.getByRole("region", { name: "Order summary" })).toHaveAttribute("data-variant", "compact");
    expect(screen.getByText("GA").closest("li")).toHaveAttribute("data-variant", "compact");
  });

  it("adds nothing up itself", () => {
    render(<OrderSummary items={ITEMS} fees={[]} total={7} />);
    expect(screen.getByText("Total due: $7.00")).toBeInTheDocument();
  });
});
