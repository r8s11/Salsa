import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { TicketCapacitySummary } from "./TicketCapacitySummary";

describe("TicketCapacitySummary", () => {
  it("shows each supplied figure", () => {
    render(<TicketCapacitySummary capacity={100} sold={40} reserved={5} remaining={55} />);
    expect(screen.getByText("Capacity").nextSibling).toHaveTextContent("100");
    expect(screen.getByText("Remaining").nextSibling).toHaveTextContent("55");
    expect(screen.getByText("40% of capacity")).toBeInTheDocument();
  });

  it("omits a missing metric instead of showing zero", () => {
    render(<TicketCapacitySummary capacity={100} />);
    expect(screen.queryByText("Sold")).not.toBeInTheDocument();
    expect(screen.queryByText("Reserved")).not.toBeInTheDocument();
  });

  it("keeps a real zero visible", () => {
    render(<TicketCapacitySummary sold={0} />);
    expect(screen.getByText("Sold").nextSibling).toHaveTextContent("0");
  });

  it("hides progress when it cannot be computed", () => {
    render(<TicketCapacitySummary capacity={0} sold={0} />);
    expect(screen.queryByText(/% of capacity/)).not.toBeInTheDocument();
  });

  it("prefers a supplied percentage and clamps it", () => {
    const { rerender } = render(<TicketCapacitySummary progressPercent={72} />);
    expect(screen.getByText("72% of capacity")).toBeInTheDocument();
    rerender(<TicketCapacitySummary progressPercent={140} />);
    expect(screen.getByText("100% of capacity")).toBeInTheDocument();
  });

  it("keeps the visual bar out of the accessibility tree", () => {
    render(<TicketCapacitySummary capacity={10} sold={5} />);
    expect(screen.getByText("50% of capacity")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Capacity" }).querySelector("[aria-hidden='true']")).toBeInTheDocument();
  });
});
