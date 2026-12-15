import { render, screen, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { PromoterPerformanceSummary } from "./PromoterPerformanceSummary";

const METRICS = [
  { key: "clicks", label: "Referral clicks", value: "1,204", definition: "Link opens that came from your links" },
  { key: "sales", label: "Ticket sales", value: "$3,480.50", state: "finalized" as const },
  { key: "revenue", label: "Attributed revenue", value: "$1,120.00", state: "estimated" as const },
  { key: "conversion", label: "Conversion rate", value: "4.1%", state: "pending" as const },
];

describe("PromoterPerformanceSummary", () => {
  it("renders supplied values verbatim without recalculating them", () => {
    render(<PromoterPerformanceSummary metrics={METRICS} />);
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows.map((r) => within(r).getAllByRole("cell")[0].textContent)).toEqual(["1,204", "$3,480.50", "$1,120.00", "4.1%"]);
  });

  it("shows the period and definitions the parent supplies", () => {
    render(<PromoterPerformanceSummary metrics={METRICS} period="November 2026" promoterName="Ana" />);
    expect(screen.getByText("Reporting period: November 2026")).toBeInTheDocument();
    expect(screen.getByText(/Link opens that came from your links/)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Ana performance" })).toBeInTheDocument();
  });

  it("distinguishes estimated, pending and finalized figures", () => {
    render(<PromoterPerformanceSummary metrics={METRICS} isPartial />);
    expect(screen.getByRole("row", { name: /Attributed revenue/ })).toHaveTextContent("Estimated");
    expect(screen.getByRole("row", { name: /Conversion rate/ })).toHaveTextContent("Pending");
    expect(screen.getByRole("row", { name: /Ticket sales/ })).toHaveTextContent("Finalized");
    expect(screen.getByText(/Some figures are still being finalized/)).toBeInTheDocument();
  });

  it("provides a text table alternative with a caption", () => {
    render(<PromoterPerformanceSummary metrics={METRICS} />);
    expect(screen.getByRole("table", { name: /as supplied by the promoter program/ })).toBeInTheDocument();
  });

  it("shows an empty state instead of zeros it invented", () => {
    render(<PromoterPerformanceSummary metrics={[]} />);
    expect(screen.getByText("No performance figures for this period.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
