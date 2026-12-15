import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ReferralClickStats } from "./ReferralClickStats";

describe("ReferralClickStats", () => {
  it("shows supplied totals and period verbatim", () => {
    render(<ReferralClickStats stats={{ totalClicks: "1,204", uniqueClicks: "870", period: "November 2026" }} />);
    expect(screen.getByText("Total clicks")).toBeInTheDocument();
    expect(screen.getByText("1,204")).toBeInTheDocument();
    expect(screen.getByText("870")).toBeInTheDocument();
    expect(screen.getByText("Period: November 2026")).toBeInTheDocument();
  });

  it("never invents unique clicks from the total", () => {
    render(<ReferralClickStats stats={{ totalClicks: "1,204" }} />);
    expect(screen.getByText("Total clicks")).toBeInTheDocument();
    expect(screen.queryByText("Unique clicks")).not.toBeInTheDocument();
    expect(screen.queryByText("870")).not.toBeInTheDocument();
  });

  it("shows a trend only when supplied", () => {
    const { rerender } = render(<ReferralClickStats stats={{ totalClicks: "10" }} />);
    expect(screen.queryByText(/Trend:/)).not.toBeInTheDocument();
    rerender(<ReferralClickStats stats={{ totalClicks: "10", trend: { direction: "up", text: "20% more than last month" } }} />);
    expect(screen.getByText(/▲ 20% more than last month/)).toBeInTheDocument();
  });

  it("includes definitions as a textual alternative", () => {
    render(<ReferralClickStats stats={{ totalClicks: "10", definitions: ["A click is one open of the link"] }} />);
    expect(screen.getByText("How these are counted")).toBeInTheDocument();
    expect(screen.getByText("A click is one open of the link")).toBeInTheDocument();
  });

  it("handles no-data and unavailable states without zeros", () => {
    const { rerender } = render(<ReferralClickStats stats={{ noData: true, noDataReason: "The link is new." }} />);
    expect(screen.getByRole("status")).toHaveTextContent("The link is new.");
    rerender(<ReferralClickStats stats={{}} isUnavailable unavailableReason="Stats service is down" />);
    expect(screen.getByRole("status")).toHaveTextContent("Stats service is down");
    expect(screen.queryByText("0")).not.toBeInTheDocument();
  });

  it("says so when neither figure is supplied", () => {
    render(<ReferralClickStats stats={{ period: "November 2026" }} />);
    expect(screen.getByText("No click figures were supplied.")).toBeInTheDocument();
  });
});
