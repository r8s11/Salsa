import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { AttendeeSearch } from "./AttendeeSearch";

describe("AttendeeSearch", () => {
  it("is controlled by the parent", () => {
    const onChange = vi.fn();
    render(<AttendeeSearch value="ana" onChange={onChange} />);
    expect(screen.getByLabelText("Search attendees")).toHaveValue("ana");
    fireEvent.change(screen.getByLabelText("Search attendees"), { target: { value: "ana m" } });
    expect(onChange).toHaveBeenCalledWith("ana m");
  });

  it("clears through the clear action and Escape", () => {
    const onClear = vi.fn();
    render(<AttendeeSearch value="ana" onChange={vi.fn()} onClear={onClear} />);
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    fireEvent.keyDown(screen.getByLabelText("Search attendees"), { key: "Escape" });
    expect(onClear).toHaveBeenCalledTimes(2);
  });

  it("clears by default when no clear handler is given", () => {
    const onChange = vi.fn();
    render(<AttendeeSearch value="ana" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("shows no clear action when empty", () => {
    render(<AttendeeSearch value="" onChange={vi.fn()} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows help text, a loading indicator and a placeholder", () => {
    render(<AttendeeSearch value="" onChange={vi.fn()} helpText="Matches name or email" loading placeholder="Try Ana" />);
    expect(screen.getByPlaceholderText("Try Ana")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Searching…");
    expect(screen.getByLabelText("Search attendees")).toHaveAccessibleDescription("Matches name or email");
  });

  it("keeps focus and value while the list refreshes", () => {
    const { rerender } = render(<AttendeeSearch value="ana" onChange={vi.fn()} />);
    const input = screen.getByLabelText("Search attendees");
    input.focus();
    rerender(<AttendeeSearch value="ana" onChange={vi.fn()} loading />);
    expect(screen.getByLabelText("Search attendees")).toHaveFocus();
    expect(screen.getByLabelText("Search attendees")).toHaveValue("ana");
  });

  it("can be disabled and relabelled for another surface", () => {
    render(<AttendeeSearch value="" onChange={vi.fn()} disabled label="Search check-ins" />);
    expect(screen.getByLabelText("Search check-ins")).toBeDisabled();
  });
});
