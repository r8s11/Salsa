import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { StrictMode, type ReactElement } from "react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PublicEntityPage from "../../../pages/PublicEntityPage";
import { EntityDirectoryPage } from "../components/directory/EntityDirectoryPage";
import type { EntityDetail } from "../model";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/supabase", () => ({ supabase: { rpc } }));
vi.mock("../../metros/hooks/useMetros", () => ({
  useMetros: () => ({ metros: [{ slug: "boston", name: "Boston" }, { slug: "miami", name: "Miami" }], loading: false, error: null }),
  useActiveMetros: () => ({
    activeMetros: [{ slug: "boston", name: "Boston" }],
    loading: false,
    fetching: false,
    error: null,
    loadFailed: false,
    refetch: vi.fn(async () => undefined),
  }),
}));
const scene = vi.hoisted(() => ({ city: null as string | null }));
vi.mock("../../../contexts/useCity", () => ({ useCity: () => ({ city: scene.city, resolving: false, setCity: vi.fn() }) }));
vi.mock("../../../contexts/useAuth", () => ({ useAuth: () => ({ user: null, loading: false }) }));

const detail = {
  entity: {
    kind: "school" as const, id: "school-1", name: "Ritmo Vivo", slug: "ritmo-vivo",
    description: "Community dance school", image_url: null, city: "boston", state_region: "MA",
    country: "US", address: "1 Main St", website: null, instagram: null,
  },
  upcoming: [{ id: "event-1", slug: "salsa-night", title: "Salsa Night", event_date: "2026-10-10T02:00:00Z", city: "boston", location: "Club", image_url: null }],
  past: [],
  related: [{ kind: "organizer" as const, id: "organizer-1", name: "Salsa Circle", slug: "salsa-circle", description: null, image_url: null, city: "boston" }],
};

function renderRoute(element: ReactElement, initialPath = "/s/ritmo-vivo", routePattern = "/s/:slug") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes><Route path={routePattern} element={element} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  rpc.mockReset();
  rpc.mockImplementation(() => Promise.resolve({ data: null, error: null }));
  scene.city = null;
});

