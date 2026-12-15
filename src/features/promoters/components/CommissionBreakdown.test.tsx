import { render, screen, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { CommissionBreakdown } from "./CommissionBreakdown";

const LINES = [
  { label: "Ticket sales", value: "$840.00", kind: "gross" as const, state: "finalized" as const },
  { label: "Commission basis", value: "$800.00", kind: "basis" as const },
  { label: "Rate", value: "10%", kind: "rate" as const },
  { label: "Card fee", value: "-$28.00", kind: "deduction" as const, state: "estimated" as const },
  { label: "Net commission", value: "$52.00", kind: "net" as const, state: "estimated" as const },
];

describe("CommissionBreakdown", () => {
  it("renders every supplied line with its label and value", () => {
    render(<CommissionBreakdown lines={LINES} currency="USD" />);
    const region = screen.getByRole("region", { name: "Commission breakdown" });
    for (const line of LINES) expect(within(region).getByText(new RegExp(`^${line.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`))).toBeInTheDocument();
    expect(within(region).getByText("$52.00 USD")).toBeInTheDocument();
    expect(within(region).getByText("-$28.00 USD")).toBeInTheDocument();
  });

  it("distinguishes estimated from finalized values", () => {
    render(<CommissionBreakdown lines={LINES} />);
    expect(screen.getByText("Ticket sales (finalized)")).toBeInTheDocument();
    expect(screen.getByText("Net commission (estimated)")).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent("Some values here are estimates");
  });

  it("never computes a net or fills a missing deduction", () => {
    render(<CommissionBreakdown lines={[{ label: "Ticket sales", value: "$100.00", kind: "gross" }]} />);
    expect(screen.queryByText(/Net/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\$9[0-9]\.00|\$1[1-9]0\.00/)).not.toBeInTheDocument();
    expect(screen.getByText("$100.00")).toBeInTheDocument();
  });

  it("supports compact and expanded variants", () => {
    const { rerender } = render(<CommissionBreakdown lines={LINES} variant="compact" />);
    expect(screen.getByRole("region")).toHaveAttribute("data-variant", "compact");
    expect(screen.queryByText("Starting figure")).not.toBeInTheDocument();
    rerender(<CommissionBreakdown lines={LINES} variant="expanded" />);
    expect(screen.getByText("Starting figure")).toBeInTheDocument();
    expect(screen.getByText("Taken away")).toBeInTheDocument();
  });

  it("has an empty state", () => {
    render(<CommissionBreakdown lines={[]} />);
    expect(screen.getByText("No commission breakdown was supplied.")).toBeInTheDocument();
  });
});
