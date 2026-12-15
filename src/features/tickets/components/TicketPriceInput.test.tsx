import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { TicketPriceInput } from "./TicketPriceInput";

describe("TicketPriceInput", () => {
  it("renders label and input", () => {
    render(<TicketPriceInput value={null} onChange={vi.fn()} />);
    expect(screen.getByLabelText("Price")).toBeInTheDocument();
  });

  it("calls onChange with number", () => {
    const onChange = vi.fn();
    render(<TicketPriceInput value={null} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Price"), { target: { value: "12.5" } });
    expect(onChange).toHaveBeenCalledWith(12.5);
  });

  it("calls onChange null on empty", () => {
    const onChange = vi.fn();
    render(<TicketPriceInput value={5} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Price"), { target: { value: "" } });
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("disabled when loading", () => {
    render(<TicketPriceInput value={null} onChange={vi.fn()} loading />);
    expect(screen.getByLabelText("Price")).toBeDisabled();
  });

  it("shows error", () => {
    render(<TicketPriceInput value={null} onChange={vi.fn()} error="Bad price" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Bad price");
  });
});