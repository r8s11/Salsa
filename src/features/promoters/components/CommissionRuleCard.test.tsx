import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { CommissionRuleCard } from "./CommissionRuleCard";

describe("CommissionRuleCard", () => {
  it("shows the supplied terms and period", () => {
    render(<CommissionRuleCard name="Standard promoter" scope="All events" commission="10% of ticket sales" activeFrom="2026-01-01T00:00:00Z" activeTo="2026-12-31T00:00:00Z" status="active" />);
    expect(screen.getByText("Standard promoter")).toBeInTheDocument();
    expect(screen.getByText("All events")).toBeInTheDocument();
    expect(screen.getByText("10% of ticket sales")).toBeInTheDocument();
    expect(screen.getByText(/2026-01-01 to 2026-12-31/)).toBeInTheDocument();
  });

  it.each([
    ["draft", "Draft"],
    ["active", "Active"],
    ["paused", "Paused"],
    ["ended", "Ended"],
  ] as const)("labels %s clearly", (status, text) => {
    render(<CommissionRuleCard name="Rule" status={status} />);
    expect(screen.getByText(new RegExp(text))).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Commission rule Rule" })).toHaveAttribute("data-status", status);
  });

  it("handles an unrecognized status without interpreting it", () => {
    render(<CommissionRuleCard name="Rule" status="grandfathered" />);
    const card = screen.getByRole("article");
    expect(card).toHaveTextContent("Status not recognized");
    expect(card.textContent).not.toMatch(/grandfathered/);
    expect(card).toHaveAttribute("data-status", "other");
  });

  it("says so when status and period are not supplied", () => {
    render(<CommissionRuleCard name="Rule" />);
    expect(screen.getByText("Status not reported")).toBeInTheDocument();
  });

  it("offers view and edit only when supplied and permitted", () => {
    const onView = vi.fn();
    const onEdit = vi.fn();
    const { rerender } = render(<CommissionRuleCard name="Rule" onView={onView} onEdit={onEdit} />);
    fireEvent.click(screen.getByRole("button", { name: "View" }));
    expect(onView).toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    rerender(<CommissionRuleCard name="Rule" onView={onView} onEdit={onEdit} canEdit />);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalled();
  });

  it("never calculates an amount", () => {
    render(<CommissionRuleCard name="Rule" commission="10%" />);
    expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
  });
});
