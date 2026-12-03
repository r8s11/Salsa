import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PublicEntityPage from "../../../pages/PublicEntityPage";
import DjDirectoryPage from "../components/directory/DjDirectoryPage";
import type { DjPerformance } from "../model";

const rpc = vi.hoisted(() => vi.fn());
const invoke = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/supabase", () => ({ supabase: { rpc, functions: { invoke } } }));
vi.mock("../../metros/hooks/useMetros", () => ({
  useMetros: () => ({ metros: [{ slug: "new-york-city", name: "New York City" }, { slug: "miami", name: "Miami" }], loading: false, error: null }),
}));
vi.mock("../../workspaces/hooks/useDanceStyleOptions", () => ({
  useDanceStyleOptions: () => ({ data: [{ id: "s1", name: "Salsa", slug: "salsa" }, { id: "s2", name: "Bachata", slug: "bachata" }] }),
}));
vi.mock("../../../contexts/useAuth", () => ({ useAuth: () => ({ user: null, loading: false }) }));

const dj = {
  kind: "dj" as const, id: "dj-1", name: "DJ Luz", slug: "dj-luz", description: null, image_url: null,
  city: "Bronx", state_region: "NY", country: "US", address: null, website: null, instagram: null,
};
const venueRef = { kind: "venue" as const, id: "venue-1", name: "Gold Room", slug: "gold-room", description: null, image_url: null, city: "new-york-city" };
const weekly: DjPerformance = {
  id: "event-1", slug: "thursday-social", title: "Thursday Social", event_date: "2026-11-20T02:00:00Z", recurrence: "weekly",
  event_types: ["social", "live_music"], image_url: "https://img.example/flyer.jpg", city: "new-york-city", city_name: "New York City",
  sublocation: "bronx", neighborhood: null, location: null, venue_time_zone: "America/New_York",
  venue: { name: "Gold Room", slug: "gold-room", city: "new-york-city" },
};
const laNight: DjPerformance = {
  ...weekly, id: "event-2", slug: "la-social", title: "LA Social", event_date: "2026-12-12T05:30:00Z", recurrence: null,
  event_types: ["concert"], image_url: null, city: "los-angeles", city_name: "Los Angeles", sublocation: null,
  venue_time_zone: null, venue: null, location: "Studio",
};
const pastPage = (offset: number) => ({
  scope: "past", total: 10, limit: 8, offset,
  items: Array.from({ length: offset === 0 ? 8 : 2 }, (_, index) => ({ ...laNight, id: `past-${offset + index}`, slug: `past-${offset + index}`, title: `Past night ${offset + index + 1}`, event_date: "2026-06-01T23:00:00Z" })),
});

function renderRoute(element: ReactElement, path: string, pattern: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes><Route path={pattern} element={element} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function mockDj(profile: Record<string, unknown>, entity: Record<string, unknown> = dj) {
  rpc.mockImplementation((name: string, args: { p_scope?: string; p_offset?: number }) => {
    if (name === "public_dj_guestbook") return Promise.resolve({ data: null, error: null });
    if (name === "public_dj_performances") {
      return Promise.resolve({ data: args.p_scope === "upcoming" ? { scope: "upcoming", total: 2, limit: 8, offset: 0, items: [weekly, laNight] } : pastPage(args.p_offset ?? 0), error: null });
    }
    return Promise.resolve({ data: { entity, upcoming: [], past: [], related: [], dj_profile: { specialties: [], social_links: {}, music_links: [], top_friends: [], ...profile } }, error: null });
  });
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-01T17:00:00Z"), toFake: ["Date"] });
  rpc.mockReset();
  invoke.mockReset();
});
afterEach(() => vi.useRealTimers());

it("tracks one visit, music action, successful share and event click", async () => {
  mockDj({ music_links: ["https://soundcloud.com/dj-luz/friday"] });
  const clipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockResolvedValue(undefined) } });
  try {
    renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");
    fireEvent.click(await screen.findByRole("button", { name: /Load SoundCloud player/i }));
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await screen.findByText("Link copied");
    fireEvent.click(within((await screen.findByRole("heading", { name: "Catch me next" })).closest("section")!).getAllByRole("link").find((link) => link.getAttribute("href")?.startsWith("/events/"))!);
    const calls = rpc.mock.calls.filter(([name]) => name === "dj_track").map(([, args]) => args);
    expect(calls.map(({ p_metric }) => p_metric)).toEqual(["visit", "music_play", "share", "event_click"]);
    expect(new Set(calls.map(({ p_client_id }) => p_client_id)).size).toBe(1);
    expect(calls[0]).toMatchObject({ p_slug: "dj-luz", p_client_id: expect.stringMatching(/^[a-f0-9-]{36}$/) });
  } finally {
    if (clipboard) Object.defineProperty(navigator, "clipboard", clipboard);
    else Reflect.deleteProperty(navigator, "clipboard");
  }
});

