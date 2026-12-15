import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ManualGuestEntry } from "./ManualGuestEntry";

const VALUE = { name: "Ana", category: "guest" as const };

describe("ManualGuestEntry", () => {
  it("collects only contract fields and reports changes", () => {
    const onChange = vi.fn();
    render(<ManualGuestEntry value={VALUE} onChange={onChange} onAdd={vi.fn()} />);
    expect(screen.getByLabelText("Name")).toHaveValue("Ana");
    expect(screen.getByLabelText("Email (optional)")).toBeInTheDocument();
    expect(screen.getByLabelText("Admission")).toBeInTheDocument();
    expect(screen.getByLabelText("Party size")).toHaveAttribute("max", "20");
    expect(screen.getByLabelText("Notes")).toHaveAttribute("maxlength", "500");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Ana M" } });
    expect(onChange).toHaveBeenCalledWith({ ...VALUE, name: "Ana M" });
  });

  it("offers only allowed admission categories", () => {
    render(<ManualGuestEntry value={VALUE} onChange={vi.fn()} onAdd={vi.fn()} />);
    const options = [...(screen.getByLabelText("Admission") as HTMLSelectElement).options].map((o) => o.value);
    expect(options).toEqual(["guest", "comp", "staff", "performer", "instructor", "walk_in"]);
  });

  it("shows validation, duplicate and capacity messages from the parent", () => {
    render(<ManualGuestEntry value={VALUE} onChange={vi.fn()} onAdd={vi.fn()} errors={{ name: "Name is required" }} duplicateWarning="This email is already on the list" capacityNote="3 places left" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Name is required");
    expect(screen.getByRole("status")).toHaveTextContent("already on the list");
    expect(screen.getByText("3 places left")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true");
  });

  it("confirms and cancels through callbacks", () => {
    const onAdd = vi.fn();
    const onCancel = vi.fn();
    render(<ManualGuestEntry value={VALUE} onChange={vi.fn()} onAdd={onAdd} onCancel={onCancel} />);
    fireEvent.click(screen.getByRole("button", { name: "Confirm guest" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onAdd).toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalled();
  });

  it("blocks interaction while loading", () => {
    render(<ManualGuestEntry value={VALUE} onChange={vi.fn()} onAdd={vi.fn()} loading />);
    expect(screen.getByRole("button", { name: "Adding…" })).toBeDisabled();
    expect(screen.getByLabelText("Name")).toBeDisabled();
  });

  it("shows a submit error", () => {
    render(<ManualGuestEntry value={VALUE} onChange={vi.fn()} onAdd={vi.fn()} error="Could not add the guest" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not add the guest");
  });
});
