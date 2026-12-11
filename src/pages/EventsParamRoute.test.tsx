import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EventsParamRoute from "./EventsParamRoute";

const setCity = vi.fn();

vi.mock("../contexts/useCity", () => ({ useCity: () => ({ setCity }) }));
vi.mock("../features/metros/hooks/useMetros", () => ({
  useMetros: () => ({
    metros: [
      { slug: "new-york-city", name: "New York City" },
      { slug: "boston", name: "Boston" },
      { slug: "miami", name: "Miami" },
      { slug: "philadelphia", name: "Philadelphia" },
    ],
    loading: false,
    error: null,
  }),
  // Philadelphia is registered but has no approved upcoming events.
  useActiveMetros: () => ({
    activeMetros: [
      { slug: "new-york-city", name: "New York City" },
      { slug: "boston", name: "Boston" },
      { slug: "miami", name: "Miami" },
    ],
    loading: false,
    loadFailed: false,
  }),
}));
// HomePage owns document metadata; this mock isolates route selection.
vi.mock("./HomePage", () => ({
  default: ({ metro, indexable }: { metro: string; indexable: boolean }) => (
    <main>Metro home: {metro} ({indexable ? "indexable" : "noindex"})</main>
  ),
}));
vi.mock("./EventDetailPage", () => ({ default: () => <main>Event detail</main> }));

function Path() {
  const { pathname, search } = useLocation();
  return <output data-testid="path">{pathname}{search}</output>;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Path />
      <Routes>
        <Route path="/events/:id" element={<EventsParamRoute />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => setCity.mockClear());

describe("/events/:id", () => {
  it("serves a canonical metro home without saving it as a preference", async () => {
    renderAt("/events/miami");
    expect(await screen.findByText(/Metro home: miami/)).toBeInTheDocument();
    expect(setCity).not.toHaveBeenCalled();
  });

  it("keeps a metro with approved upcoming events indexable", async () => {
    renderAt("/events/boston");
    expect(await screen.findByText("Metro home: boston (indexable)")).toBeInTheDocument();
  });

  it("renders a registered metro without events, but leaves it out of the index", async () => {
    renderAt("/events/philadelphia");
    expect(await screen.findByText("Metro home: philadelphia (noindex)")).toBeInTheDocument();
  });

  it("collapses aliases onto the canonical metro URL", async () => {
    renderAt("/events/nyc");
    expect(await screen.findByText(/Metro home: new-york-city/)).toBeInTheDocument();
    expect(screen.getByTestId("path")).toHaveTextContent("/events/new-york-city");
  });

  it("preserves a borough filter when canonicalizing a NYC alias", async () => {
    renderAt("/events/nyc?borough=queens");
    expect(await screen.findByText(/Metro home: new-york-city/)).toBeInTheDocument();
    expect(screen.getByTestId("path")).toHaveTextContent("/events/new-york-city?borough=queens");
  });

  it("still opens event details for event ids", async () => {
    renderAt("/events/3f2b8c1e-9d4a-4e6b-8f0a-1c2d3e4f5a6b");
    expect(await screen.findByText("Event detail")).toBeInTheDocument();
    expect(setCity).not.toHaveBeenCalled();
  });

});
