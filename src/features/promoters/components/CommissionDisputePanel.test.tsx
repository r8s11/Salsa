import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { CommissionDisputePanel } from "./CommissionDisputePanel";

describe("CommissionDisputePanel", () => {
  it("shows supplied dispute status, reason, dates and metadata", () => {
    render(
      <CommissionDisputePanel
        dispute={{ id: "d1", status: "Under review", reason: "Rate looks wrong", openedAt: "2026-12-02", updatedAt: "2026-12-04", metadata: [{ label: "Reference", value: "COM-1" }] }}
      />,
    );
    const panel = screen.getByRole("region", { name: "Your dispute" });
    expect(panel).toHaveTextContent("Under review");
    expect(panel).toHaveTextContent("Rate looks wrong");
    expect(panel).toHaveTextContent("COM-1");
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });

  it("offers a form only when the parent marks it available", () => {
    const onSubmit = vi.fn();
    const { rerender } = render(<CommissionDisputePanel onSubmit={onSubmit} />);
    expect(screen.queryByLabelText("Why is this commission wrong?")).not.toBeInTheDocument();
    expect(screen.getByText("No dispute has been filed for this record.")).toBeInTheDocument();
    rerender(<CommissionDisputePanel canSubmit onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText("Why is this commission wrong?"), { target: { value: "I expected 120, not 84" } });
    fireEvent.click(screen.getByRole("button", { name: "Send dispute" }));
    expect(onSubmit).toHaveBeenCalledWith("I expected 120, not 84");
  });

  it("requires a reason before sending", () => {
    const onSubmit = vi.fn();
    render(<CommissionDisputePanel canSubmit onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole("button", { name: "Send dispute" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Please explain the problem");
    expect(screen.getByLabelText("Why is this commission wrong?")).toHaveAttribute("aria-invalid", "true");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("shows pending and confirmation states as supplied", () => {
    const { rerender } = render(<CommissionDisputePanel canSubmit onSubmit={vi.fn()} submitting />);
    expect(screen.getByRole("button", { name: "Sending…" })).toBeDisabled();
    expect(screen.getByLabelText("Why is this commission wrong?")).toBeDisabled();
    rerender(<CommissionDisputePanel canSubmit onSubmit={vi.fn()} justSubmitted />);
    expect(screen.getByRole("status")).toHaveTextContent("Your dispute was sent for review.");
    expect(screen.getByRole("button", { name: "Send dispute" })).toBeDisabled();
  });

  it("shows a resolved dispute and an error state", () => {
    const { rerender } = render(<CommissionDisputePanel dispute={{ id: "d1", status: "Resolved" }} error="Could not send" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not send");
    expect(screen.getByRole("region", { name: "Your dispute" })).toHaveTextContent("Resolved");
    expect(screen.getByText("The team reviews disputes. This page does not decide the outcome.")).toBeInTheDocument();
    rerender(<CommissionDisputePanel canSubmit onSubmit={vi.fn()} />);
    expect(screen.queryByText(/outcome decided/)).not.toBeInTheDocument();
  });
});
