import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { PromoterActivityFeed } from "./PromoterActivityFeed";

const ITEMS = [
  { id: "1", type: "invitation.sent", timestamp: "2026-12-01T10:00:00Z", actor: "Marta", description: "Invited Ana" },
  { id: "2", type: "status.changed", timestamp: "2026-12-03T09:00:00Z" },
  { id: "3", type: "assignment.created", timestamp: "2026-12-02T12:00:00Z", eventName: "Friday Social" },
];

describe("PromoterActivityFeed", () => {
  it("orders activity chronologically, newest first", () => {
    render(<PromoterActivityFeed items={ITEMS} />);
    const labels = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(labels[0]).toContain("Status changed");
    expect(labels[1]).toContain("Assigned to an event");
    expect(labels[2]).toContain("Invitation sent");
  });

  it("shows attribution and context only when supplied", () => {
    render(<PromoterActivityFeed items={ITEMS} />);
    const items = screen.getAllByRole("listitem");
    expect(items[2]).toHaveTextContent("By Marta");
    expect(items[2]).toHaveTextContent("Invited Ana");
    expect(items[0]).not.toHaveTextContent("By ");
    expect(items[1]).toHaveTextContent("Friday Social");
  });

  it("never invents an event for a missing timestamp or actor", () => {
    render(<PromoterActivityFeed items={[{ id: "x", type: "invitation.sent", timestamp: "not-a-date" }]} />);
    const item = screen.getByRole("listitem");
    expect(item.querySelector("time")).toBeNull();
    expect(item).not.toHaveTextContent("By ");
  });

  it("handles an unknown activity type without interpreting it", () => {
    render(<PromoterActivityFeed items={[{ id: "u", type: "teleported", timestamp: "2026-12-05T00:00:00Z" }]} />);
    const item = screen.getByRole("listitem");
    expect(item).toHaveAttribute("data-type", "unknown");
    expect(item).toHaveTextContent("This activity type is not recognized yet.");
    expect(item).not.toHaveTextContent("teleported");
  });

  it("handles empty, loading and error states", () => {
    const { rerender } = render(<PromoterActivityFeed items={[]} />);
    expect(screen.getByText("No promoter activity yet.")).toBeInTheDocument();
    rerender(<PromoterActivityFeed items={[]} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading activity…");
    rerender(<PromoterActivityFeed items={[]} error="Could not load" onRetry={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load");
  });

  it("loads more only when the parent says there is more", () => {
    const onLoadMore = vi.fn();
    const { rerender } = render(<PromoterActivityFeed items={ITEMS} onLoadMore={onLoadMore} />);
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
    rerender(<PromoterActivityFeed items={ITEMS} hasMore onLoadMore={onLoadMore} loadingMore />);
    const button = screen.getByRole("button", { name: "Loading more…" });
    expect(button).toBeDisabled();
    rerender(<PromoterActivityFeed items={ITEMS} hasMore onLoadMore={onLoadMore} />);
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(onLoadMore).toHaveBeenCalled();
  });
});
