import { render, screen, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { CommissionPreview } from "./CommissionPreview";

describe("CommissionPreview", () => {
  it("shows the supplied amount, currency, inputs and assumptions", () => {
    render(
      <CommissionPreview
        amount="$84.00"
        currency="USD"
        inputs={[{ label: "Ticket sales", value: "$840.00" }, { label: "Rate", value: "10%" }]}
        assumptions={["Refunds are already subtracted", "Tax is excluded"]}
      />,
    );
    expect(screen.getByText("$84.00")).toBeInTheDocument();
    const inputs = screen.getByRole("region", { name: "What this estimate uses" });
    expect(within(inputs).getByText("$840.00")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Assumptions" })).getByText("Tax is excluded")).toBeInTheDocument();
  });

  it("labels an estimate clearly", () => {
    render(<CommissionPreview amount="$84.00" />);
    expect(screen.getByRole("note")).toHaveTextContent("This is an estimate, not a final amount.");
  });

  it("labels a finalized figure differently", () => {
    render(<CommissionPreview amount="$84.00" kind="finalized" />);
    expect(screen.getByRole("note")).toHaveTextContent("This amount is finalized.");
    expect(screen.getByRole("note")).not.toHaveTextContent("can change");
  });

  it("handles incomplete estimate data without inventing a number", () => {
    render(<CommissionPreview incompleteReason="Sales are still being confirmed." />);
    expect(screen.getByText("Sales are still being confirmed.")).toBeInTheDocument();
    expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
  });

  it("uses a default explanation when incomplete data has no reason", () => {
    render(<CommissionPreview />);
    expect(screen.getByText("There is not enough information for an estimate yet.")).toBeInTheDocument();
  });

  it("does not derive an amount from the inputs", () => {
    render(<CommissionPreview inputs={[{ label: "Ticket sales", value: "$840.00" }, { label: "Rate", value: "10%" }]} />);
    expect(screen.queryByText("$84.00")).not.toBeInTheDocument();
    expect(screen.getByText("$840.00")).toBeInTheDocument();
  });
});
