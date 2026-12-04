import "temporal-polyfill/global";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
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
const NOW = Temporal.Instant.from("2026-12-04T16:00:00Z");
const fridayNight = Temporal.Instant.from("2026-12-05T04:00:00Z");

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

const renderBlock = (visiting = false) =>
  render(
    <MemoryRouter>
      <WeekendPicks visiting={visiting} />
    </MemoryRouter>
  );

beforeEach(() => {
  vi.spyOn(Temporal.Now, "instant").mockReturnValue(NOW);
  city.mockReturnValue("new-york-city");
  metroName.mockReturnValue("New York City");
  published.mockReturnValue({ itinerary, items, events: new Map([["ev-1", event("ev-1", fridayNight.toString())]]), neighbours: { previous: null, next: null }, loading: false, error: null });
});

afterEach(() => vi.restoreAllMocks());

describe("WeekendPicks", () => {
  it("promises the published itinerary for the city and dance week", () => {
    renderBlock();

    expect(screen.getByRole("heading", { name: "Five nights to dance" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /See the weekend picks/ })).toHaveAttribute(
      "href",
      "/itineraries/new-york-city/2026-11-30"
    );
  });

  it("links visitors to the destination calendar and published weekend plan", () => {
    renderBlock(true);
    expect(screen.getByRole("heading", { name: "Visiting New York City?" })).toBeInTheDocument();
    expect(screen.getByText(/Brooklyn and Queens are boroughs/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the New York City calendar" })).toHaveAttribute("href", "/calendar?city=new-york-city");
    expect(screen.getByRole("link", { name: "See the weekend picks" })).toHaveAttribute("href", "/itineraries/new-york-city/2026-11-30");
  });

  it("gives Boston visitors directions and admission guidance even without a published plan", () => {
    city.mockReturnValue("boston");
    metroName.mockReturnValue("Boston");
    published.mockReturnValue({ itinerary: null, items: [], events: new Map(), loading: false, error: null });
    renderBlock(true);
    expect(screen.getByRole("heading", { name: "Visiting Boston?" })).toBeInTheDocument();
    expect(screen.getByText(/Cambridge and Somerville/)).toBeInTheDocument();
    expect(screen.getByText(/times are local to the venue/i)).toHaveTextContent("confirm admission with the host");
    expect(screen.getByRole("link", { name: "Open the Boston calendar" })).toHaveAttribute("href", "/calendar?city=boston");
    expect(screen.queryByRole("link", { name: "See the weekend picks" })).not.toBeInTheDocument();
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