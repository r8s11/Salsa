import { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { TicketTypeForm, type TicketTypeFormValue } from "./TicketTypeForm";

const EMPTY: TicketTypeFormValue = { name: "", price: null, quantity: null, visibility: "public", startsAt: null, endsAt: null };

function Controlled(props: { onSubmit?: (v: TicketTypeFormValue) => void; errors?: { name?: string } }) {
  const [value, setValue] = useState(EMPTY);
  return <TicketTypeForm value={value} onChange={setValue} onSubmit={props.onSubmit ?? (() => {})} errors={props.errors} onCancel={() => {}} />;
}

describe("TicketTypeForm", () => {
  it("creates with a create label and submits the typed values", () => {
    const onSubmit = vi.fn();
    render(<Controlled onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "GA" } });
    fireEvent.click(screen.getByRole("button", { name: "Create ticket type" }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ name: "GA" }));
  });

  it("supports edit mode with initial values and an edit label", () => {
    const onChange = vi.fn();
    render(<TicketTypeForm mode="edit" value={{ ...EMPTY, name: "VIP" }} onChange={onChange} onSubmit={vi.fn()} />);
    expect(screen.getByLabelText("Name")).toHaveValue("VIP");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
  });

  it("indicates unsaved changes only after an edit", () => {
    const { rerender } = render(<TicketTypeForm value={{ ...EMPTY, name: "A" }} initialValue={{ ...EMPTY, name: "A" }} onChange={vi.fn()} onSubmit={vi.fn()} />);
    expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();
    rerender(<TicketTypeForm value={{ ...EMPTY, name: "B" }} initialValue={{ ...EMPTY, name: "A" }} onChange={vi.fn()} onSubmit={vi.fn()} />);
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
  });

  it("shows inline validation and keeps the entered value", () => {
    render(<Controlled errors={{ name: "Name is required" }} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Kept" } });
    expect(screen.getByLabelText("Name")).toHaveValue("Kept");
    expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Name is required");
  });

  it("calls cancel without submitting", () => {
    const onSubmit = vi.fn();
    render(<TicketTypeForm value={EMPTY} onChange={vi.fn()} onSubmit={onSubmit} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