describe("PublicEntityPage", () => {
  it.each([
    ["venue", "/v", "PerformingArtsTheater"],
    ["school", "/s", "EducationalOrganization"],
    ["instructor", "/i", "Person"],
    ["dj", "/dj", "Person"],
    ["artist", "/a", "Person"],
  ] as const)("publishes one canonical graph for a %s profile", async (kind, prefix, schemaType) => {
    rpc.mockResolvedValueOnce({ data: { ...detail, entity: { ...detail.entity, kind } }, error: null });
    const { unmount } = renderRoute(
      <StrictMode><PublicEntityPage kind={kind} /></StrictMode>,
      `${prefix}/ritmo-vivo`,
      `${prefix}/:slug`,
    );

    await waitFor(() => expect(document.querySelector("#entity-profile-data")).not.toBeNull());
    const scripts = document.querySelectorAll<HTMLScriptElement>("#entity-profile-data");
    expect(scripts).toHaveLength(1);
    expect(scripts[0].type).toBe("application/ld+json");
    const graph = JSON.parse(scripts[0].textContent!);
    expect(graph["@type"]).toBe(schemaType);
    expect(graph.name).toBe("Ritmo Vivo");
    expect(graph.url).toBe(`https://www.salsasegura.com${prefix}/ritmo-vivo`);
    unmount();
    expect(document.querySelector("#entity-profile-data")).toBeNull();
  });

  it("replaces prerendered data and removes it while navigating, on error, and on unmount", async () => {
    const stale = document.createElement("script");
    stale.id = "entity-profile-data";
    stale.type = "application/ld+json";
    stale.textContent = '{"name":"Old static graph"}';
    document.head.appendChild(stale);
    const first = Promise.withResolvers<{ data: typeof detail; error: null }>();
    const second = Promise.withResolvers<{ data: null; error: { message: string } }>();
    rpc.mockImplementation((name: string, args: { p_slug?: string }) => {
      if (name !== "public_entity_detail") return Promise.resolve({ data: null, error: null });
      if (args.p_slug === "ritmo-vivo") return first.promise;
      if (args.p_slug === "another") return second.promise;
      return Promise.resolve({
        data: { ...detail, entity: { ...detail.entity, slug: "third", name: "Third School" } },
        error: null,
      });
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { unmount } = render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/s/ritmo-vivo"]}>
          <Link to="/s/another">Another school</Link>
          <Link to="/s/third">Third school</Link>
          <Routes><Route path="/s/:slug" element={<PublicEntityPage kind="school" />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByRole("status")).toHaveTextContent(/loading school/i);
    expect(document.querySelector("#entity-profile-data")).toBeNull();
    await act(async () => first.resolve({ data: detail, error: null }));
    await waitFor(() => expect(document.querySelector("#entity-profile-data")?.textContent).toContain("Ritmo Vivo"));
    fireEvent.click(screen.getByRole("link", { name: "Another school" }));
    expect(screen.getByRole("status")).toHaveTextContent(/loading school/i);
    expect(document.querySelector("#entity-profile-data")).toBeNull();
    await act(async () => second.resolve({ data: null, error: { message: "offline" } }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn’t load/i);
    expect(document.querySelector("#entity-profile-data")).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: "Third school" }));
    await waitFor(() => expect(document.querySelector("#entity-profile-data")?.textContent).toContain("Third School"));
    expect(document.querySelectorAll("#entity-profile-data")).toHaveLength(1);
    unmount();
    expect(document.querySelector("#entity-profile-data")).toBeNull();
  });

  it("renders the entity description and approved upcoming event links", async () => {
    rpc.mockResolvedValueOnce({ data: { ...detail, entity: { ...detail.entity, kind: "venue" } }, error: null });

    renderRoute(<PublicEntityPage kind="venue" />, "/v/ritmo-vivo", "/v/:slug");

    expect(await screen.findByRole("heading", { name: "Ritmo Vivo" })).toBeInTheDocument();
    expect(screen.getByText("Community dance school")).toBeInTheDocument();
    const upcoming = screen.getByRole("heading", { name: "Upcoming nights" }).closest("section")!;
    expect(within(upcoming).getByRole("link", { name: /Salsa Night/ })).toHaveAttribute("href", "/events/salsa-night");
    // One profile frame for school, venue, instructor and DJ.
    expect(document.querySelector(".pf-hero")).not.toBeNull();
    expect(document.querySelector(".profile__hero")).toBeNull();
    expect(screen.getAllByRole("link", { name: /Salsa Circle/ })[0]).toHaveAttribute("href", "/o/salsa-circle");
    expect(screen.queryByRole("heading", { name: "Past nights" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Visit and access" })).toHaveTextContent("Ask the venue");
  });

  it("caps a venue's past events at 6", async () => {
    const past = Array.from({ length: 9 }, (_, index) => ({ id: `past-${index}`, slug: `past-${index}`, title: `Past ${index + 1}`, event_date: "2026-05-10T02:00:00Z", city: "boston", location: null, image_url: null }));
    rpc.mockResolvedValueOnce({ data: { ...detail, entity: { ...detail.entity, kind: "venue" }, past }, error: null });
    renderRoute(<PublicEntityPage kind="venue" />, "/v/ritmo-vivo", "/v/:slug");
    const section = (await screen.findByRole("heading", { name: "Past nights" })).closest("section")!;
    expect(within(section).getAllByRole("link")).toHaveLength(6);
  });

  it("shows a venue's description, photo and only its public contact fields", async () => {
    rpc.mockResolvedValueOnce({ data: { ...detail, venue_visit_access_note: "Two steps at the <front> door.", entity: {
      ...detail.entity, kind: "venue", name: "Havana Club", description: "Latin nights since 1998",
      image_url: "https://img.example/club.jpg", address: "5 Main St",
      website: "https://havana.example", instagram: "@havanaclub",
      phone: "617-555-0100", postal_code: "02110", address_line2: "Suite 2",
    } }, error: null });
    renderRoute(<PublicEntityPage kind="venue" />, "/v/havana-club", "/v/:slug");
    expect(await screen.findByText("Latin nights since 1998")).toBeInTheDocument();
    expect(document.querySelector(".pf-hero__avatar img")).toHaveAttribute("src", "https://img.example/club.jpg");
    expect(screen.getByText("5 Main St, Boston, MA, US")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Website" })).toHaveAttribute("href", "https://havana.example");
    expect(screen.getByRole("link", { name: "Instagram" })).toHaveAttribute("href", "https://www.instagram.com/havanaclub/");
    const access = screen.getByRole("region", { name: "Visit and access" });
    expect(access).toHaveTextContent("Provided by the venue");
    expect(access).toHaveTextContent("Two steps at the <front> door.");
    expect(access).not.toHaveTextContent("Ask the venue");
    expect(screen.queryByText(/617-555-0100|02110|Suite 2/)).not.toBeInTheDocument();
  });

  it("drops a hero photo that fails to load", async () => {
    rpc.mockResolvedValueOnce({ data: { ...detail, entity: { ...detail.entity, kind: "venue", image_url: "https://img.example/gone.jpg" } }, error: null });
    renderRoute(<PublicEntityPage kind="venue" />, "/v/ritmo-vivo", "/v/:slug");
    expect(await screen.findByRole("heading", { name: "Ritmo Vivo" })).toBeInTheDocument();
    fireEvent.error(document.querySelector(".pf-hero__avatar img")!);
    expect(document.querySelector(".pf-hero__avatar img")).toBeNull();
    expect(document.querySelector(".pf-hero__avatar-empty")).toHaveTextContent("RV");
    expect(screen.getByText("Community dance school")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ritmo Vivo" })).toBeInTheDocument();
  });

  it("shows a loading announcement while detail data is pending", async () => {
    const result = Promise.withResolvers<{ data: typeof detail; error: null }>();
    rpc.mockReturnValueOnce(result.promise);

    renderRoute(<PublicEntityPage kind="school" />);

    expect(screen.getByRole("status")).toHaveTextContent(/loading school/i);
    await act(async () => result.resolve({ data: detail, error: null }));
  });

  it("announces an unknown entity as not found", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: null });

    renderRoute(<PublicEntityPage kind="school" />);

    expect(await screen.findByRole("heading", { name: /page not found/i })).toBeInTheDocument();
  });

  it("lets visitors recover from a failed detail lookup", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "offline" } });
    rpc.mockResolvedValueOnce({ data: detail, error: null });

    renderRoute(<PublicEntityPage kind="school" />);
    fireEvent.click(await screen.findByRole("button", { name: /try again/i }));

    expect(await screen.findByRole("heading", { name: "Ritmo Vivo" })).toBeInTheDocument();
  });
});

