import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import PublicSchedule from "./PublicSchedule";

const mocks = vi.hoisted(() => ({ fetchPublicSchedule: vi.fn() }));
vi.mock("../api/scheduleEntriesRepo", () => mocks);

const segment = (overrides: Record<string, unknown>) => ({
  id: "s1",
  local_date: "2026-12-20",
  starts_at: "19:00:00",
  ends_at: "20:00:00",
  title: "Beginner class",
  description: null,
  kind: "class",
  space: "Main Stage",
  ...overrides,
});

beforeEach(() => vi.clearAllMocks());

describe("PublicSchedule", () => {
  it("renders nothing when the event has no program", async () => {
    mocks.fetchPublicSchedule.mockResolvedValue([]);
    const { container } = render(<PublicSchedule eventId="ev-1" />);
    await vi.waitFor(() => expect(mocks.fetchPublicSchedule).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it("lists segments in order with times and rooms", async () => {
    mocks.fetchPublicSchedule.mockResolvedValue([
      segment({}),
      segment({ id: "s2", starts_at: "20:30:00", ends_at: null, title: "Social", space: null }),
    ]);
    render(<PublicSchedule eventId="ev-1" />);
    expect(await screen.findByText("Beginner class")).toBeInTheDocument();
    expect(screen.getByText("19:00")).toBeInTheDocument();
    expect(screen.getByText("in Main Stage")).toBeInTheDocument();
    expect(screen.getByText("Social")).toBeInTheDocument();
    // An open-ended segment shows only its start.
    expect(screen.queryByText("20:30 – ")).not.toBeInTheDocument();
  });

  it("groups a multi-day program by day", async () => {
    mocks.fetchPublicSchedule.mockResolvedValue([
      segment({}),
      segment({ id: "s2", local_date: "2026-12-21", title: "Day two" }),
    ]);
    render(<PublicSchedule eventId="ev-1" />);
    await screen.findByText("Day two");
    expect(screen.getByText("2026-12-20")).toBeInTheDocument();
    expect(screen.getByText("2026-12-21")).toBeInTheDocument();
  });

  it("shows a short error instead of a broken section", async () => {
    mocks.fetchPublicSchedule.mockRejectedValue(new Error("offline"));
    render(<PublicSchedule eventId="ev-1" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("The program could not be loaded.");
    expect(screen.queryByText("offline")).not.toBeInTheDocument();
  });
});
