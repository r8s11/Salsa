import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useCity } from "../../../contexts/useCity";
import { useMetroName } from "../../../features/metros/hooks/useMetros";
import type { RankedMetro } from "../../../features/metros/model/metro";
import FloatingCityPill from "./FloatingCityPill";
import { mockActiveLocationQuery } from "../../../test/mockMetros";

vi.mock("../../../contexts/useCity", () => ({ useCity: vi.fn() }));
vi.mock("../../../features/metros/hooks/useMetros", () => ({
  useActiveLocations: () => mockActiveLocationQuery,
  useMetroName: vi.fn(),
}));

const setCity = vi.fn();
const chooseNearMe = vi.fn();

const activeMetros: RankedMetro[] = [
  {
    slug: "boston",
    name: "Boston",
    stateRegion: "MA",
    countryCode: "US",
    latitude: 42.3601,
    longitude: -71.0589,
    upcomingEventCount: 4,
    nextEventAt: "2099-01-01T00:00:00Z",
    distanceKm: null,
  },
  {
    slug: "new-york-city",
    name: "New York City",
    stateRegion: "NY",
    countryCode: "US",
    latitude: 40.7128,
    longitude: -74.006,
    upcomingEventCount: 6,
    nextEventAt: "2099-01-01T00:00:00Z",
    distanceKm: null,
  },
];

function mockCity(city: string | null = "boston") {
  vi.mocked(useCity).mockReturnValue({
    city,
    subLocation: null,
    neighborhood: null,
    source: "explicit",
    resolving: false,
    setCity,
    chooseNearMe,
    activeMetros,
    activeMetrosError: null,
    activeMetrosLoadFailed: false,
    activeMetrosLoading: false,
    activeMetrosFetching: false,
    refetchActiveMetros: vi.fn(async () => undefined),
    locationStatus: "idle",
  });
}

function scrollTo(value: number) {
  act(() => {
    Object.defineProperty(window, "scrollY", { value, writable: true, configurable: true });
    window.dispatchEvent(new Event("scroll"));
  });
}

function renderPill(withFooter = false, path = "/discover") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      {withFooter && (
        <div className="app-layout">
          <footer><a href="mailto:info@SalsaSegura.com">Email</a></footer>
        </div>
      )}
      <FloatingCityPill />
    </MemoryRouter>
  );
}

describe("FloatingCityPill", () => {
  beforeEach(() => {
    setCity.mockClear();
    scrollTo(0);
    mockCity();
    vi.mocked(useMetroName).mockReturnValue((slug: string | null | undefined) =>
      slug === "boston" ? "Boston" : slug === "new-york-city" ? "New York City" : (slug ?? "")
    );
  });

  afterEach(() => {
    scrollTo(0);
    vi.unstubAllGlobals();
  });

  it("stays hidden before the scroll threshold", () => {
    renderPill();

    expect(
      screen.queryByRole("button", { name: /explore other cities/i })
    ).not.toBeInTheDocument();
  });

  it.each(["/", "/shop", "/shop/products/tee"])("never covers content on %s", (path) => {
    renderPill(false, path);
    scrollTo(500);

    expect(screen.queryByRole("button", { name: /explore other cities/i })).not.toBeInTheDocument();
  });

  it("appears after scrolling past the threshold", () => {
    renderPill();

    scrollTo(500);

    expect(
      screen.getByRole("button", { name: /boston.*explore other cities/i })
    ).toBeInTheDocument();
  });


  it("shows the current city on the trigger", () => {
    mockCity("new-york-city");
    renderPill();
    scrollTo(500);

    expect(
      screen.getByRole("button", { name: /new york city.*explore other cities/i })
    ).toBeInTheDocument();
  });

  it("yields to footer actions and returns only while scrolled past the fold", () => {
    const listeners = new Set<(entries: { isIntersecting: boolean }[]) => void>();
    vi.stubGlobal("IntersectionObserver", class {
      constructor(private callback: (entries: { isIntersecting: boolean }[]) => void) {
        listeners.add(callback);
      }
      observe = vi.fn();
      disconnect = () => listeners.delete(this.callback);
    });
    const showFooter = (isIntersecting: boolean) => {
      act(() => {
        listeners.forEach((callback) => callback([{ isIntersecting }]));
      });
    };
    renderPill(true);
    scrollTo(500);
    expect(
      screen.getByRole("button", { name: /explore other cities/i })
    ).toBeInTheDocument();

    showFooter(true);
    expect(
      screen.queryByRole("button", { name: /explore other cities/i })
    ).not.toBeInTheDocument();

    showFooter(false);
    expect(
      screen.getByRole("button", { name: /explore other cities/i })
    ).toBeInTheDocument();

    showFooter(true);
    scrollTo(0);
    showFooter(false);
    expect(
      screen.queryByRole("button", { name: /explore other cities/i })
    ).not.toBeInTheDocument();
  });
});