describe("event rows use the event's own time zone", () => {
  // Upcoming rows are labelled relative to today, so the clock is fixed at Oct 9.
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-10-09T16:00:00Z"), toFake: ["Date"] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // 01:30 Oct 10 in New York is 10:30 PM Oct 9 in Los Angeles.
  const laEvent = {
    id: "event-la", slug: "la-social", title: "LA Social", event_date: "2026-10-10T05:30:00Z",
    city: "los-angeles", location: "Studio", image_url: null,
  };

  it.each([
    ["venue", "/v/ritmo-vivo", "/v/:slug", /Fri · 10:30\sPM/],
    ["instructor", "/i/ritmo-vivo", "/i/:slug", /Fri · 10:30\sPM/],
    ["school", "/s/ritmo-vivo", "/s/:slug", /10:30\sPM/],
    ["event", "/events/la-social", "/events/:slug", /Tonight · 10:30\sPM/],
  ] as const)("shows the Los Angeles day and time on the %s page", async (kind, path, pattern, expected) => {
    rpc.mockResolvedValueOnce({
      data: { ...detail, entity: { ...detail.entity, kind }, upcoming: [laEvent], related: [] },
      error: null,
    });

    renderRoute(<PublicEntityPage kind={kind} />, path, pattern);

    const text = (await screen.findAllByRole("link", { name: /LA Social/ })).map((link) => link.textContent).join(" | ");
    expect(text).toMatch(expected);
    expect(text).not.toMatch(/Oct 10|Sat/);
  });
});

describe("School profile", () => {
  // 2026-10-09 12:00 in New York; "Salsa Night" starts 22:00 the same evening.
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-10-09T16:00:00Z"), toFake: ["Date"] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const school: EntityDetail = {
    ...detail,
    entity: { ...detail.entity, city: "Boston", website: "https://ritmo.example", instagram: "@ritmo.vivo" },
    upcoming: [
      ...detail.upcoming,
      { id: "event-2", slug: "on2-level-1", title: "On2 Level 1", event_date: "2026-10-13T23:30:00Z", city: "boston", location: null, image_url: null },
    ],
    related: [
      ...detail.related,
      { kind: "instructor", id: "i-1", name: "Ana Ferrer", slug: "ana-ferrer", description: null, image_url: null, city: "Boston" },
      { kind: "style", id: "s-1", name: "Salsa", slug: "salsa", description: null, image_url: null, city: null, category: "dance_style" },
      { kind: "style", id: "s-2", name: "Workshop", slug: "workshop", description: null, image_url: null, city: null, category: "event_attribute" },
      { kind: "city", id: "c-1", name: "Boston", slug: "boston", description: null, image_url: null, city: "boston" },
    ],
  };

  it("leads with upcoming classes, the location, and the school's own links", async () => {
    rpc.mockResolvedValueOnce({ data: school, error: null });

    renderRoute(<PublicEntityPage kind="school" />);

    expect(await screen.findByRole("heading", { level: 1, name: "Ritmo Vivo" })).toBeInTheDocument();
    expect(screen.getByText(/Dance school/)).toBeInTheDocument();
    expect(screen.getAllByText("Boston, MA").length).toBeGreaterThan(0);
    const classes = screen.getByRole("heading", { name: "Upcoming classes" }).closest("section")!;
    const next = within(classes).getByRole("link", { name: /Salsa Night/ });
    expect(next).toHaveAttribute("href", "/events/salsa-night");
    // The hero leads with the next class at every screen size.
    const hero = document.querySelector(".pf-hero") as HTMLElement;
    expect(within(hero).getByRole("link", { name: "Salsa Night" })).toHaveAttribute("href", "/events/salsa-night");
    const location = screen.getByRole("region", { name: "Where" });
    expect(within(location).getByText("1 Main St")).toBeInTheDocument();
    const directions = within(location).getByRole("link", { name: "Get directions" });
    expect(directions.getAttribute("href")).toContain(encodeURIComponent("Ritmo Vivo, 1 Main St, Boston, MA"));
    expect(screen.getByRole("link", { name: /Instagram/ })).toHaveAttribute("href", "https://www.instagram.com/ritmo.vivo/");
  });

  it("lists upcoming classes with relative days and links the people and styles around them", async () => {
    rpc.mockResolvedValueOnce({ data: school, error: null });

    renderRoute(<PublicEntityPage kind="school" />);

    expect(await screen.findByRole("heading", { name: "About the school" })).toBeInTheDocument();
    expect(screen.getByText("Community dance school")).toBeInTheDocument();
    const classes = screen.getByRole("heading", { name: "Upcoming classes" }).closest("section")!;
    expect(within(classes).getByRole("link", { name: /On2 Level 1/ })).toHaveAttribute("href", "/events/on2-level-1");
    expect(screen.getByRole("link", { name: /Ana Ferrer/ })).toHaveAttribute("href", "/i/ana-ferrer");
    expect(screen.getByRole("link", { name: "Salsa" })).toHaveAttribute("href", "/styles/salsa");
    expect(screen.getByRole("link", { name: /Salsa Circle/ })).toHaveAttribute("href", "/o/salsa-circle");
    expect(screen.getByRole("link", { name: "More dancing in Boston" })).toHaveAttribute("href", "/cities/boston");
  });

  it.each([3, 4])("offers All events only beyond the three-class preview (%i classes)", async (count) => {
    const upcoming = Array.from({ length: count }, (_, index) => ({
      ...detail.upcoming[0],
      id: `class-${index}`,
      slug: `class-${index}`,
      title: `Class ${index + 1}`,
    }));
    rpc.mockResolvedValueOnce({ data: { ...school, upcoming }, error: null });
    renderRoute(<PublicEntityPage kind="school" />);

    const classes = await screen.findByRole("region", { name: "Upcoming classes" });
    expect(within(classes).getAllByRole("listitem")).toHaveLength(3);
    if (count > 3) {
      expect(within(classes).getByRole("link", { name: /Full calendar/ })).toHaveAttribute("href", "/calendar");
    } else {
      expect(within(classes).queryByRole("link", { name: /Full calendar/ })).not.toBeInTheDocument();
    }
  });

  it("reads honestly for a school with no address, links, or upcoming nights", async () => {
    const sparse: EntityDetail = {
      entity: { ...detail.entity, address: null, city: null, state_region: null, description: null },
      upcoming: [],
      past: [],
      related: [],
    };
    rpc.mockResolvedValueOnce({ data: sparse, error: null });

    renderRoute(<PublicEntityPage kind="school" />);

    expect(await screen.findByText(/Dance school/)).toBeInTheDocument();
    expect(screen.getByText("No classes scheduled")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "About the school" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Where" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Directions|Instagram|Website/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Past nights" })).not.toBeInTheDocument();
  });
});