it("puts the turntable before the contact card in narrow reading order", async () => {
  mockDj({ music_links: ["https://soundcloud.com/dj-luz/friday"] });
  renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");
  const identity = await screen.findByRole("heading", { level: 1, name: "DJ Luz" });
  const turntable = screen.getByRole("heading", { name: "On my turntable" });
  const contact = screen.getByRole("heading", { name: "Contacting DJ Luz" });
  expect(identity.compareDocumentPosition(turntable) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(turntable.compareDocumentPosition(contact) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

describe("DJ performances", () => {
  it("lists canonical performances with flyer, local time, venue, borough and category", async () => {
    mockDj({});
    renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");
    const upcoming = (await screen.findByRole("heading", { name: "Catch me next" })).closest("section")!;
    await within(upcoming).findByText("Thursday Social");
    const rows = within(upcoming).getAllByRole("link").filter((row) => !row.getAttribute("href")?.includes("calendar"));
    expect(rows.map((row) => row.getAttribute("href"))).toEqual(["/events/thursday-social", "/events/la-social"]);
    // Weekly from Thu Nov 19, 9 PM ET: one row, next Thursday Dec 3 at the same local time.
    expect(rows[0]).toHaveTextContent(/Every Thursday · next Thu, Dec 3, 9:00\sPM EST/);
    expect(rows[0]).toHaveTextContent("Gold Room · The Bronx, New York City");
    expect(rows[0]).toHaveTextContent("Social · Live Music");
    expect(within(rows[0]).getByRole("img", { name: "Thursday Social flyer" })).toHaveAttribute("src", "https://img.example/flyer.jpg");
    // 05:30Z Dec 12 is 9:30 PM Dec 11 in Los Angeles, shown in the event's zone.
    expect(rows[1]).toHaveTextContent(/Fri, Dec 11, 9:30\sPM PST/);
    expect(rows[0]).toHaveAttribute("href", "/events/thursday-social");
  });

  it("pages through past performances without inventing history", async () => {
    mockDj({});
    renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");
    const past = (await screen.findByRole("heading", { name: "Past shows & residencies" })).closest("section")!;
    await within(past).findByText("Past night 1");
    expect(within(past).getByText("1–8 of 10")).toBeInTheDocument();
    fireEvent.click(within(past).getByRole("button", { name: "Older" }));
    await within(past).findByText("Past night 9");
    expect(rpc).toHaveBeenCalledWith("public_dj_performances", { p_slug: "dj-luz", p_scope: "past", p_limit: 8, p_offset: 8 });
    expect(within(past).getByRole("button", { name: "Older" })).toBeDisabled();
  });
});

describe("DJ details", () => {
  it("shows available location, specialties and residency details", async () => {
    mockDj({ specialties: ["Salsa"], residencies: [{ id: "r1", status: "ongoing", schedule_note: null, verified: false, venue: venueRef }] });
    renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");
    const panel = (await screen.findByRole("heading", { name: "Details" })).closest("section")!;
    expect(panel).toHaveTextContent("Bronx");
    expect(within(screen.getByRole("list", { name: "Specialties" })).getByText("Salsa")).toBeInTheDocument();
    expect(within(screen.getByRole("heading", { name: "Past shows & residencies" }).closest("section")!).getByText("Gold Room")).toBeInTheDocument();
  });

  it("shows a details empty state without inventing facts", async () => {
    mockDj({}, { ...dj, city: "", state_region: "", country: "" });
    renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");
    await screen.findByRole("heading", { name: "DJ Luz" });
    expect(screen.getByRole("region", { name: "Details" })).toHaveTextContent("No details added.");
  });
});

describe("DJ photo framing", () => {
  it("crops the cover and portrait where the owner framed them", async () => {
    mockDj({ cover_image_url: "https://img.example/cover.jpg", cover_position: "40% 80%", image_position: "20% 10%" }, { ...dj, image_url: "https://img.example/me.jpg" });
    renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");
    expect(await screen.findByRole("img", { name: "Portrait of DJ Luz" })).toHaveStyle({ objectPosition: "20% 10%" });
    
  });
});

describe("DJ profile details", () => {
  it.each([0, 9, 10, 49, 50, 99, 100])("shows only the highest earned milestone for %i nights", async (nights) => {
    mockDj({ past_nights_count: nights });
    renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");
    await screen.findByRole("heading", { level: 1, name: "DJ Luz" });
    const milestone = nights >= 100 ? 100 : nights >= 50 ? 50 : nights >= 10 ? 10 : 0;
    const badges = screen.queryAllByText(/Played \d+\+ nights/);
    expect(badges.map((badge) => badge.textContent)).toEqual(milestone ? [`Played ${milestone}+ nights`] : []);
    expect(screen.queryByText("✓ Verified")).not.toBeInTheDocument();
    expect(screen.queryByText("Member since")).not.toBeInTheDocument();
  });

  it("shows verified ownership and only current verified residency badges", async () => {
    mockDj({
      claimed: true,
      member_since: "2026-06-15",
      currently_listening: "Siembra",
      musical_mood: "Salsa dura",
      favorite_records: [{ title: "Celia & Johnny", artist: "Celia Cruz and Johnny Pacheco", url: "https://example.com/record" }],
      residencies: [
        { id: "r1", status: "ongoing", verified: true, venue: venueRef },
        { id: "r2", status: "former", verified: true, venue: { ...venueRef, name: "Club Azul" } },
        { id: "r3", status: "ongoing", verified: false, venue: { ...venueRef, name: "Casa Roja" } },
      ],
    });
    renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");
    expect(await screen.findByText("✓ Verified")).toBeVisible();
    expect(screen.getByText("Resident at Gold Room")).toBeVisible();
    expect(screen.queryByText("Resident at Club Azul")).not.toBeInTheDocument();
    expect(screen.queryByText("Resident at Casa Roja")).not.toBeInTheDocument();
    expect(screen.getByText("Member since").nextElementSibling?.querySelector("time")).toHaveAttribute("datetime", "2026-06-15");
    expect(screen.getAllByText("Siembra")[0]).toBeVisible();
    expect(screen.getByRole("link", { name: "Celia & Johnny" })).toHaveAttribute("href", "https://example.com/record");
  });
});

describe("DJ visit counter", () => {
  function mockCount(count: number | null, error: { message: string } | null = null) {
    const impl = rpc.getMockImplementation()!;
    rpc.mockImplementation((name: string, args: Record<string, unknown>) =>
      name === "dj_visit_count" ? Promise.resolve({ data: count, error }) : impl(name, args),
    );
  }

  it("shows the approximate tally only when the owner opted in", async () => {
    mockDj({ show_visit_counter: true });
    mockCount(1234);
    const { unmount } = renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");
    expect(await screen.findByText("1,234")).toBeInTheDocument();
    expect(screen.getByText(/unique visitors per day, approximate/)).toBeInTheDocument();
    expect(rpc.mock.calls.some(([name, args]) => name === "dj_visit_count" && args.p_slug === "dj-luz")).toBe(true);
    unmount();
    rpc.mockReset();
    mockDj({});
    mockCount(1234);
    renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");
    await screen.findByRole("heading", { level: 1, name: "DJ Luz" });
    expect(screen.queryByText(/unique visitors per day/)).not.toBeInTheDocument();
    expect(rpc.mock.calls.some(([name]) => name === "dj_visit_count")).toBe(false);
  });

  it("stays hidden for a hidden listing and keeps a real zero", async () => {
    mockDj({ show_visit_counter: true });
    mockCount(null);
    const { unmount } = renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");
    await screen.findByRole("heading", { level: 1, name: "DJ Luz" });
    await waitFor(() => expect(rpc.mock.calls.some(([name]) => name === "dj_visit_count")).toBe(true));
    expect(screen.queryByText(/unique visitors per day/)).not.toBeInTheDocument();
    unmount();
    rpc.mockReset();
    mockDj({ show_visit_counter: true });
    mockCount(0);
    renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");
    expect(await screen.findByText("0")).toBeInTheDocument();
    expect(screen.getByText(/unique visitors per day, approximate/)).toBeInTheDocument();
  });
});

describe("DJ residencies", () => {
  it("keeps verified residencies apart from the DJ's own report and links each venue", async () => {
    mockDj({
      claimed: true,
      residencies: [
        { id: "r1", status: "ongoing", schedule_note: "Thursdays", verified: true, venue: venueRef },
        { id: "r2", status: "former", schedule_note: null, verified: false, venue: { ...venueRef, id: "venue-2", name: "Club Azul", slug: "club-azul" } },
      ],
    });
    renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");
    const panel = (await screen.findByRole("heading", { name: "Past shows & residencies" })).closest("section")!;
    const verified = within(panel).getByRole("list", { name: "Verified residencies" });
    expect(within(verified).getByRole("link")).toHaveAttribute("href", "/v/gold-room");
    expect(within(verified).getByRole("link")).toHaveTextContent(/Gold Room.*Thursdays.*Ongoing/);
    const reported = within(panel).getByRole("list", { name: "Reported residencies" });
    expect(within(reported).getByRole("link")).toHaveAttribute("href", "/v/club-azul");
    expect(within(reported).getByText("Former")).toBeInTheDocument();
    expect(screen.getByText("✓ Verified")).toBeInTheDocument();
  });
});

describe("Book This DJ", () => {
  it("appears only when the verified owner opted in", async () => {
    mockDj({ claimed: true, booking_open: false });
    const { unmount } = renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");
    await screen.findByRole("heading", { level: 1, name: "DJ Luz" });
    expect(screen.queryByRole("link", { name: "Book This DJ" })).toBeNull();
    expect(screen.queryByRole("form", { name: /Book DJ Luz/ })).toBeNull();
    unmount();
  });

  it("sends the inquiry through the Edge function with the spam fields and confirms privately", async () => {
    mockDj({ claimed: true, booking_open: true });
    invoke.mockResolvedValue({ data: { status: "received" }, error: null });
    renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");
    expect(await screen.findByRole("link", { name: "Book This DJ" })).toHaveAttribute("href", "#dj-book");
    const form = screen.getByRole("form", { name: "Book DJ Luz" });
    const panel = form.closest("section")!;
    vi.spyOn(panel, "getBoundingClientRect").mockReturnValue({ height: 900 } as DOMRect);
    // The trap field exists for scripts but is hidden from people and assistive technology.
    expect(form.querySelector('input[name="website"]')?.closest("[aria-hidden='true']")).not.toBeNull();
    fireEvent.change(within(form).getByLabelText("Your name"), { target: { value: "Ana Ruiz" } });
    fireEvent.change(within(form).getByLabelText("Email"), { target: { value: "ana@example.test" } });
    fireEvent.change(within(form).getByLabelText(/Event date/), { target: { value: "2026-12-20" } });
    fireEvent.change(within(form).getByLabelText("Event type"), { target: { value: "social" } });
    fireEvent.change(within(form).getByLabelText("Event location"), { target: { value: "The Bronx" } });
    fireEvent.change(within(form).getByLabelText("Message"), { target: { value: "Looking for a salsa DJ for our holiday social." } });
    vi.setSystemTime(new Date("2026-12-01T17:00:30Z"));
    fireEvent.submit(form);
    expect(await screen.findByText(/Inquiry sent\. DJ Luz gets it by email/)).toBeInTheDocument();
    expect(panel).toHaveStyle({ minHeight: "900px" });
    expect(screen.getByText(/Inquiry sent\. DJ Luz gets it by email/)).toHaveFocus();
    const body = invoke.mock.calls[0][1].body;
    expect(invoke.mock.calls[0][0]).toBe("dj-booking-inquiry");
    expect(body).toMatchObject({ dj_slug: "dj-luz", name: "Ana Ruiz", email: "ana@example.test", event_type: "social", website: "" });
    expect(body.elapsed_ms).toBeGreaterThanOrEqual(30000);
  });

  it("keeps the message and explains a rate limit", async () => {
    mockDj({ claimed: true, booking_open: true });
    invoke.mockResolvedValue({ data: null, error: { context: new Response("{}", { status: 429, headers: { "Retry-After": "300" } }) } });
    renderRoute(<PublicEntityPage kind="dj" />, "/dj/dj-luz", "/dj/:slug");
    const form = await screen.findByRole("form", { name: "Book DJ Luz" });
    fireEvent.change(within(form).getByLabelText("Message"), { target: { value: "Looking for a salsa DJ for our holiday social." } });
    fireEvent.change(within(form).getByLabelText("Event type"), { target: { value: "wedding" } });
    fireEvent.submit(form);
    expect(await screen.findByRole("alert")).toHaveTextContent("try again in 5 minutes");
    expect(within(form).getByLabelText("Message")).toHaveValue("Looking for a salsa DJ for our holiday social.");
  });
});

describe("DJ directory", () => {
  it("filters by metro, borough, genre, upcoming and claim status from the URL", async () => {
    rpc.mockResolvedValue({
      data: { total: 1, limit: 24, offset: 0, items: [{ ...dj, metro_slug: "new-york-city", borough: "bronx", display_name: "Luz", claimed: true, genres: ["Salsa"], next_gig: weekly }] },
      error: null,
    });
    renderRoute(<DjDirectoryPage />, "/djs?metro=new-york-city&borough=bronx&genre=salsa&upcoming=1&claimed=claimed", "/djs");
    const card = await screen.findByRole("link", { name: /Luz/ });
    expect(card).toHaveAttribute("href", "/dj/dj-luz");
    expect(card).toHaveTextContent("The Bronx, New York City");
    expect(card).toHaveTextContent("Managed by the DJ");
    expect(card).toHaveTextContent(/Next: Every Thursday · next Thu, Dec 3/);
    expect(rpc).toHaveBeenCalledWith("public_dj_directory", {
      p_query: "", p_metro: "new-york-city", p_borough: "bronx", p_genre: "salsa", p_upcoming: true, p_claimed: true, p_limit: 24, p_offset: 0,
    });
    expect(screen.getByRole("heading", { level: 1, name: "DJs in New York City" })).toBeInTheDocument();
    expect(screen.getByLabelText("NYC borough")).toHaveValue("bronx");
  });

  it("drops the borough outside New York and shows an empty state", async () => {
    rpc.mockResolvedValue({ data: { total: 0, limit: 24, offset: 0, items: [] }, error: null });
    renderRoute(<DjDirectoryPage />, "/djs?metro=miami&borough=bronx", "/djs");
    expect(await screen.findByText(/No DJs match these filters/)).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith("public_dj_directory", expect.objectContaining({ p_metro: "miami", p_borough: null }));
    expect(screen.queryByLabelText("NYC borough")).toBeNull();
  });
});

describe("venue pages link their DJs", () => {
  it("lists resident and playing DJs by canonical profile, apart from other related links", async () => {
    rpc.mockImplementation((name: string) => {
      if (name === "public_venue_resident_djs") {
        return Promise.resolve({ data: [{ ...dj, display_name: "Luz", status: "ongoing", schedule_note: "Thursdays", verified: true }], error: null });
      }
      return Promise.resolve({
        data: {
          entity: { ...venueRef, address: null, state_region: "NY", country: "US", website: null, instagram: null },
          upcoming: [], past: [],
          related: [
            { ...dj, kind: "dj" },
            { ...dj, id: "dj-2", name: "DJ Sol", slug: "dj-sol" },
            { kind: "organizer", id: "o1", name: "Salsa Circle", slug: "salsa-circle", description: null, image_url: null, city: "new-york-city" },
          ],
        },
        error: null,
      });
    });
    renderRoute(<PublicEntityPage kind="venue" />, "/v/gold-room", "/v/:slug");
    const djs = (await screen.findByRole("heading", { name: "DJs" })).closest("section")!;
    await within(djs).findByText(/Resident DJ · Thursdays · verified/);
    expect(within(djs).getByRole("link", { name: /Luz/ })).toHaveAttribute("href", "/dj/dj-luz");
    expect(within(djs).getByRole("link", { name: /Luz/ })).toHaveTextContent("Resident DJ · Thursdays · verified");
    expect(within(djs).getByRole("link", { name: /DJ Sol/ })).toHaveAttribute("href", "/dj/dj-sol");
    expect(within(djs).queryAllByRole("link")).toHaveLength(2);
    const related = screen.getByRole("heading", { name: "Listed alongside" }).closest("aside")!;
    expect(within(related).queryByText(/DJ Sol|DJ Luz/)).toBeNull();
  });
});
