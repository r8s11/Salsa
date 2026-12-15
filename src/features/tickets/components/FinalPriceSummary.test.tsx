import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { FinalPriceSummary } from "./FinalPriceSummary";

describe("FinalPriceSummary", () => {
  it("shows the supplied total prominently", () => {
    render(<FinalPriceSummary total={50.6} />);
    expect(screen.getByText("Total due: $50.60")).toBeInTheDocument();
    expect(screen.getByText("Total due: $50.60").tagName).toBe("STRONG");
  });

  it("shows each supplied component exactly", () => {
    render(<FinalPriceSummary total={50.6} subtotal={50} fees={2.5} tax={3.1} discount={5} />);
    expect(screen.getByText("Subtotal").nextSibling).toHaveTextContent("$50.00");
    expect(screen.getByText("Fees").nextSibling).toHaveTextContent("$2.50");
    expect(screen.getByText("Tax").nextSibling).toHaveTextContent("$3.10");
    expect(screen.getByText("Discount").nextSibling).toHaveTextContent("−$5.00");
  });

  it("omits missing parts instead of inventing zeros", () => {
    render(<FinalPriceSummary total={10} subtotal={10} />);
    expect(screen.queryByText("Fees")).not.toBeInTheDocument();
    expect(screen.queryByText("Tax")).not.toBeInTheDocument();
  });

  it("keeps real zeros", () => {
    render(<FinalPriceSummary total={10} subtotal={10} fees={0} />);
    expect(screen.getByText("Fees").nextSibling).toHaveTextContent("$0.00");
  });

  it("shows no details section when no breakdown is supplied", () => {
    render(<FinalPriceSummary total={10} />);
    expect(screen.queryByText("Price details")).not.toBeInTheDocument();
  });

  it("does not recompute the total from the parts", () => {
    render(<FinalPriceSummary total={99} subtotal={10} fees={1} />);
    expect(screen.getByText("Total due: $99.00")).toBeInTheDocument();
  });

  it("lets the components be inspected", () => {
    render(<FinalPriceSummary total={10} subtotal={12} discount={2} detailsOpen />);
    expect(screen.getByText("Price details").closest("details")).toHaveAttribute("open");
  });
});
