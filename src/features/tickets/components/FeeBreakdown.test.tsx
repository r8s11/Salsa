import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { FeeBreakdown } from "./FeeBreakdown";

const ROWS = [
  { label: "Subtotal", amount: 50, kind: "fee" as const },
  { label: "Processing", amount: 2.5, description: "Covers card processing", mandatory: true },
  { label: "Early bird", amount: -5, kind: "discount" as const, description: "Launch offer" },
  { label: "Sales tax", amount: 3.1, kind: "tax" as const },
];

describe("FeeBreakdown", () => {
  it("shows every supplied charge with its amount", () => {
    render(<FeeBreakdown rows={ROWS} total={50.6} />);
    expect(screen.getByText("Processing")).toBeInTheDocument();
    expect(screen.getByText("$2.50")).toBeInTheDocument();
    expect(screen.getByText("$3.10")).toBeInTheDocument();
    expect(screen.getByText("Total: $50.60")).toBeInTheDocument();
  });

  it("marks a mandatory fee and shows its explanation", () => {
    render(<FeeBreakdown rows={ROWS} />);
    expect(screen.getByText("Required")).toBeInTheDocument();
    expect(screen.getByText("Covers card processing")).toBeInTheDocument();
  });

  it("distinguishes a discount as a credit", () => {
    render(<FeeBreakdown rows={ROWS} />);
    const discount = screen.getByText("Early bird").closest("li");
    expect(discount).toHaveAttribute("data-kind", "discount");
    expect(discount).toHaveTextContent("−$5.00");
  });

  it("calculates nothing: no total without one supplied", () => {
    render(<FeeBreakdown rows={ROWS} />);
    expect(screen.queryByText(/Total:/)).not.toBeInTheDocument();
  });

  it("can collapse to the mandatory charges only", () => {
    render(<FeeBreakdown rows={ROWS} collapsed />);
    expect(screen.getByText("Processing")).toBeInTheDocument();
    expect(screen.queryByText("Sales tax")).not.toBeInTheDocument();
  });
});