describe("instructor surfaces", () => {
  const teacher = {
    ...detail.entity, kind: "instructor" as const, id: "instructor-1", name: "Ana Rivera", slug: "ana-rivera",
    description: "On2 teacher", instagram: "@anarivera", website: "https://ana.example",
    specialties: ["instructor", "musician", "dance_performer"],
    linked_profile: { kind: "dj" as const, id: "dj-1", name: "DJ Ana", slug: "dj-ana" },
  };

  it("renders a photo-led profile with links, the next night in the door, and nights", async () => {
    vi.useRealTimers();
    rpc.mockImplementation((name: string) =>
      Promise.resolve(name === "public_instructor_teaching"
        ? { data: { offers: [], hours: [], time_zone: null, intake: "off" }, error: null }
        : { data: { ...detail, entity: teacher }, error: null }),
    );

    renderRoute(<PublicEntityPage kind="instructor" />, "/i/ana-rivera", "/i/:slug");

    expect(await screen.findByRole("heading", { level: 1, name: "Ana Rivera" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Artist specialties" })).toBeInTheDocument();
    expect(screen.getByText("Musician")).toBeInTheDocument();
    expect(screen.getByText("Dance performer")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "DJ profile: DJ Ana" })).toHaveAttribute("href", "/dj/dj-ana");
    expect(screen.getAllByRole("link", { name: "Instagram" })[0]).toHaveAttribute("href", "https://www.instagram.com/anarivera/");
    expect(screen.getAllByRole("link", { name: "Website" })[0]).toHaveAttribute("href", "https://ana.example");
    const door = screen.getByRole("complementary", { name: "Visiting Ana Rivera" });
    await waitFor(() => expect(within(door).getByRole("link", { name: /Salsa Night/ })).toHaveAttribute("href", "/events/salsa-night"));
    expect(screen.getAllByRole("link", { name: /Salsa Circle/ })[0]).toHaveAttribute("href", "/o/salsa-circle");
  });

  it("says plainly when no classes are listed", async () => {
    rpc.mockImplementation((name: string) =>
      Promise.resolve(name === "public_instructor_teaching"
        ? { data: { offers: [], hours: [], time_zone: null, intake: "off" }, error: null }
        : { data: { ...detail, entity: teacher, upcoming: [], related: [] }, error: null }),
    );

    renderRoute(<PublicEntityPage kind="instructor" />, "/i/ana-rivera", "/i/:slug");

    expect(await screen.findByText("No classes scheduled")).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Ana Rivera" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Where Ana teaches" })).not.toBeInTheDocument();
  });

  it("caps past nights at 6 and groups related items by kind with styles as chips", async () => {
    const past = Array.from({ length: 9 }, (_, index) => ({ id: `past-${index}`, slug: `past-${index}`, title: `Past ${index + 1}`, event_date: "2026-05-10T02:00:00Z", city: "boston", location: null, image_url: null }));
    const ref = (kind: string, id: string, name: string, slug: string) => ({ kind, id, name, slug, description: null, image_url: null, city: "boston" });
    rpc.mockImplementation((name: string) =>
      Promise.resolve(name === "public_instructor_teaching"
        ? { data: { offers: [], hours: [], time_zone: null, intake: "off" }, error: null }
        : { data: { ...detail, entity: teacher, past, related: [ref("style", "s1", "Salsa On2", "salsa-on2"), ref("school", "sc1", "Ritmo Vivo", "ritmo-vivo"), ref("style", "s2", "Mambo", "mambo")] }, error: null }),
    );
    renderRoute(<PublicEntityPage kind="instructor" />, "/i/ana-rivera", "/i/:slug");
    const pastSection = (await screen.findByRole("heading", { name: "Past nights" })).closest("section")!;
    expect(within(pastSection).getAllByRole("link").slice(0, 6)).toHaveLength(6);
    const styles = (await screen.findByRole("heading", { name: "Styles & levels" })).closest("section")!;
    expect(within(styles).getAllByRole("link").map((link) => link.textContent)).toEqual(["Salsa On2", "Mambo"]);
    const where = (await screen.findByRole("heading", { name: /Where Ana teaches/ })).closest("section")!;
    expect(within(where).getByRole("link", { name: /Ritmo Vivo/ })).toHaveAttribute("href", "/s/ritmo-vivo");
  });

  it("shows offers, intake and usual hours, keeping unknown price and hours unknown", async () => {
    vi.useRealTimers();
    const offer = {
      id: "o1", service: "private_lesson", title: null, description: null, audience: "private", delivery: "in_person",
      levels: ["beginner"], metro_slug: "boston", metro_name: "Boston", price_cents: null, price_currency: null,
      price_unit: null, position: 0, styles: [{ id: "s1", name: "Salsa", slug: "salsa" }],
    };
    rpc.mockImplementation((name: string) =>
      Promise.resolve(
        name === "public_instructor_teaching"
          ? { data: { offers: [
              offer,
              { ...offer, id: "o2", service: "group_class", audience: "group", price_cents: 2500, price_currency: "USD", price_unit: "per_person" },
              { ...offer, id: "o3", title: "Intro session", delivery: "virtual", price_cents: 0, price_currency: "USD", price_unit: "per_person" },
            ], hours: [], time_zone: null, intake: "off" }, error: null }
          : { data: { ...detail, entity: teacher }, error: null },
      ),
    );
    renderRoute(<PublicEntityPage kind="instructor" />, "/i/ana-rivera", "/i/:slug");

    const lessons = (await screen.findByRole("heading", { name: "Lessons" })).closest("section")!;
    await waitFor(() => expect(within(lessons).getByRole("heading", { name: "Private lessons" })).toBeInTheDocument());
    expect(within(lessons).getByText("Private · In person · Beginner · Boston")).toBeInTheDocument();
    expect(within(lessons).getByText("Price on request")).toBeInTheDocument();
    expect(within(lessons).getByText("$25 per person")).toBeInTheDocument();
    expect(within(lessons).getByText("$0 per person")).toBeInTheDocument();
    expect(within(lessons).queryByRole("heading", { name: "Usual hours" })).not.toBeInTheDocument();
    expect(within(lessons).getByText("Not taking inquiries on Salsa Segura yet")).toBeInTheDocument();
    expect(within(lessons).queryByRole("button")).toBeNull();
    expect(within(lessons).queryByRole("link")).toBeNull();
  });

  it("lists two windows on one day with the IANA zone", async () => {
    vi.useRealTimers();
    rpc.mockImplementation((name: string) =>
      Promise.resolve(
        name === "public_instructor_teaching"
          ? { data: { offers: [], hours: [{ weekday: 1, start: "18:00", end: "21:30" }, { weekday: 1, start: "10:00", end: "12:00" }, { weekday: 7, start: "22:00", end: "24:00" }], time_zone: "America/New_York", intake: "paused" }, error: null }
          : { data: { ...detail, entity: teacher }, error: null },
      ),
    );
    renderRoute(<PublicEntityPage kind="instructor" />, "/i/ana-rivera", "/i/:slug");

    const lessons = (await screen.findByRole("heading", { name: "Lessons" })).closest("section")!;
    await waitFor(() => expect(within(lessons).getByText("10:00 AM – 12:00 PM, 6:00 PM – 9:30 PM")).toBeInTheDocument());
    expect(within(lessons).getByText("10:00 PM – midnight")).toBeInTheDocument();
    expect(within(lessons).getByText(/Times in America\/New York/)).toBeInTheDocument();
    expect(within(lessons).getByText("New inquiries paused")).toBeInTheDocument();
  });

  it("renders no lessons section when nothing is set", async () => {
    rpc.mockImplementation((name: string) =>
      Promise.resolve(
        name === "public_instructor_teaching"
          ? { data: { offers: [], hours: [], time_zone: null, intake: "off" }, error: null }
          : { data: { ...detail, entity: teacher }, error: null },
      ),
    );
    renderRoute(<PublicEntityPage kind="instructor" />, "/i/ana-rivera", "/i/:slug");

    await screen.findByRole("heading", { level: 1, name: teacher.name });
    expect(screen.queryByRole("heading", { name: "Lessons" })).not.toBeInTheDocument();
  });

  it("offers Book Instructor only while inquiries are open, says paused plainly, and shows nothing for an unclaimed listing", async () => {
    const show = async (intake: "open" | "paused" | "off") => {
      rpc.mockImplementation((name: string) =>
        Promise.resolve(
          name === "public_instructor_teaching"
            ? { data: { offers: [], hours: [], time_zone: null, intake }, error: null }
            : { data: { ...detail, entity: teacher }, error: null },
        ),
      );
      const view = renderRoute(<PublicEntityPage kind="instructor" />, "/i/ana-rivera", "/i/:slug");
      await screen.findByRole("heading", { level: 1, name: teacher.name });
      return view;
    };

    const open = await show("open");
    expect(await screen.findByRole("button", { name: "Book Instructor" })).toBeInTheDocument();
    expect(screen.getByText("This starts an inquiry about lessons. It does not reserve a time.")).toBeInTheDocument();
    open.unmount();

    const paused = await show("paused");
    expect(await screen.findByText("Not taking new requests right now.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Book Instructor" })).toBeNull();
    paused.unmount();

    await show("off");
    await waitFor(() => expect(screen.queryByText("Not taking new requests right now.")).toBeNull());
    expect(screen.queryByRole("button", { name: "Book Instructor" })).toBeNull();
  });

  it("lists instructors as a roster linking to profiles", async () => {
    rpc.mockResolvedValueOnce({ data: [teacher], error: null });

    renderRoute(<EntityDirectoryPage kind="instructor" />, "/instructors", "*");

    expect(await screen.findByRole("link", { name: /Ana Rivera/ })).toHaveAttribute("href", "/i/ana-rivera");
  });
});

