import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RepeatAttendeeMetrics } from "./RepeatAttendeeMetrics";

describe("RepeatAttendeeMetrics", () => {
  it("renders supplied counts and definition without inferring", () => {
    render(
      <RepeatAttendeeMetrics
        firstTime={10}
        returning={2}
        definition="Returning attendee attended a different event in the period."
        eventSet="Fall series"
        timePeriod="Last 90 days"
      />,
    );
    expect(screen.getByText("First-time attendees: 10")).toBeDefined();
    expect(screen.getByText("Returning attendees: 2")).toBeDefined();
    expect(screen.getByText(/Definition: Returning attendee attended a different event in the period\./)).toBeDefined();
    expect(screen.getByText("Event set: Fall series")).toBeDefined();
    expect(screen.getByText("Time period: Last 90 days")).toBeDefined();
  });

  it("shows no-data, loading and error states", () => {
    const { rerender } = render(<RepeatAttendeeMetrics />);
    expect(screen.getByText("No repeat attendee data supplied.")).toBeDefined();
    rerender(<RepeatAttendeeMetrics loading />);
    expect(screen.getByRole("status").textContent).toContain("Loading");
    rerender(<RepeatAttendeeMetrics error="boom" />);
    expect(screen.getByRole("alert").textContent).toContain("boom");
  });
});
