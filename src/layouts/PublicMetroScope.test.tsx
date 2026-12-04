import { fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { CityContext, type CityContextValue } from "../contexts/cityContextObject";
import { useCity } from "../contexts/useCity";
import PublicMetroScope from "./PublicMetroScope";

vi.mock("../features/metros/hooks/useMetros", () => ({
  useMetros: () => ({
    metros: [{ slug: "boston", name: "Boston" }, { slug: "new-york-city", name: "New York City" }],
    loading: false,
  }),
}));

function Browse() {
  const { city, subLocation, neighborhood, setCity, calendarPath = "/calendar" } = useCity();
  const { search } = useLocation();
  return <>
    <p>{[city, subLocation, neighborhood].filter(Boolean).join(" / ")}</p>
    <p>Query: {search}</p>
    <Link to="/">Home</Link>
    <Link to={calendarPath}>Calendar</Link>
    <button onClick={() => setCity("new-york-city")}>Pick NYC</button>
  </>;
}

function renderAt(path: string) {
  const home: CityContextValue = {
    city: "new-york-city", subLocation: "brooklyn", neighborhood: null, source: "stored", resolving: false,
    activeMetros: [], activeMetrosLoadFailed: false, activeMetrosLoading: false, activeMetrosFetching: false,
    activeMetrosError: null, refetchActiveMetros: vi.fn(async () => {}), locationStatus: "idle",
    setCity: vi.fn(), chooseNearMe: vi.fn(),
  };
  render(<MemoryRouter initialEntries={[path]}>
    <CityContext.Provider value={home}>
      <PublicMetroScope><Browse /></PublicMetroScope>
    </CityContext.Provider>
  </MemoryRouter>);
  return home;
}

describe("public metro routes", () => {
  it.each(["/events/boston", "/calendar?city=boston", "/itineraries/boston/2026-11-30"])("browses %s without changing the saved metro and restores it at Home", (path) => {
    const home = renderAt(path);
    expect(screen.getByText("boston")).toBeVisible();
    expect(screen.getByRole("link", { name: "Calendar" })).toHaveAttribute("href", "/calendar?city=boston");
    expect(home.setCity).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("link", { name: "Home" }));
    expect(screen.getByText("new-york-city / brooklyn")).toBeVisible();
    expect(screen.getByRole("link", { name: "Calendar" })).toHaveAttribute("href", "/calendar");
  });

  it("carries URL boroughs to the calendar instead of using the saved borough", () => {
    const home = renderAt("/events/new-york-city?borough=queens");
    expect(screen.getByText("new-york-city / queens")).toBeVisible();
    const calendar = screen.getByRole("link", { name: "Calendar" });
    expect(calendar).toHaveAttribute("href", "/calendar?city=new-york-city&borough=queens");
    fireEvent.click(calendar);
    expect(screen.getByText("new-york-city / queens")).toBeVisible();
    expect(home.setCity).not.toHaveBeenCalled();
  });

  it.each(["/events/boston-latin-night", "/calendar?city=unknown"])("uses the home metro for %s", (path) => {
    const home = renderAt(path);
    expect(screen.getByText("new-york-city / brooklyn")).toBeVisible();
    expect(home.setCity).not.toHaveBeenCalled();
  });

  it("lets an explicit calendar city pick replace the route scope without dropping other query parameters", () => {
    const home = renderAt("/calendar?city=boston&source=shared");
    fireEvent.click(screen.getByRole("button", { name: "Pick NYC" }));
    expect(screen.getByText("Query: ?source=shared")).toBeVisible();
    expect(home.setCity).toHaveBeenCalledWith("new-york-city");
  });
});
