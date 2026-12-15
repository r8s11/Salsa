import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { AttributionSourceBadge } from "./AttributionSourceBadge";

describe("AttributionSourceBadge", () => {
  it.each([
    ["promoter", "Promoter"],
    ["instructor", "Instructor"],
    ["dj", "DJ"],
    ["school", "School"],
    ["campaign", "Campaign"],
  ] as const)("labels %s", (source, text) => {
    render(<AttributionSourceBadge source={source} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it("keeps unknown traffic distinct from direct", () => {
    const { rerender } = render(<AttributionSourceBadge source="unknown" />);
    expect(screen.getByText("Unknown source")).toHaveAttribute("data-source", "unknown");
    rerender(<AttributionSourceBadge source="direct" />);
    expect(screen.getByText("Direct")).toHaveAttribute("data-source", "direct");
  });

  it("treats an unrecognized value as unknown without echoing it", () => {
    render(<AttributionSourceBadge source="telepathy" />);
    const badge = screen.getByText("Unknown source");
    expect(badge).toHaveAttribute("data-source", "unknown");
    expect(badge.textContent).not.toMatch(/telepathy/);
  });

  it("shows identity only to a viewer allowed to see it, in the expanded variant", () => {
    const { rerender } = render(<AttributionSourceBadge source="promoter" identity="Ana" variant="expanded" canViewIdentity />);
    expect(screen.getByText(/Ana/)).toBeInTheDocument();
    rerender(<AttributionSourceBadge source="promoter" identity="Ana" variant="expanded" />);
    expect(screen.queryByText(/Ana/)).not.toBeInTheDocument();
    expect(screen.getByText(/Source details are private/)).toBeInTheDocument();
    rerender(<AttributionSourceBadge source="promoter" identity="Ana" variant="compact" canViewIdentity />);
    expect(screen.queryByText(/Ana/)).not.toBeInTheDocument();
  });
});