describe("DJ profile", () => {
  const dj = {
    ...detail.entity, kind: "dj" as const, id: "dj-1", name: "DJ Luz", slug: "dj-luz",
    description: "Sets for dancers first.", instagram: "@djluz", website: "https://luz.example",
    music_url: "https://soundcloud.com/dj-luz/friday",
    linked_profile: { kind: "instructor" as const, id: "instructor-1", name: "Ana Rivera", slug: "ana-rivera" },
  };
  const extras = {
    tagline: "Booking spring dates",
    cover_image_url: "https://img.example/cover.jpg",
    specialties: ["Salsa dura", "Bachata"],
    influences: "Eddie Palmieri",
    interests: null,
    social_links: { tiktok: "https://www.tiktok.com/@djluz", facebook: "https://evil.example/x" },
    music_links: ["https://www.mixcloud.com/dj-luz/friday/", "https://soundcloud.com/dj-luz/friday"],
    top_friends: [
      { position: 2, kind: "artist", id: "artist-1", name: "Orquesta Clave", slug: "orquesta-clave", image_url: null },
      { position: 7, kind: "member", name: "Marisol P", slug: "marisol", image_url: "https://img.example/m.jpg" },
      { position: 1, kind: "venue", id: "venue-1", name: "Havana Room", slug: "havana-room", image_url: null },
    ].sort((a, b) => a.position - b.position),
  };

  it("renders the soft-retro sections from real profile data only", async () => {
    rpc.mockResolvedValueOnce({ data: { ...detail, entity: dj, dj_profile: extras }, error: null });
    renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");

    expect(await screen.findByRole("heading", { level: 1, name: "DJ Luz" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Artist profile: Ana Rivera" })).toHaveAttribute("href", "/i/ana-rivera");
    expect(screen.getByText("Booking spring dates")).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Specialties" })).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Salsa dura", "Bachata"]);

    const contact = screen.getByRole("heading", { name: "Contacting DJ Luz" }).closest("section")!;
    expect(within(contact).getByRole("link", { name: "TikTok" })).toHaveAttribute("href", "https://www.tiktok.com/@djluz");
    expect(within(contact).getByRole("link", { name: "Instagram" })).toHaveAttribute("href", "https://www.instagram.com/djluz/");
    expect(within(contact).queryByRole("link", { name: "Facebook" })).toBeNull();
    expect(screen.getByText(/\/dj\/dj-luz$/)).toBeInTheDocument();

    expect(screen.getByRole("heading", { name: "On my turntable" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Load Mixcloud player/ })).toBeInTheDocument();
    expect(document.querySelector("iframe")).toBeNull();

    expect(screen.getByRole("region", { name: "About me" })).toHaveTextContent("Sets for dancers first.");
    expect(screen.getByText("Eddie Palmieri")).toBeInTheDocument();
    expect(screen.queryByText("Interests", { selector: "dt" })).toBeNull();

    const top = within(screen.getByRole("heading", { name: "My Top 7" }).closest("section")!).getAllByRole("link");
    expect(top.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["#1HRHavana RoomVenue", "/v/havana-room"],
      ["#2OCOrquesta ClaveArtist", "/a/orquesta-clave"],
      ["#7Marisol PMember", "/u/marisol"],
    ]);
    expect(screen.queryByText(/views|friends|online/i)).toBeNull();
  });

  it("still renders before the profile extras exist, keeping the old featured link", async () => {
    rpc.mockImplementation((name: string, args: { p_scope?: string }) => Promise.resolve(name === "public_dj_performances"
      ? { data: { scope: args.p_scope, total: 0, limit: 8, offset: 0, items: [] }, error: null }
      : name === "public_dj_guestbook"
        ? { data: null, error: null }
        : { data: { ...detail, entity: dj, upcoming: [], related: [] }, error: null }));
    renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");

    expect(await screen.findByRole("heading", { level: 1, name: "DJ Luz" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Load SoundCloud player/ })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "My Top 7" })).toHaveTextContent("Top 7 not chosen yet");
    expect(screen.queryByRole("heading", { name: /Interests/ })).toBeNull();
    expect(await screen.findByText("No upcoming shows")).toBeInTheDocument();
    expect(screen.getByText("No past shows yet")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Comments" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Book This DJ" })).toBeNull();
  });
});

