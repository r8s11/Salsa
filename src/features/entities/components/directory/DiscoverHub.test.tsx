import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ACTIVE_METROS_QUERY_KEY } from "../../../metros/hooks/useMetros";
import { fetchActiveMetros, fetchMetros } from "../../../metros/api/metrosRepo";
import { fetchEntityDirectory, fetchDirectoryMetros } from "../../api/entitiesRepo";
import { DiscoverHub } from "./DiscoverHub";
import EntityDirectoryPage from "./EntityDirectoryPage";

const cityState = vi.hoisted(() => ({ city: "boston", setCity: vi.fn(), listeners: new Set<() => void>() }));
vi.mock("../../../../contexts/useCity", () => ({
  useCity: () => ({
    city: useSyncExternalStore((listener) => {
      cityState.listeners.add(listener);
      return () => { cityState.listeners.delete(listener); };
    }, () => cityState.city),
    resolving: false,
    setCity: (slug: string) => {
      cityState.setCity(slug);
      cityState.city = slug;
      cityState.listeners.forEach((listener) => listener());
    },
  }),
}));
vi.mock("../../../metros/api/metrosRepo", () => ({ fetchMetros: vi.fn(), fetchActiveMetros: vi.fn() }));
vi.mock("../../api/entitiesRepo", () => ({ fetchEntityDirectory: vi.fn(), fetchDirectoryMetros: vi.fn() }));
vi.mock("../../../workspaces/hooks/useDanceStyleOptions", () => ({ useDanceStyleOptions: () => ({ data: [] }) }));

const boston = { slug: "boston", name: "Boston", stateRegion: "MA", countryCode: "US", latitude: 42.36, longitude: -71.06 };
const miami = { ...boston, slug: "miami", name: "Miami", stateRegion: "FL" };
const activeMiami = { ...miami, upcomingEventCount: 1, nextEventAt: "2099-01-01T00:00:00Z", distanceKm: null };
const school = { kind: "school" as const, id: "school-1", slug: "boston-school", name: "Boston School", description: null, image_url: null, city: "Boston" };

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><MemoryRouter><DiscoverHub /></MemoryRouter></QueryClientProvider>);
  return client;
}

beforeEach(() => {
  vi.resetAllMocks();
  cityState.city = "boston";
  vi.mocked(fetchMetros).mockResolvedValue([boston, miami]);
  vi.mocked(fetchDirectoryMetros).mockImplementation(async (_kind, cities) => new Set(cities));
  vi.mocked(fetchActiveMetros).mockResolvedValue([activeMiami]);
  vi.mocked(fetchEntityDirectory).mockImplementation(async ({ kind, city }) => kind === "school" && city !== "miami" ? [school] : []);
});

