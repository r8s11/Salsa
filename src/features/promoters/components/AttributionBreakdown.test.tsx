import { render, screen, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { AttributionBreakdown } from "./AttributionBreakdown";

const ENTRIES = [
  { key: "promoter", label: "Promoter", value: "120", share: "40%" },
  { key: "dj", label: "DJ", value: "30" },
  { key: "direct", label: "Direct", value: "90", share: "30%" },
  { key: "school", label: "School", value: "0", share: "0%" },
];

describe("AttributionBreakdown", () => {
  it("renders supplied categories and values without recalculating", () => {
    render(<AttributionBreakdown entries={ENTRIES} metricLabel="ticket sales" period="November 2026" />);
    expect(screen.getByRole("heading", { name: "Where ticket sales came from" })).toBeInTheDocument();
    expect(screen.getByText("Period: November 2026")).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Source mix" });
    expect(within(list).getAllByRole("listitem")[0]).toHaveTextContent("Promoter: 120 (40%)");
    expect(within(list).getAllByRole("listitem")[1]).toHaveTextContent("DJ: 30");
    expect(within(list).getAllByRole("listitem")[1].textContent).not.toMatch(/%/);
  });

  it("keeps zero values and says what they mean", () => {
    render(<AttributionBreakdown entries={ENTRIES} />);
    expect(screen.getByText(/Some sources have no activity this period/)).toBeInTheDocument();
    const row = screen.getByRole("row", { name: /School/ });
    expect(within(row).getAllByRole("cell")[0]).toHaveTextContent("0");
  });

  it("supports chart-only and table-only presentation", () => {
    const { rerender } = render(<AttributionBreakdown entries={ENTRIES} presentation="table" />);
    expect(screen.queryByRole("list", { name: "Source mix" })).not.toBeInTheDocument();
    expect(screen.getByRole("table", { name: /by source/ })).toBeInTheDocument();
    rerender(<AttributionBreakdown entries={ENTRIES} presentation="chart" />);
    expect(screen.getByRole("list", { name: "Source mix" })).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("handles a missing category by simply not showing it", () => {
    render(<AttributionBreakdown entries={[{ key: "promoter", label: "Promoter", value: "5" }]} />);
    expect(screen.queryByText("DJ")).not.toBeInTheDocument();
    expect(screen.queryByText("Other")).not.toBeInTheDocument();
  });

  it("has an empty state", () => {
    render(<AttributionBreakdown entries={[]} />);
    expect(screen.getByText("No sources were supplied for this period.")).toBeInTheDocument();
  });
});
