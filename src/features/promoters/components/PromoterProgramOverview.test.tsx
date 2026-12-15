import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PromoterProgramOverview } from "./PromoterProgramOverview";

describe("PromoterProgramOverview", () => {
  it("renders only supplied metrics with their definitions", () => {
    render(<PromoterProgramOverview metrics={{ activePromoters: 3, trackedReferrals: 40 }} />);
    expect(screen.getByText("Active promoters").nextSibling).toHaveTextContent("3");
    expect(screen.getByText("Tracked referrals").nextSibling).toHaveTextContent("40");
    expect(screen.queryByText("Assigned events")).not.toBeInTheDocument();
    expect(screen.getByText("Active promoters")).toHaveAttribute("title", "Promoters with an active status on the program.");
  });

  it("keeps a real zero visible instead of hiding it", () => {
    render(<PromoterProgramOverview metrics={{ activePromoters: 0 }} />);
    expect(screen.getByText("Active promoters").nextSibling).toHaveTextContent("0");
  });

  it("shows an empty state with no fabricated totals", () => {
    render(<PromoterProgramOverview metrics={{}} />);
    expect(screen.getByText(/No promoter activity yet/)).toBeInTheDocument();
    expect(screen.queryByRole("term")).not.toBeInTheDocument();
  });

  it("has loading, error and permission states", () => {
    const { rerender } = render(<PromoterProgramOverview loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading the promoter program…");
    rerender(<PromoterProgramOverview error="Could not load the program" onRetry={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load the program");
    rerender(<PromoterProgramOverview canView={false} />);
    expect(screen.getByText(/do not have permission/)).toBeInTheDocument();
  });

  it("routes the navigation actions", () => {
    const onInvite = vi.fn();
    const onView = vi.fn();
    render(
      <PromoterProgramOverview
        metrics={{ activePromoters: 1 }}
        actions={[{ label: "Invite a promoter", onAction: onInvite }, { label: "View promoters", onAction: onView }]}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Invite a promoter" }));
    expect(onInvite).toHaveBeenCalled();
    expect(screen.getByRole("group", { name: "Promoter program actions" })).toBeInTheDocument();
  });
});