describe("Discover city choices", () => {
  it("offers only active cities while preserving an empty selected city's label and directory", async () => {
    mount();
    const picker = screen.getByRole("group", { name: "Show the scene for a city" });
    expect(await within(picker).findByRole("button", { name: "Miami" })).toBeInTheDocument();
    expect(within(picker).queryByRole("button", { name: "Boston" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Boston", level: 2 })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: /Boston School/ })).toBeInTheDocument();
    expect(cityState.setCity).not.toHaveBeenCalled();
    fireEvent.click(within(picker).getByRole("button", { name: "Miami" }));
    expect(cityState.setCity).toHaveBeenCalledWith("miami");
    expect(screen.getByRole("link", { name: "Live bands & concerts" })).toHaveAttribute("href", "/calendar?city=miami&type=live-music");
    expect(screen.getByRole("link", { name: "Find DJs" })).toHaveAttribute("href", "/djs?metro=miami");
    expect(screen.getByRole("heading", { name: "Miami", level: 2 })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("link", { name: /Boston School/ })).not.toBeInTheDocument());
    fireEvent.click(within(picker).getByRole("button", { name: "All cities" }));
    expect(screen.getByRole("heading", { name: "All cities", level: 2 })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: /Boston School/ })).toBeInTheDocument();
  });

  it("distinguishes first loading, failure, retrying, and confirmed zero inventory", async () => {
    let resolveInitial!: (value: typeof activeMiami[]) => void;
    let rejectInitial!: (error: Error) => void;
    vi.mocked(fetchActiveMetros).mockImplementationOnce(() => new Promise((resolve, reject) => { resolveInitial = resolve; rejectInitial = reject; }));
    mount();
    expect(screen.getByText("Loading cities with upcoming nights…")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Boston" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Miami" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All cities" })).toBeInTheDocument();
    await act(async () => rejectInitial(new Error("offline")));
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn’t load cities with upcoming nights.");
    vi.mocked(fetchActiveMetros).mockImplementationOnce(() => new Promise((resolve, reject) => { resolveInitial = resolve; rejectInitial = reject; }));
    act(() => screen.getByRole("button", { name: "Try again" }).focus());
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: "Trying again…" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn’t load cities with upcoming nights.");
    expect(screen.queryByText(/No cities have upcoming nights/)).not.toBeInTheDocument();
    await act(async () => rejectInitial(new Error("still offline")));
    await waitFor(() => expect(screen.getByRole("button", { name: "Try again" })).toHaveFocus());
    vi.mocked(fetchActiveMetros).mockImplementationOnce(() => new Promise((resolve) => { resolveInitial = resolve; }));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: "Trying again…" })).toBeDisabled();
    await act(async () => resolveInitial([]));
    expect(await screen.findByText("No cities have upcoming nights right now. You can still browse the directory.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("heading", { name: "Boston", level: 2 })).toHaveFocus());
    fireEvent.click(screen.getByRole("button", { name: "All cities" }));
    expect(screen.getByRole("heading", { name: "All cities", level: 2 })).toBeInTheDocument();
    expect(cityState.setCity).not.toHaveBeenCalled();
  });

  it("retains cached active city choices when a refresh fails", async () => {
    const client = mount();
    expect(await screen.findByRole("button", { name: "Miami" })).toBeInTheDocument();
    act(() => screen.getByRole("button", { name: "All cities" }).focus());
    vi.mocked(fetchActiveMetros).mockRejectedValueOnce(new Error("offline"));
    await act(async () => { await client.invalidateQueries({ queryKey: ACTIVE_METROS_QUERY_KEY }); });
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn’t load cities with upcoming nights.");
    expect(screen.getByRole("button", { name: "Miami" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Boston" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All cities" })).toHaveFocus();
  });
});

describe("Discover overview", () => {
  it("keeps loaded places visible when one directory fails and includes DJs in Local artists", async () => {
    const dj = { ...school, kind: "dj" as const, id: "dj-1", slug: "dj-candela", name: "DJ Candela" };
    vi.mocked(fetchEntityDirectory).mockImplementation(async ({ kind, city }) => {
      if (kind === "venue") throw new Error("offline");
      if (city && city !== "boston") return [];
      if (kind === "school") return [school];
      return kind === "dj" ? [dj] : [];
    });
    mount();

    const artists = screen.getByRole("region", { name: "Local artists" });
    expect(await within(artists).findByRole("link", { name: /DJ Candela/ })).toHaveAttribute("href", "/dj/dj-candela");
    const places = screen.getByRole("region", { name: "Schools & venues" });
    expect(await within(places).findByRole("link", { name: /Boston School/ })).toHaveAttribute("href", "/s/boston-school");
    expect(within(places).getByRole("alert")).toHaveTextContent("Some listings couldn’t load");
  });
});

describe("Discover intent starts", () => {
  it("offers three intent routes plus an unrestricted browse, all reachable by keyboard", async () => {
    vi.mocked(fetchActiveMetros).mockResolvedValue([activeMiami]);
    mount();

    const nav = screen.getByRole("navigation", { name: "Start by what you want to do" });
    expect(within(nav).getByRole("link", { name: /Going out/ })).toHaveAttribute("href", "/calendar");
    expect(within(nav).getByRole("link", { name: /Learning/ })).toHaveAttribute("href", "/instructors");
    // The community choice follows the visitor's current city, not a fixed one.
    expect(within(nav).getByRole("link", { name: /Finding a community/ })).toHaveAttribute("href", "/cities/boston");
    expect(within(nav).getByRole("link", { name: "Browse everything" })).toHaveAttribute("href", "/discover");

    // Every choice is a focusable link in order, so Tab reaches each one.
    const links = within(nav).getAllByRole("link");
    expect(links).toHaveLength(4);
    for (const link of links) {
      link.focus();
      expect(link).toHaveFocus();
    }
  });
});

