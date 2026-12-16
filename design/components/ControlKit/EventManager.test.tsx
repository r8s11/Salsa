import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { EventManager } from "./EventManager";

const baseProps = {
  title: "December 2026",
  view: "month-grid" as const,
  compact: false,
  onViewChange: () => {},
  onNavigate: () => {},
  onEventCreate: () => {},
  searchQuery: "",
  onSearchChange: () => {},
  filters: null,
};

describe("EventManager", () => {
  it("is a labelled planner region with its period title", () => {
    render(<EventManager {...baseProps} children={null} />);
    expect(screen.getByRole("region", { name: "Dance event planner" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "December 2026" })).toBeInTheDocument();
  });

  it("offers every view on a wide screen and two on a compact one", () => {
    const { unmount } = render(<EventManager {...baseProps} children={null} />);
    expect(screen.getAllByRole("button", { name: /month/i })).not.toHaveLength(0);
    unmount();

    render(<EventManager {...baseProps} compact children={null} />);
    expect(screen.getByRole("button", { name: "List" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cards" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Month" })).toBeNull();
  });

  it("reports view, search and create actions to the owner", () => {
    const onViewChange = vi.fn();
    const onSearchChange = vi.fn();
    const onEventCreate = vi.fn();
    render(
      <EventManager
        {...baseProps}
        onViewChange={onViewChange}
        onSearchChange={onSearchChange}
        onEventCreate={onEventCreate}
        children={null}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Cards" }));
    expect(onViewChange).toHaveBeenCalledWith("cards");

    fireEvent.change(screen.getByRole("searchbox", { name: "Search events" }), {
      target: { value: "bachata" },
    });
    expect(onSearchChange).toHaveBeenCalledWith("bachata");

    fireEvent.click(screen.getByRole("button", { name: /new event/i }));
    expect(onEventCreate).toHaveBeenCalledOnce();
  });
});
