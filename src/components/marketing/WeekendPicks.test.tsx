import "temporal-polyfill/global";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import WeekendPicks from "./WeekendPicks";
import type { DatabaseEvent } from "../../types/events";
import type { Itinerary, ItineraryItem } from "../../features/itineraries/model/types";

const published = vi.fn();
const city = vi.fn();
const metroName = vi.fn();

vi.mock("../../contexts/useCity", () => ({ useCity: () => ({ city: city(), setCity: vi.fn() }) }));
vi.mock("../../features/metros/hooks/useMetros", () => ({
  useMetroName: () => metroName,
  useMetros: () => ({ metros: [], loading: false, error: null }),
}));
vi.mock("../../features/itineraries/hooks/useItineraryQueries", () => ({
  usePublishedItinerary: (c: string, w: string) => published(c, w),
}));
const NOW = Temporal.Now.instant();

const fridayNight = (() => {
  const date = NOW.toZonedDateTimeISO("America/New_York").toPlainDate();
  const daysToFriday = (5 - date.dayOfWeek + 7) % 7;
  const friday = date.add({ days: daysToFriday });
  return friday.toZonedDateTime({ timeZone: "America/New_York", plainTime: "23:00" }).toInstant();
})();

const event = (id: string, eventDate: string): DatabaseEvent =>
  ({ id, event_date: eventDate, title: "Fixture night" } as DatabaseEvent);

const itinerary: Itinerary = {
  id: "it-1",
  city: "new-york-city",
  weekStart: "2026-11-30",
  timeZone: "America/New_York",
  title: "Five nights to dance",
  description: "A published weekend",
  recommendations: null,
  unfeaturedDays: [],
  status: "published",
  coverImageUrl: null,
  coverGeneratedAt: null,
  publishedAt: NOW.toString(),
  updatedAt: NOW.toString(),
};

const items: ItineraryItem[] = [{ eventId: "ev-1", role: "featured", position: 1, note: null }];

const renderBlock = () =>
  render(
    <MemoryRouter>
      <WeekendPicks />
    </MemoryRouter>
  );

beforeEach(() => {
  city.mockReturnValue("new-york-city");
  metroName.mockReturnValue("New York City");
  published.mockReturnValue({ itinerary, items, events: new Map([["ev-1", event("ev-1", fridayNight.toString())]]), neighbours: { previous: null, next: null }, loading: false, error: null });
});

describe("WeekendPicks", () => {
  it("promises the published itinerary for the city and dance week", () => {
    renderBlock();

    expect(screen.getByRole("heading", { name: "Five nights to dance" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /See the weekend picks/ })).toHaveAttribute(
      "href",
      "/itineraries/new-york-city/2026-11-30"
    );
  });

  it("falls back to the city's events when no published itinerary exists", () => {
    published.mockReturnValue({ itinerary: null, items: [], events: new Map(), neighbours: { previous: null, next: null }, loading: false, error: null });

    renderBlock();

    expect(screen.queryByText(/This weekend ·/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /See upcoming events/ })).toHaveAttribute("href", "/events/new-york-city");
  });

  it("does not repeat the promise when the fetch failed or the week is stale", () => {
    published.mockReturnValue({ itinerary, items, events: new Map(), neighbours: { previous: null, next: null }, loading: false, error: "boom" });
    const first = renderBlock();
    expect(screen.queryByText(/This weekend ·/)).not.toBeInTheDocument();
    first.unmount();

    published.mockReturnValue({ itinerary, items, events: new Map([["ev-1", event("ev-1", "2020-01-03T23:00:00-05:00")]]), neighbours: { previous: null, next: null }, loading: false, error: null });
    renderBlock();
    expect(screen.queryByText(/This weekend ·/)).not.toBeInTheDocument();
  });

  it("renders nothing before a city is chosen", () => {
    city.mockReturnValue(null);
    metroName.mockReturnValue(null);

    const { container } = renderBlock();

    expect(container).toBeEmptyDOMElement();
  });
});