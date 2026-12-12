import "temporal-polyfill/global";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CityWeekAnswer from "./CityWeekAnswer";
import type { ScheduleXEvent } from "../../features/events/model/types";

const eventsMock = vi.fn();
const city = vi.fn();
const metroName = vi.fn();

vi.mock("../../contexts/useCity", () => ({
  useCity: () => ({ city: city(), calendarPath: "/calendar", setCity: vi.fn() }),
}));
vi.mock("../../features/metros/hooks/useMetros", () => ({
  useMetroName: () => metroName,
  useMetros: () => ({ metros: [], loading: false, error: null }),
}));
vi.mock("../../features/events/hooks/useEvent", () => ({
  useEvents: () => eventsMock(),
}));

const NOW = Temporal.Instant.from("2026-12-11T17:00:00Z"); // Fri noon Eastern
const TZ = "America/New_York";

function event(id: string, start: string, title: string, location?: string): ScheduleXEvent {
  return {
    id,
    title,
    start,
    end: start,
    calendarId: "social",
    location,
    timeZone: TZ,
  } as ScheduleXEvent;
}

const renderBlock = () =>
  render(
    <MemoryRouter>
      <CityWeekAnswer />
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.spyOn(Temporal.Now, "instant").mockReturnValue(NOW);
  city.mockReturnValue("new-york-city");
  metroName.mockReturnValue("New York City");
  eventsMock.mockReturnValue({ events: [], loading: false, loadFailed: false });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("CityWeekAnswer", () => {
  it("counts this dance week's approved events and lists the next three", () => {
    eventsMock.mockReturnValue({
      events: [
        event("past", "2026-12-09 20:00", "Past Social", "Blue Room"),
        event("fri", "2026-12-11 21:00", "Friday Social", "Blue Room"),
        event("sat", "2026-12-12 22:00", "Saturday Social", "Grand Hall"),
        event("after", "2026-12-13 01:00", "After Midnight", "Loft"),
        event("nextweek", "2026-12-14 20:00", "Next Week Social", "Blue Room"),
      ],
      loading: false,
      loadFailed: false,
    });
    renderBlock();
    expect(
      screen.getByRole("heading", { name: "4 approved events (Dec 7–13)." }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Friday Social · Blue Room/ })).toHaveAttribute(
      "href",
      "/calendar?event=fri",
    );
    expect(screen.getByRole("link", { name: /Saturday Social/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /After Midnight/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Past Social/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Next Week Social/ })).not.toBeInTheDocument();
  });

  it("answers a quiet week honestly and links to the next populated week", () => {
    eventsMock.mockReturnValue({
      events: [event("mw", "2026-12-16 20:00", "Midweek Social", "Blue Room")],
      loading: false,
      loadFailed: false,
    });
    renderBlock();
    expect(
      screen.getByRole("heading", { name: "No approved events listed this week (Dec 7–13)." }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Next listed week: Dec 14–20/)).toBeInTheDocument();
    expect(screen.getByText(/Midweek Social at Blue Room/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /See that week/ })).toHaveAttribute(
      "href",
      "/calendar?week=2026-12-14",
    );
  });

  it("stays honest when nothing upcoming is listed at all", () => {
    renderBlock();
    expect(
      screen.getByRole("heading", { name: "No approved events listed this week (Dec 7–13)." }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open the calendar/ })).toHaveAttribute(
      "href",
      "/calendar",
    );
  });

  it("renders nothing while the feed loads or no city is selected", () => {
    eventsMock.mockReturnValue({ events: [], loading: true, loadFailed: false });
    const { unmount } = renderBlock();
    expect(screen.queryByText(/This week in/)).not.toBeInTheDocument();
    unmount();
    eventsMock.mockReturnValue({ events: [], loading: false, loadFailed: false });
    city.mockReturnValue(null);
    renderBlock();
    expect(screen.queryByText(/This week in/)).not.toBeInTheDocument();
  });
});
