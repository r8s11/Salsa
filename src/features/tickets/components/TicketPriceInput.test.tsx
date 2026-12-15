import { useState } from "react";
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

  it("keeps the typed text when the parent echoes the parsed number back", () => {
    function Parent() {
      const [v, setV] = useState<number | null>(null);
      return <TicketPriceInput value={v} onChange={setV} />;
    }
    render(<Parent />);
    const input = screen.getByLabelText("Price");
    fireEvent.change(input, { target: { value: "0.50" } });
    // The parsed value is 0.5; the field must not be rewritten to "0.5".
    expect((input as HTMLInputElement).value).toBe("0.50");
  });

  it("shows a free-ticket state and a currency code", () => {
    render(<TicketPriceInput value={0} onChange={vi.fn()} currency="EUR" />);
    expect(screen.getByText("Free")).toBeInTheDocument();
    expect(screen.getByText("EUR")).toBeInTheDocument();
  });

  it("shows error", () => {
    render(<TicketPriceInput value={null} onChange={vi.fn()} error="Bad price" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Bad price");
  });
});