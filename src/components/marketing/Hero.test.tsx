import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import Hero from "./Hero";
import { mockActiveLocationQuery } from "../../test/mockMetros";

const { mockUseCity } = vi.hoisted(() => ({ mockUseCity: vi.fn() }));

vi.mock("../../contexts/useCity", () => ({ useCity: mockUseCity }));

const mockCity = (source: "location" | "explicit" = "location") => ({
  city: "boston",
  source,
  resolving: false,
  setCity: vi.fn(),
  chooseNearMe: vi.fn(),
  activeMetros: [],
  activeMetrosError: null,
  locationStatus: "granted" as const,
});

vi.mock("../../features/metros/hooks/useMetros", () => ({
  useActiveLocations: () => mockActiveLocationQuery,
  useMetroName: () => () => "Boston",
}));

const { mockEvents } = vi.hoisted(() => ({
  mockEvents: {
    value: [] as { start: string; title: string; location: string }[],
  },
}));

vi.mock("../../features/events/hooks/useEvent", () => ({
  useEvents: () => ({ events: mockEvents.value, loading: false }),
}));

describe("Hero", () => {
  beforeEach(() => {
    mockEvents.value = [
      { start: "2099-01-01 19:00", title: "Friday social", location: "Dance Complex" },
    ];
    mockUseCity.mockReturnValue(mockCity());
  });

  it("keeps Events near me in the city picker instead of repeating it beside the picker", () => {
    mockUseCity.mockReturnValue(mockCity("explicit"));
    render(
      <MemoryRouter>
        <Hero />
      </MemoryRouter>
    );

    expect(screen.queryByRole("button", { name: "Events near me" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Explore other cities" }));
    expect(screen.getByRole("button", { name: "Events near me" })).toBeInTheDocument();
  });

  it("labels the full upcoming action and keeps the seven-day statistic explicit", () => {
    render(
      <MemoryRouter>
        <Hero />
      </MemoryRouter>
    );

    const upcoming = screen.getByRole("link", { name: "See upcoming events" });
    expect(upcoming).toHaveClass("hero-btn--primary");
    expect(upcoming).toHaveAttribute("href", "#events");
    expect(screen.getByRole("link", { name: "Full calendar" })).toHaveClass("hero-btn--secondary");
    expect(screen.getByText("Events This Week").closest(".hero-stats")).toHaveClass(
      "hero-stats--compact"
    );
  });

  it("states the metro in context and always offers other cities", () => {
    render(
      <MemoryRouter>
        <Hero />
      </MemoryRouter>
    );

    // Picked from the visitor's area, so the copy says "near".
    expect(screen.getByText("Salsa & Bachata Events near Boston")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Explore other cities" })).toHaveAttribute(
      "aria-expanded",
      "false"
    );
    expect(screen.getByText("BOS")).toBeInTheDocument();
  });

  it("names the selected metro in the main heading", () => {
    render(
      <MemoryRouter initialEntries={["/events/boston"]}>
        <Hero />
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Salsa & Bachata in Boston"
    );
  });

  it("keeps the metro heading stable when a directory name differs from its slug", () => {
    mockUseCity.mockReturnValue({ ...mockCity("explicit"), city: "new-york-city" });
    render(
      <MemoryRouter initialEntries={["/events/new-york-city"]}>
        <Hero />
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Salsa & Bachata in New York City"
    );
  });

  it("loops the next titles in a ribbon the reader can pause", () => {
    render(
      <MemoryRouter>
        <Hero />
      </MemoryRouter>
    );

    expect(document.querySelectorAll(".hero-ticker-item--echo")).toHaveLength(1);
    const pause = screen.getByRole("button", { name: "Pause event ticker" });
    expect(pause).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(pause);

    expect(document.querySelector(".hero-ticker-track")).toHaveClass("is-paused");
    expect(screen.getByRole("button", { name: "Resume event ticker" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });

  it("renders the decorative record as layered, non-announced background art", () => {
    const { container } = render(
      <MemoryRouter>
        <Hero />
      </MemoryRouter>
    );

    const vinyl = container.querySelector(".hero-vinyl");
    expect(vinyl).toHaveAttribute("aria-hidden", "true");
    // Disc and label spin together in CSS; glow and sheen stay put.
    expect(vinyl?.querySelector(".hero-vinyl__disc .hero-vinyl__grooves")).toBeInTheDocument();
    expect(vinyl?.querySelector(".hero-vinyl__disc .hero-vinyl__label")).toBeInTheDocument();
    expect(vinyl?.querySelector(".hero-vinyl__glow")).toBeInTheDocument();
    expect(vinyl?.querySelector(".hero-vinyl__sheen")).toBeInTheDocument();
  });

  it("judges upcoming events on New York's clock, not the device's", () => {
    // 23:30 on 31 May in New York is already 1 June in UTC and east of it.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2030-06-01T03:30:00Z"));
    try {
      mockEvents.value = [
        { start: "2030-05-31 23:00", title: "Already over", location: "A" },
        { start: "2030-05-31 23:45", title: "Late social", location: "B" },
      ];
      render(
        <MemoryRouter>
          <Hero />
        </MemoryRouter>
      );

      // Only the 23:45 night is still ahead: one event, one venue.
      expect(screen.getByText("Events This Week").previousSibling).toHaveTextContent("1");
      expect(screen.getByText("Venue").previousSibling).toHaveTextContent("1");
    } finally {
      vi.useRealTimers();
    }
  });
});
