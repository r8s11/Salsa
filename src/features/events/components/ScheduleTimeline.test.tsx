import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ScheduleTimeline from "./ScheduleTimeline";
import type { ScheduleEntry } from "../api/scheduleEntriesRepo";

const mocks = vi.hoisted(() => ({
  fetchScheduleEntries: vi.fn(),
  reorderScheduleEntries: vi.fn(),
  deleteScheduleEntry: vi.fn(),
}));
vi.mock("../api/scheduleEntriesRepo", () => mocks);

const entry = (id: string, title: string, overrides: Partial<ScheduleEntry> = {}): ScheduleEntry => ({
  id,
  event_id: "ev-1",
  local_date: "2026-12-20",
  starts_at: "19:00:00",
  ends_at: "20:00:00",
  sort_order: Number(id.slice(1)),
  title,
  description: null,
  kind: "class",
  space: null,
  visibility: "public",
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchScheduleEntries.mockResolvedValue([entry("s1", "Beginner class"), entry("s2", "Social")]);
  mocks.reorderScheduleEntries.mockResolvedValue(undefined);
  mocks.deleteScheduleEntry.mockResolvedValue(undefined);
});

describe("ScheduleTimeline", () => {
  it("explains that a new event needs a saved draft before it has a program", () => {
    render(<ScheduleTimeline eventId={null} />);
    expect(screen.getByText(/Save the event draft first/)).toBeInTheDocument();
    expect(mocks.fetchScheduleEntries).not.toHaveBeenCalled();
  });

  it("shows the segments in order with their times", async () => {
    render(<ScheduleTimeline eventId="ev-1" />);
    // Scoped to the program list: a conflict warning is a list too.
    const list = await waitFor(() => {
      const found = document.querySelector(".schedule-timeline__list");
      if (!found) throw new Error("not yet");
      return found as HTMLElement;
    });
    const rows = within(list).getAllByRole("listitem");
    expect(rows.map((row) => row.querySelector(".schedule-timeline__title")?.textContent)).toEqual([
      "Beginner class",
      "Social",
    ]);
    expect(within(rows[0]).getByText("19:00")).toBeInTheDocument();
  });

  it("moves a segment with the keyboard and saves the new order", async () => {
    const user = userEvent.setup();
    render(<ScheduleTimeline eventId="ev-1" />);
    await screen.findAllByRole("listitem");
    const upButtons = screen.getAllByRole("button", { name: /Move .* up/ });
    expect(upButtons[0]).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Move Social up" }));
    expect(mocks.reorderScheduleEntries).toHaveBeenCalledWith("ev-1", ["s2", "s1"]);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent('Moved "Social" to position 1.'));
  });

  it("puts the order back when saving it is refused", async () => {
    const user = userEvent.setup();
    mocks.reorderScheduleEntries.mockRejectedValueOnce(new Error("This segment overlaps another."));
    render(<ScheduleTimeline eventId="ev-1" />);
    await screen.findAllByRole("listitem");
    await user.click(screen.getByRole("button", { name: "Move Social up" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("This segment overlaps another."));
    const rows = screen.getAllByRole("listitem");
    expect(within(rows[0]).getByText("Beginner class")).toBeInTheDocument();
  });

  it("removes a segment and returns focus to the heading", async () => {
    const user = userEvent.setup();
    render(<ScheduleTimeline eventId="ev-1" />);
    await screen.findAllByRole("listitem");
    await user.click(screen.getByRole("button", { name: "Remove Beginner class" }));
    expect(mocks.deleteScheduleEntry).toHaveBeenCalledWith("ev-1", "s1");
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1));
    expect(screen.getByRole("heading", { name: "Program timeline" })).toHaveFocus();
  });

  it("warns about a stored clash in one room, and not about parallel rooms", async () => {
    mocks.fetchScheduleEntries.mockResolvedValue([
      entry("s1", "Class A", { starts_at: "19:00:00", ends_at: "21:00:00", space: "Main" }),
      entry("s2", "Class B", { starts_at: "20:00:00", ends_at: "22:00:00", space: "Main" }),
      entry("s3", "Lounge social", { starts_at: "20:00:00", ends_at: "22:00:00", space: "Lounge" }),
    ]);
    render(<ScheduleTimeline eventId="ev-1" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("1 scheduling conflict");
    expect(screen.getByRole("alert")).toHaveTextContent('Class A" overlaps "Class B');
    expect(screen.getByRole("alert")).not.toHaveTextContent("Lounge social");
  });

  it("shows a load error rather than an empty program", async () => {
    mocks.fetchScheduleEntries.mockRejectedValueOnce(new Error("offline"));
    render(<ScheduleTimeline eventId="ev-1" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("offline");
  });

  it("disables every action while told to", async () => {
    render(<ScheduleTimeline eventId="ev-1" disabled />);
    await screen.findAllByRole("listitem");
    for (const button of screen.getAllByRole("button")) expect(button).toBeDisabled();
  });
});
