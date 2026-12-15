import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { TicketQuantityInput } from "./TicketQuantityInput";

describe("TicketQuantityInput", () => {
  it("steps within the supplied bounds", () => {
    const onChange = vi.fn();
    render(<TicketQuantityInput value={1} min={0} max={2} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }));
    expect(onChange).toHaveBeenCalledWith(2);
    fireEvent.click(screen.getByRole("button", { name: "Decrease quantity" }));
    expect(onChange).toHaveBeenCalledWith(0);
  });

  it("disables the steppers at each bound", () => {
    const { rerender } = render(<TicketQuantityInput value={2} min={0} max={2} onChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Increase quantity" })).toBeDisabled();
    rerender(<TicketQuantityInput value={0} min={0} max={2} onChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Decrease quantity" })).toBeDisabled();
  });

  it("keeps zero distinct from unlimited", () => {
    const { rerender } = render(<TicketQuantityInput value={0} onChange={vi.fn()} />);
    expect(screen.getByLabelText("Quantity")).toHaveValue(0);
    expect(screen.getByText(/min 0/)).toBeInTheDocument();
    rerender(<TicketQuantityInput value={0} unlimited onUnlimitedChange={vi.fn()} onChange={vi.fn()} />);
    expect(screen.getByLabelText("Quantity")).toHaveValue(null);
    expect(screen.getByLabelText("Unlimited")).toBeChecked();
  });

  it("reports empty intermediate input as null", () => {
    const onChange = vi.fn();
    render(<TicketQuantityInput value={3} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Quantity"), { target: { value: "" } });
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("does not change the value while read-only", () => {
    render(<TicketQuantityInput value={3} readOnly onChange={vi.fn()} />);
    expect(screen.getByLabelText("Quantity")).toHaveAttribute("readonly");
    expect(screen.getByRole("button", { name: "Increase quantity" })).toBeDisabled();
  });

  it("announces an invalid value", () => {
    render(<TicketQuantityInput value={-1} error="Must be at least 0" onChange={vi.fn()} />);
    expect(screen.getByLabelText("Quantity")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Must be at least 0");
  });
});
