import { render, screen, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { PromoterEarningsSummary } from "./PromoterEarningsSummary";

describe("PromoterEarningsSummary", () => {
  it("shows only the supplied financial states with currency and period", () => {
    render(<PromoterEarningsSummary figures={{ earned: "$1,200.00", pending: "$300.00", paid: "$700.00" }} period="November 2026" currency="USD" />);
    expect(screen.getByText("Period: November 2026")).toBeInTheDocument();
    const list = screen.getByRole("region", { name: "Earnings summary" });
    expect(within(list).getByText("Earned")).toBeInTheDocument();
    expect(within(list).getByText("$1,200.00 USD")).toBeInTheDocument();
    expect(within(list).queryByText("Approved")).not.toBeInTheDocument();
    expect(within(list).queryByText("In dispute")).not.toBeInTheDocument();
  });

  it("distinguishes available balance from lifetime earnings", () => {
    render(<PromoterEarningsSummary figures={{ availableBalance: "$250.00", lifetimeEarnings: "$4,000.00" }} currency="USD" />);
    expect(screen.getByText("Available balance")).toBeInTheDocument();
    expect(screen.getByText("Lifetime earnings")).toBeInTheDocument();
    expect(screen.getByText(/not a second figure on top of it/)).toBeInTheDocument();
  });

  it("never implies funds are withdrawable unless the parent confirms it", () => {
    const { rerender } = render(<PromoterEarningsSummary figures={{ availableBalance: "$250.00" }} />);
    expect(screen.getByRole("note")).toHaveTextContent("Nothing here can be withdrawn yet");
    rerender(<PromoterEarningsSummary figures={{ availableBalance: "$250.00" }} payoutAvailable />);
    expect(screen.getByRole("note")).toHaveTextContent("can be paid out");
    rerender(<PromoterEarningsSummary figures={{ availableBalance: "$250.00" }} payoutAvailable payoutNote="Your payout is scheduled for Friday." />);
    expect(screen.getByRole("note")).toHaveTextContent("scheduled for Friday");
  });

  it("does not calculate an available balance from the other figures", () => {
    render(<PromoterEarningsSummary figures={{ approved: "$500.00", paid: "$200.00" }} />);
    expect(screen.queryByText("Available balance")).not.toBeInTheDocument();
    expect(screen.queryByText("$300.00")).not.toBeInTheDocument();
  });
});