describe("Discover type focus", () => {
  it("keeps the School chip and shelf together when changing browse cities", async () => {
    const nyc = { ...activeMiami, name: "New York City", slug: "new-york-city" };
    vi.mocked(fetchMetros).mockResolvedValue([boston, nyc]);
    vi.mocked(fetchActiveMetros).mockResolvedValue([nyc]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(<QueryClientProvider client={client}><MemoryRouter><EntityDirectoryPage /></MemoryRouter></QueryClientProvider>);
    fireEvent.click(screen.getByRole("radio", { name: "School" }));
    fireEvent.click(await screen.findByRole("button", { name: "New York City" }));
    expect(screen.getByRole("radio", { name: "School" })).toBeChecked();
    expect(screen.getByRole("heading", { name: "New York City", level: 2 })).toHaveClass("discover-scene__title--compact");
    fireEvent.click(screen.getByRole("button", { name: "All cities" }));
    expect(screen.getByRole("radio", { name: "School" })).toBeChecked();
    expect(screen.getByRole("heading", { name: "All cities", level: 2 })).toHaveClass("discover-scene__title--compact");
    fireEvent.click(screen.getByRole("radio", { name: "All kinds" }));
    expect(screen.getByRole("heading", { name: "All cities", level: 2 })).not.toHaveClass("discover-scene__title--compact");
    fireEvent.click(screen.getByRole("radio", { name: "School" }));
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByRole("radio", { name: "School" })).toBeChecked();
    const back = screen.getByRole("button", { name: "Back to every directory" });
    expect(screen.queryByRole("group", { name: "Show the scene for a city" })).not.toBeInTheDocument();
    fireEvent.click(back);
    expect(screen.getByRole("radio", { name: "All kinds" })).toBeChecked();
    expect(await screen.findByRole("group", { name: "Show the scene for a city" })).toBeInTheDocument();
  });

  it("narrows the search on See all, keeps focus in the results, and returns it to Search", async () => {
    vi.mocked(fetchEntityDirectory).mockImplementation(async ({ kind }) =>
      kind === "venue" ? Array.from({ length: 7 }, (_, index) => ({ ...school, kind: "venue" as const, id: `venue-${index}`, slug: `venue-${index}`, name: `Venue ${index}` })) : []);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/discover?q=venue"]}><EntityDirectoryPage /></MemoryRouter></QueryClientProvider>);

    fireEvent.click(await screen.findByRole("button", { name: "See all venues" }));
    // The narrowed list, not the "See all" button that just left the page, takes focus.
    const results = await screen.findByRole("region", { name: "Discover dance communities" });
    await waitFor(() => expect(results).toHaveFocus());
    expect(within(results).getAllByRole("link")).toHaveLength(7);

    fireEvent.click(screen.getByRole("button", { name: "Back to every directory" }));
    const searchInput = screen.getByRole("searchbox", { name: "Search" });
    expect(searchInput).toHaveValue("");
    await waitFor(() => expect(searchInput).toHaveFocus());
  });

  it("shows only the chosen kind under a smaller city headline", async () => {
    vi.mocked(fetchEntityDirectory).mockImplementation(async ({ kind }) =>
      kind === "school" ? [school] : kind === "venue" ? [{ ...school, kind: "venue" as const, id: "venue-1", slug: "boston-venue", name: "Boston Venue" }] : []);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(<QueryClientProvider client={client}><MemoryRouter><DiscoverHub focus="venue" /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByRole("link", { name: /Boston Venue/ })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Schools" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Boston School/ })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Boston", level: 2 })).toHaveClass("discover-scene__title--compact");
  });
});
