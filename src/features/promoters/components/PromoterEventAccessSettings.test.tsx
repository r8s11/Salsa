import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PromoterEventAccessSettings } from "./PromoterEventAccessSettings";

const SETTINGS = [
  { key: "sell", label: "Sell tickets", value: true, editable: true, description: "At the door or online" },
  { key: "refund", label: "Issue refunds", value: false, readOnlyReason: "Reserved for event owners." },
];

describe("PromoterEventAccessSettings", () => {
  it("renders the supplied settings and only controls editable ones", () => {
    render(<PromoterEventAccessSettings eventName="Friday Social" promoterName="Ana" settings={SETTINGS} />);
    const sell = screen.getByLabelText("Sell tickets");
    const refund = screen.getByLabelText("Issue refunds");
    expect(sell).toBeEnabled();
    expect(sell).toHaveAccessibleDescription("At the door or online");
    expect(refund).toBeDisabled();
    expect(refund).toHaveAccessibleDescription("Reserved for event owners.");
    expect(screen.getByText(/never the security boundary/)).toBeInTheDocument();
  });

  it("requires a reviewed confirmation before saving consequential changes", () => {
    const onSave = vi.fn();
    render(<PromoterEventAccessSettings eventName="Friday Social" settings={SETTINGS} onSave={onSave} />);
    fireEvent.click(screen.getByLabelText("Sell tickets"));
    fireEvent.click(screen.getByRole("button", { name: "Save access settings" }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText("Sell tickets: Allowed → Not allowed")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm changes" }));
    expect(onSave).toHaveBeenCalledWith({ sell: false });
  });

  it("saves directly when the parent says no confirmation is needed", () => {
    const onSave = vi.fn();
    render(<PromoterEventAccessSettings eventName="Friday Social" settings={SETTINGS} onSave={onSave} confirmationRequired={false} />);
    fireEvent.click(screen.getByLabelText("Sell tickets"));
    fireEvent.click(screen.getByRole("button", { name: "Save access settings" }));
    expect(onSave).toHaveBeenCalledWith({ sell: false });
  });

  it("keeps editing when the organizer backs out of the confirmation", () => {
    const onSave = vi.fn();
    render(<PromoterEventAccessSettings eventName="Friday Social" settings={SETTINGS} onSave={onSave} />);
    fireEvent.click(screen.getByLabelText("Sell tickets"));
    fireEvent.click(screen.getByRole("button", { name: "Save access settings" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Sell tickets")).not.toBeChecked();
  });

  it("does not offer a save until something changes, and locks controls while saving", () => {
    const { rerender } = render(<PromoterEventAccessSettings eventName="Friday Social" settings={SETTINGS} onSave={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Save access settings" })).toBeDisabled();
    rerender(<PromoterEventAccessSettings eventName="Friday Social" settings={SETTINGS} onSave={vi.fn()} saving />);
    expect(screen.getByLabelText("Sell tickets")).toBeDisabled();
  });
});
