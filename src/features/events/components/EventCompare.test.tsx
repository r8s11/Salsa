import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ScheduleXEvent } from "../model/types";
import EventCompare from "./EventCompare";

const event = (over: Partial<ScheduleXEvent>): ScheduleXEvent => ({
  id: "a",
  title: "Social A",
  start: "2026-12-20 20:00",
  end: "2026-12-21 00:00",
  calendarId: "social",
  ...over,
});

const props = { onRemove: vi.fn(), onOpen: vi.fn(), onClear: vi.fn() };

describe("EventCompare", () => {
  it("renders nothing with no events", () => {
    const { container } = render(<EventCompare events={[]} {...props} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows known facts and says Not listed for an unknown price", () => {
    render(
      <EventCompare
        events={[
          event({ id: "a", title: "Free night", priceType: "free", location: "Studio Azul", danceStyles: ["salsa"] }),
          event({ id: "b", title: "Unpriced night", location: "Loft 9", danceStyles: ["bachata"] }),
        ]}
        {...props}
      />
    );
    expect(screen.getByText("Free night")).toBeInTheDocument();
    expect(screen.getByText("Free")).toBeInTheDocument();
    // Only the unpriced event's cost cell is unknown; the rest are recorded.
    const rows = screen.getAllByRole("row");
    const costRow = rows.find((row) => within(row).queryByRole("rowheader", { name: "Cost" }))!;
    expect(within(costRow).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["Free", "Not listed"]);
  });

  it("removes any one event and opens details for another", () => {
    const onRemove = vi.fn();
    const onOpen = vi.fn();
    render(<EventCompare events={[event({ id: "a", title: "Social A" }), event({ id: "b", title: "Social B" })]} {...props} onRemove={onRemove} onOpen={onOpen} />);
    const row = screen.getByRole("columnheader", { name: "Social B" }).closest("[role=table]")!;
    fireEvent.click(within(row as HTMLElement).getByRole("button", { name: "Remove Social B from comparison" }));
    expect(onRemove).toHaveBeenCalledWith("b");
    fireEvent.click(within(row as HTMLElement).getAllByRole("button", { name: "Details" })[1]);
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: "b" }));
  });
});