describe("EntityDirectoryPage", () => {
  it.each([
    ["/venues", "boston"],
    ["/venues?city=miami", "miami"],
    ["/venues?city=", ""],
  ])("applies the metro default or URL override at %s", async (path, expectedCity) => {
    scene.city = "boston";
    rpc.mockResolvedValue({ data: [], error: null });
    renderRoute(<EntityDirectoryPage kind="venue" />, path, "*");

    const metro = screen.getByRole("combobox", { name: "City" });
    expect(metro).toHaveValue(expectedCity);
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("public_entity_directory", expect.objectContaining({ p_city: expectedCity || null })));

    fireEvent.change(metro, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByRole("combobox", { name: "City" })).toHaveValue("");
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("public_entity_directory", expect.objectContaining({ p_city: null })));
  });

  it("keeps venue profiles and directory links available when schools fail on the overview", async () => {
    rpc.mockImplementation((_name: string, args: { p_kind: string | null }) => {
      if (args.p_kind === "venue") return Promise.resolve({ data: [{ ...detail.entity, kind: "venue", id: "venue-1", name: "Club Café", slug: "club-cafe" }], error: null });
      if (args.p_kind === "school") return Promise.resolve({ data: null, error: { message: "offline" } });
      return Promise.resolve({ data: [], error: null });
    });

    renderRoute(<EntityDirectoryPage />, "/discover", "*");

    expect(await screen.findByRole("link", { name: /Club Café/ })).toHaveAttribute("href", "/v/club-cafe");
    expect(screen.getByRole("link", { name: /all venues/i })).toHaveAttribute("href", "/venues");
    const places = screen.getByRole("region", { name: "Schools & venues" });
    expect(within(places).getByRole("alert")).toHaveTextContent("Some listings couldn’t load.");
    expect(screen.queryByRole("region", { name: "Local artists" })).not.toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalledWith("public_entity_directory", expect.objectContaining({ p_kind: null }));
  });

  it("scopes the hub to the visitor's metro, folding suburbs in and offering every city when a kind is empty", async () => {
    scene.city = "boston";
    const school = (id: string, name: string, city: string) => ({ ...detail.entity, id, name, slug: id, city });
    rpc.mockImplementation((_name: string, args: { p_kind: string | null; p_city: string | null }) => {
      if (args.p_kind === "school" && args.p_city === "boston") {
        return Promise.resolve({ data: [school("teaches-here", "Visiting Academy", "Providence")], error: null });
      }
      if (args.p_kind === "school") {
        return Promise.resolve({ data: [school("cambridge", "Ritmo Norte", "Cambridge"), school("brooklyn", "Bachata Lab", "Brooklyn")], error: null });
      }
      if (args.p_kind === "instructor" && !args.p_city) {
        return Promise.resolve({ data: [{ ...detail.entity, kind: "instructor", id: "i-1", name: "Tomás Rivera", slug: "tomas-rivera", city: "New York" }], error: null });
      }
      return Promise.resolve({ data: [], error: null });
    });

    renderRoute(<EntityDirectoryPage />, "/discover", "*");

    expect(await screen.findByRole("heading", { level: 2, name: "Boston" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: /Ritmo Norte/ })).toHaveAttribute("href", "/s/cambridge");
    expect(await screen.findByRole("link", { name: /Visiting Academy/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Bachata Lab/ })).not.toBeInTheDocument();
    const artists = screen.getByRole("region", { name: "Local artists" });
    expect(within(artists).getByText(/no local artists listed in boston yet/i)).toBeInTheDocument();

    fireEvent.click(within(artists).getByRole("button", { name: /see local artists in every city/i }));

    expect(await screen.findByRole("link", { name: /Tomás Rivera/ })).toHaveAttribute("href", "/i/tomas-rivera");
    expect(screen.getByRole("link", { name: /Bachata Lab/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All cities" })).toHaveAttribute("aria-pressed", "true");
  });

  it("filters the cross-kind directory by query and canonical metro city", async () => {
    // "All kinds" searches each kind separately; only the school query matches.
    rpc.mockImplementation((_name: string, args: { p_kind: string | null; p_query: string; p_city: string | null }) =>
      Promise.resolve({ data: args.p_kind === "school" && args.p_query === "Ritmo" && args.p_city === "boston" ? [detail.entity] : [], error: null }));

    renderRoute(<EntityDirectoryPage />, "/discover", "*");

    expect(await screen.findByText(/nothing is listed in the directory yet/i)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox", { name: /^search$/i }), { target: { value: "Ritmo" } });
    fireEvent.change(screen.getByRole("combobox", { name: /^city$/i }), { target: { value: "boston" } });
    fireEvent.click(screen.getByRole("button", { name: /^search$/i }));

    expect(await screen.findByRole("link", { name: /Ritmo Vivo/i })).toHaveAttribute("href", "/s/ritmo-vivo");
    fireEvent.click(screen.getByRole("button", { name: /back to every directory/i }));
    expect(await screen.findByText(/nothing is listed in the directory yet/i)).toBeInTheDocument();
  });

  it("keeps a committed city when a kind is chosen instead of silently resetting it", async () => {
    renderRoute(<EntityDirectoryPage />, "/discover?city=miami", "*");

    const cities = screen.getByRole("combobox", { name: /^city$/i });
    expect(cities).toHaveValue("miami");
    expect(within(cities).getByRole("option", { name: "Miami" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "Venue" }));

    // Kind applies instantly once a search is submitted, so the form remounts seeded from the URL.
    const updated = screen.getByRole("combobox", { name: /^city$/i });
    expect(updated).toHaveValue("miami");
    expect(within(updated).getByRole("option", { name: "Miami" })).toBeInTheDocument();
    // No per-kind city probe: any metro can be paired with any kind.
    expect(rpc.mock.calls.filter(([name]) => name === "public_entity_directory_metros")).toHaveLength(0);
  });

  it("keeps DJs a direct choice while events remain available under More types", async () => {
    renderRoute(<EntityDirectoryPage />, "/discover", "*");
    const types = screen.getByRole("group", { name: "Type" });
    const more = types.querySelector("details")!;
    expect(within(types).getByRole("radio", { name: "DJ" }).closest("details")).toBeNull();
    expect(more).not.toHaveAttribute("open");
    fireEvent.click(within(more).getByText("More types"));
    fireEvent.click(within(more).getByRole("radio", { name: "Event" }));
    expect(more).toHaveAttribute("open");
    expect(within(more).getByRole("radio", { name: "Event" })).toBeChecked();
  });

  it("advances through directory results with the next-page control", async () => {
    const firstPage = Array.from({ length: 24 }, (_, index) => ({
      ...detail.entity,
      id: `school-${index}`,
      name: `Dance school ${index}`,
      slug: `dance-school-${index}`,
    }));
    const nextItem = { ...detail.entity, id: "school-next", name: "Next page school", slug: "next-page-school" };
    rpc.mockResolvedValueOnce({ data: firstPage, error: null }).mockResolvedValueOnce({ data: [nextItem], error: null });

    renderRoute(<EntityDirectoryPage kind="school" />, "/schools", "*");

    expect(await screen.findByRole("link", { name: /Dance school 0/ })).toBeInTheDocument();
    // The next page is a real link held in the URL, not a button.
    fireEvent.click(screen.getByRole("link", { name: "Next" }));

    expect(await screen.findByRole("link", { name: /Next page school/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Dance school 0/ })).not.toBeInTheDocument();
  });

  it("shows an explicit empty state for a per-kind directory", async () => {
    rpc.mockResolvedValueOnce({ data: [], error: null });

    renderRoute(<EntityDirectoryPage kind="instructor" />, "/instructors", "*");

    // Every active criterion is listed, the remembered city included, so the state is never a bare "nothing".
    expect(await screen.findByText(/no instructors match every choice/i)).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Your choices" })).toBeInTheDocument();
  });

  it("points a missing listing to the request form, preselecting the kind where one can be requested", () => {
    const { unmount } = renderRoute(<EntityDirectoryPage kind="dj" />, "/djs", "*");
    expect(screen.getByRole("link", { name: "Not listed? Request a listing" })).toHaveAttribute("href", "/request-listing?kind=dj");
    unmount();

    const hub = renderRoute(<EntityDirectoryPage />, "/discover", "*");
    expect(screen.getByRole("link", { name: "Not listed? Request a listing" })).toHaveAttribute("href", "/request-listing");
    hub.unmount();

    renderRoute(<EntityDirectoryPage kind="organizer" />, "/organizers", "*");
    expect(screen.queryByRole("link", { name: "Not listed? Request a listing" })).not.toBeInTheDocument();
  });

  it("offers a retry after the directory read fails", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "offline" } });
    rpc.mockResolvedValueOnce({ data: [detail.entity], error: null });

    renderRoute(<EntityDirectoryPage kind="school" />, "/schools", "*");
    fireEvent.click(await screen.findByRole("button", { name: /try again/i }));

    expect(await screen.findByRole("link", { name: /Ritmo Vivo/i })).toBeInTheDocument();
  });
});
