import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PromoterAssignmentPanel } from "./PromoterAssignmentPanel";

const CURRENT = [{ id: "1", displayName: "Ana", relationshipStatus: "Active" }];
const ELIGIBLE = [...CURRENT, { id: "2", displayName: "Beto", relationshipStatus: "Invited" }];

describe("PromoterAssignmentPanel", () => {
  it("shows current assignments and only new eligible promoters", () => {
    render(<PromoterAssignmentPanel current={CURRENT} eligible={ELIGIBLE} />);
    expect(screen.getByText("Assigned promoters")).toBeInTheDocument();
    expect(screen.getByLabelText(/Beto/)).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /Ana/ })).not.toBeInTheDocument();
  });

  it("reviews proposed changes before submitting them", () => {
    const onSubmit = vi.fn();
    render(<PromoterAssignmentPanel current={CURRENT} eligible={ELIGIBLE} onSubmit={onSubmit} />);
    expect(screen.queryByRole("region", { name: "Proposed changes" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/Beto/));
    expect(screen.getByText("1 to add, 0 to remove")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save assignments" }));
    expect(onSubmit).toHaveBeenCalledWith(["2"], []);
  });

  it("marks a removal and reports it to the parent", () => {
    const onRemove = vi.fn();
    const onSubmit = vi.fn();
    render(<PromoterAssignmentPanel current={CURRENT} eligible={ELIGIBLE} onRemove={onRemove} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(onRemove).toHaveBeenCalledWith("1");
    expect(screen.getByRole("button", { name: "Undo removal" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Save assignments" }));
    expect(onSubmit).toHaveBeenCalledWith([], ["1"]);
  });

  it("shows an empty assignment list", () => {
    render(<PromoterAssignmentPanel current={[]} eligible={ELIGIBLE} />);
    expect(screen.getByText("No promoters are assigned yet.")).toBeInTheDocument();
  });

  it("has loading, error and permission states", () => {
    const { rerender } = render(<PromoterAssignmentPanel current={[]} eligible={[]} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading assignments…");
    rerender(<PromoterAssignmentPanel current={[]} eligible={[]} error="Could not load" onRetry={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load");
    rerender(<PromoterAssignmentPanel current={[]} eligible={[]} canManage={false} />);
    expect(screen.getByText(/do not have permission/)).toBeInTheDocument();
  });

  it("never persists by itself", () => {
    render(<PromoterAssignmentPanel current={CURRENT} eligible={ELIGIBLE} />);
    fireEvent.click(screen.getByLabelText(/Beto/));
    expect(screen.queryByRole("button", { name: "Save assignments" })).not.toBeInTheDocument();
    expect(screen.getByText("1 to add, 0 to remove")).toBeInTheDocument();
  });
});
