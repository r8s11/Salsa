import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { AttendeeFilters } from "./AttendeeFilters";

const GROUPS = [
  { id: "registration-state", label: "Registration", options: [{ value: "confirmed", label: "Confirmed" }, { value: "cancelled", label: "Cancelled" }] },
  { id: "check-in", label: "Check-in", options: [{ value: "yes", label: "Checked in" }, { value: "no", label: "Not checked in" }] },
];

describe("AttendeeFilters", () => {
  it("shows the supported filters with All as the default", () => {
    render(<AttendeeFilters groups={GROUPS} selection={{}} onChange={vi.fn()} />);
    expect(screen.getByLabelText("Registration")).toHaveValue("");
    expect(screen.getByLabelText("Check-in")).toHaveValue("");
    expect(screen.getByText("No filters applied")).toBeInTheDocument();
  });

  it("reports a change with the full selection", () => {
    const onChange = vi.fn();
    render(<AttendeeFilters groups={GROUPS} selection={{ "check-in": "yes" }} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Registration"), { target: { value: "confirmed" } });
    expect(onChange).toHaveBeenCalledWith({ "check-in": "yes", "registration-state": "confirmed" });
  });

  it("makes the current selection visible and counts it", () => {
    render(<AttendeeFilters groups={GROUPS} selection={{ "check-in": "yes" }} onChange={vi.fn()} />);
    expect(screen.getByLabelText("Check-in")).toHaveValue("yes");
    expect(screen.getByText("1 filter applied")).toBeInTheDocument();
  });

  it("clears everything through one action", () => {
    const onChange = vi.fn();
    render(<AttendeeFilters groups={GROUPS} selection={{ "check-in": "yes", "registration-state": "confirmed" }} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(onChange).toHaveBeenCalledWith({});
  });

  it("has no clear action when nothing is selected", () => {
    render(<AttendeeFilters groups={GROUPS} selection={{}} onChange={vi.fn()} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("resets one filter to All", () => {
    const onChange = vi.fn();
    render(<AttendeeFilters groups={GROUPS} selection={{ "check-in": "yes" }} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Check-in"), { target: { value: "" } });
    expect(onChange).toHaveBeenCalledWith({ "check-in": null });
  });

  it("supports the compact mobile layout", () => {
    render(<AttendeeFilters groups={GROUPS} selection={{}} onChange={vi.fn()} layout="compact" />);
    expect(screen.getByRole("region", { name: "Attendee filters" })).toHaveAttribute("data-layout", "compact");
  });

  it("runs no query of its own", () => {
    render(<AttendeeFilters groups={[]} selection={{}} onChange={vi.fn()} />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });
});
