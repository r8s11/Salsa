import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { DiscountCodeInput } from "./DiscountCodeInput";

describe("DiscountCodeInput", () => {
  it("applies a typed code", () => {
    const onApply = vi.fn();
    render(<DiscountCodeInput value="DANCE10" onChange={vi.fn()} onApply={onApply} />);
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onApply).toHaveBeenCalled();
  });

  it("cannot apply an empty code", () => {
    render(<DiscountCodeInput value="  " onChange={vi.fn()} onApply={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
  });

  it("keeps the entered code after an invalid attempt", () => {
    render(<DiscountCodeInput value="NOPE" state="invalid" onChange={vi.fn()} onApply={vi.fn()} />);
    expect(screen.getByLabelText("Discount code")).toHaveValue("NOPE");
    expect(screen.getByRole("alert")).toHaveTextContent("not valid");
  });

  it("shows expired and unavailable states from the parent", () => {
    const { rerender } = render(<DiscountCodeInput value="OLD" state="expired" onChange={vi.fn()} onApply={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("expired");
    rerender(<DiscountCodeInput value="OLD" state="unavailable" onChange={vi.fn()} onApply={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("cannot be used");
  });

  it("shows an applied discount only when the parent supplies it, and allows removal", () => {
    const onRemove = vi.fn();
    const { rerender } = render(<DiscountCodeInput value="DANCE10" state="applied" onChange={vi.fn()} onApply={vi.fn()} onRemove={onRemove} />);
    expect(screen.queryByText(/off/)).not.toBeInTheDocument();
    rerender(<DiscountCodeInput value="DANCE10" state="applied" appliedLabel="10% off" onChange={vi.fn()} onApply={vi.fn()} onRemove={onRemove} />);
    expect(screen.getByText("10% off")).toBeInTheDocument();
    expect(screen.getByLabelText("Discount code")).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(onRemove).toHaveBeenCalled();
  });

  it("never shows a discount as applied on its own", () => {
    render(<DiscountCodeInput value="DANCE10" onChange={vi.fn()} onApply={vi.fn()} />);
    expect(screen.queryByText("Remove")).not.toBeInTheDocument();
    expect(screen.queryByText(/off/)).not.toBeInTheDocument();
  });

  it("shows the applying state", () => {
    render(<DiscountCodeInput value="X" state="applying" onChange={vi.fn()} onApply={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Applying…" })).toBeDisabled();
  });
});
