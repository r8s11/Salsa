import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { AttendanceSummary } from "./AttendanceSummary";

describe("AttendanceSummary", () => {
  it("shows only supplied metrics", () => {
    render(<AttendanceSummary confirmedRegistrations={40} checkedIn={25} />);
    expect(screen.getByText("Confirmed registrations").nextSibling).toHaveTextContent("40");
    expect(screen.getByText("Checked in").nextSibling).toHaveTextContent("25");
    expect(screen.queryByText("Walk-ins")).not.toBeInTheDocument();
  });

  it("keeps registrations and attendance distinct", () => {
    render(<AttendanceSummary confirmedRegistrations={40} checkedIn={25} />);
    const labels = screen.getAllByRole("term").map((el) => el.textContent);
    expect(labels).toContain("Confirmed registrations");
    expect(labels).toContain("Checked in");
  });

  it("never infers a missing count or a percentage", () => {
    render(<AttendanceSummary checkedIn={25} />);
    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
    expect(screen.queryByText("Confirmed registrations")).not.toBeInTheDocument();
  });

  it("keeps a real zero", () => {
    render(<AttendanceSummary checkedIn={0} walkIns={0} />);
    expect(screen.getByText("Checked in").nextSibling).toHaveTextContent("0");
    expect(screen.getByText("Walk-ins").nextSibling).toHaveTextContent("0");
  });

  it("gives the progress visual a text equivalent", () => {
    render(<AttendanceSummary attendancePercent={62.5} />);
    expect(screen.getByText("62.5% of expected attendees are checked in")).toBeInTheDocument();
    expect(document.querySelector("[aria-hidden='true']")).toBeInTheDocument();
  });

  it("clamps a supplied percentage and supports compact layout", () => {
    render(<AttendanceSummary attendancePercent={140} compact />);
    expect(screen.getByText("100% of expected attendees are checked in")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Attendance" })).toHaveAttribute("data-compact", "true");
  });

  it("says when there is nothing yet", () => {
    render(<AttendanceSummary />);
    expect(screen.getByText("No attendance figures yet.")).toBeInTheDocument();
  });
});
