import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PromoterProgramOverview } from "./PromoterProgramOverview";

describe("PromoterProgramOverview", () => {
  it("renders metrics", () => {
    render(<PromoterProgramOverview metrics={[{ label: "Active", value: 5 }]} />);
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
  });
  it("shows unavailable as dash", () => {
    render(<PromoterProgramOverview metrics={[{ label: "Invites", value: null }]} />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });
  it("loading state", () => {
    render(<PromoterProgramOverview metrics={[]} loading />);
    expect(screen.getByRole("status")).toBeInTheDocument();
  });
  it("error state", () => {
    render(<PromoterProgramOverview metrics={[]} error="boom" />);
    expect(screen.getByRole("alert")).toHaveTextContent("boom");
  });
  it("permission denied", () => {
    render(<PromoterProgramOverview metrics={[]} permissionDenied />);
    expect(screen.getByRole("alert")).toHaveTextContent("access");
  });
  it("empty metrics", () => {
    render(<PromoterProgramOverview metrics={[]} />);
    expect(screen.getByText(/No promoter metrics/)).toBeInTheDocument();
  });
  it("callbacks fire", () => {
    const onView = vi.fn();
    render(<PromoterProgramOverview metrics={[{ label: "A", value: 1 }]} onViewPromoters={onView} />);
    fireEvent.click(screen.getByText("View promoters"));
    expect(onView).toHaveBeenCalled();
  });
});