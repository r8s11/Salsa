import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PromoterLeaderboard } from "./PromoterLeaderboard";

const ENTRIES = [
  { rank: 1, name: "Ana", metricLabel: "Signed-up rate", metricValue: 0.8, scope: "Salsa", period: "Last 30 days" },
  { rank: 1, name: "Bo", metricLabel: "Signed-up rate", metricValue: 0.8, scope: "Bachata", period: "Last 30 days" },
];

describe("PromoterLeaderboard", () => {
  it("renders supplied entries with explicit metric and ties shown", () => {
    render(<PromoterLeaderboard entries={ENTRIES} metricKey="sign_up" />);
    expect(screen.getByText("Ranking metric: sign_up")).toBeDefined();
    expect(screen.getByText("Ana")).toBeDefined();
    expect(screen.getAllByText(/Signed-up rate \(0.8\)/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("1").length).toBeGreaterThan(0);
  });

  it("calls onSelectPromoter from row buttons", async () => {
    const onSelectPromoter = vi.fn();
    render(<PromoterLeaderboard entries={ENTRIES} onSelectPromoter={onSelectPromoter} />);
    await userEvent.click(screen.getByRole("button", { name: "View Ana" }));
    expect(onSelectPromoter).toHaveBeenCalledWith(ENTRIES[0]);
  });

  it("shows empty, loading and error states", () => {
    const { rerender } = render(<PromoterLeaderboard entries={[]} />);
    expect(screen.getByText("No leaderboard entries supplied.")).toBeDefined();
    rerender(<PromoterLeaderboard loading />);
    expect(screen.getByRole("status").textContent).toContain("Loading");
    rerender(<PromoterLeaderboard error="boom" />);
    expect(screen.getByRole("alert").textContent).toContain("boom");
  });
});
