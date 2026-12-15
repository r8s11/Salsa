import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { TicketVisibilityControl } from "./TicketVisibilityControl";

describe("TicketVisibilityControl", () => {
  it("reports the chosen option and stays controlled by the parent", () => {
    const onChange = vi.fn();
    render(<TicketVisibilityControl value="public" onChange={onChange} />);
    fireEvent.click(screen.getByLabelText(/Hidden/));
    expect(onChange).toHaveBeenCalledWith("hidden");
    expect(screen.getByLabelText(/Public/)).toBeChecked();
  });

  it("explains that hidden is kept, not deleted", () => {
    render(<TicketVisibilityControl value="hidden" onChange={vi.fn()} />);
    expect(screen.getByText(/kept, not deleted/)).toBeInTheDocument();
  });

  it("renders only the supplied options", () => {
    render(<TicketVisibilityControl value="public" onChange={vi.fn()} options={["public"]} />);
    expect(screen.getByLabelText(/Public/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Hidden/)).not.toBeInTheDocument();
  });

  it("disables every option while disabled or read-only", () => {
    const { rerender } = render(<TicketVisibilityControl value="public" onChange={vi.fn()} disabled />);
    expect(screen.getByLabelText(/Public/)).toBeDisabled();
    rerender(<TicketVisibilityControl value="public" onChange={vi.fn()} readOnly />);
    expect(screen.getByLabelText(/Hidden/)).toBeDisabled();
  });
});
