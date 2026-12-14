import "temporal-polyfill/global";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DatabaseEvent } from "../features/events/model/types";
import type { PublicEventEntities } from "../features/entities/model";
import {
  fetchApprovedEventById,
  fetchApprovedEvents,
  fetchEventGoneStatus,
  recordEventTouch,
} from "../features/events/api/eventsRepo";
import { fetchActiveMetros, fetchMetros } from "../features/metros/api/metrosRepo";
import EventDetailPage from "./EventDetailPage";
import { posthog } from "../shared/analytics/posthog";

vi.mock("../shared/analytics/posthog", () => ({ posthog: { capture: vi.fn() } }));
vi.mock("../contexts/useAuth", () => ({ useAuth: () => ({ user: null }) }));

vi.mock("../features/events/api/eventsRepo", () => ({
  fetchApprovedEventById: vi.fn(),
  fetchApprovedEvents: vi.fn(),
  fetchEventGoneStatus: vi.fn(),
  recordEventTouch: vi.fn(),
}));

vi.mock("../features/metros/api/metrosRepo", () => ({
  fetchMetros: vi.fn(),
  fetchActiveMetros: vi.fn(),
  fetchActiveLocations: vi.fn(),
}));

const event: DatabaseEvent = {
  id: "2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c",
  title: "Havana Nights",
  description: "A real event description.",
  event_type: "social",
  event_date: "2026-10-24T01:00:00Z",
  event_time: "21:00",
  location: "Grand Ballroom",
  address: "288 Green St",
  price_type: "paid",
  price_amount: 15,
  rsvp_link: "https://example.com/rsvp",
  image_url: null,
  submitter_name: null,
  submitter_email: null,
  submitter_id: null,
  status: "approved",
  source_type: "organizer",
  taxonomy_term_ids: ["salsa", "beginner"],
  taxonomy_terms: [
    { id: "salsa", name: "Salsa", slug: "salsa", category: "dance_style", status: "active" },
    {
      id: "beginner",
      name: "Beginner friendly",
      slug: "beginner-friendly",
      category: "event_attribute",
      status: "active",
    },
  ],
  updated_at: "2026-08-01T00:00:00Z",
  cancellation_reason: null,
  city: "boston",
  sublocation: null,
  created_at: "2026-08-01T00:00:00Z",
  host: "Carlos",
  recurrence: "weekly",
  gallery: ["https://example.com/photo.jpg"],
  contact_email: "host@example.com",
  contact_instagram: "@havana",
  contact_website: "https://example.com",
  venue_id: null,
};
const withinWeek: DatabaseEvent = {
  ...event,
  id: "event-2",
  title: "Within Week",
  event_date: "2026-10-26T01:00:00Z",
};

const fallback: DatabaseEvent = {
  ...event,
  id: "event-3",
  title: "Fallback Event",
  event_date: "2026-11-05T01:00:00Z",
};

const linkedEntities: PublicEventEntities = {
  venue: {
    kind: "venue",
    id: "venue-1",
    name: "Grand Ballroom",
    slug: "grand-ballroom",
    description: null,
    image_url: null,
    city: "boston",
  },
  organizer: {
    kind: "organizer",
    id: "organizer-1",
    name: "Carlos",
    slug: "carlos",
    description: null,
    image_url: null,
    city: "boston",
  },
  school: null,
  instructors: [],
  djs: [],
  schools: [],
  series: null,
  city: {
    kind: "city",
    id: "city-1",
    name: "Boston",
    slug: "boston",
    description: null,
    image_url: null,
    city: "boston",
  },
  styles: [],
};

const activeBoston = {
  slug: "boston",
  name: "Boston",
  stateRegion: "MA",
  countryCode: "US",
  latitude: null,
  longitude: null,
  upcomingEventCount: 3,
  nextEventAt: "2099-01-01T00:00:00Z",
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/events/2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c"]}>
        <Routes>
          <Route path="/events/:id" element={<EventDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("EventDetailPage", () => {
  beforeEach(() => {
    vi.mocked(recordEventTouch).mockClear();
    vi.mocked(fetchApprovedEventById).mockResolvedValue(event);
    vi.mocked(fetchApprovedEvents).mockResolvedValue([event]);
    vi.mocked(fetchMetros).mockResolvedValue([]);
    vi.mocked(fetchActiveMetros).mockResolvedValue([]);
  });
  it("builds the WhatsApp message from public event facts and its canonical link", async () => {
    renderPage();
    const link = await screen.findByRole("link", { name: /whatsapp/i });
    const message = new URL(link.getAttribute("href")!).searchParams.get("text")!;
    expect(message).toContain("Havana Nights");
    expect(message).toContain("October 23");
    expect(message).toContain("Grand Ballroom");
    expect(message).toContain(`https://www.salsasegura.com/events/${event.id}`);
  });

  it("shows known event facts together before the description", async () => {
    vi.mocked(fetchApprovedEventById).mockResolvedValue({ ...event, neighborhood: "back-bay" });
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });
    const facts = screen.getByRole("group", { name: "Event facts" });
    // The date is the chip at the head of the card: month and day.
    expect(within(facts).getByText("OCT")).toBeInTheDocument();
    expect(within(facts).getByText("23")).toBeInTheDocument();
    expect(within(facts).getByText(/Grand Ballroom/)).toBeInTheDocument();
    expect(within(facts).getByText(/288 Green St/)).toBeInTheDocument();
    expect(within(facts).getByText(/Back Bay/)).toBeInTheDocument();
    expect(within(facts).getByText(/Carlos/)).toBeInTheDocument();
    expect(within(facts).getByText("$15")).toBeInTheDocument();
    // The attribute pills stay with the title, above the card.
    expect(screen.getByText("Beginner friendly")).toBeInTheDocument();
    expect(
      facts.compareDocumentPosition(screen.getByText("A real event description.")) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("does not invent optional event facts", async () => {
    vi.mocked(fetchApprovedEventById).mockResolvedValue({
      ...event,
      location: null,
      host: null,
      price_type: null,
      price_amount: null,
      neighborhood: null,
      taxonomy_terms: [],
    });
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });
    const facts = screen.getByRole("group", { name: "Event facts" });
    expect(
      within(facts).queryByText(/Grand Ballroom|Carlos|Back Bay|Beginner|\$15/)
    ).not.toBeInTheDocument();
    expect(within(facts).queryByText(/unknown|unavailable/i)).not.toBeInTheDocument();
  });

  it("R4 artist capture route replaces the external action without changing canonical sharing", async () => {
    vi.mocked(fetchApprovedEventById).mockResolvedValue({
      ...event,
      source_type: "artist",
      artist_id: "artist",
      rsvp_enabled: true,
      rsvp_link: null,
    });
    renderPage();
    expect(await screen.findByRole("link", { name: "RSVP on Salsa Segura" })).toHaveAttribute(
      "href",
      "/events/2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c/rsvp"
    );
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://www.salsasegura.com/events/2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c"
    );
    expect(screen.queryByRole("link", { name: "RSVP" })).not.toBeInTheDocument();
  });
  it("offers the venue page when the host gave no RSVP link", async () => {
    vi.mocked(fetchApprovedEventById).mockResolvedValue({
      ...event,
      rsvp_link: null,
      public_entities: linkedEntities,
    });
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });

    expect(screen.getByRole("link", { name: "See Grand Ballroom" })).toHaveAttribute(
      "href",
      "/v/grand-ballroom"
    );
    expect(screen.getByRole("button", { name: /add to calendar/i })).toBeInTheDocument();
  });

  it.each([
    { price_type: null, price_amount: null, expected: null },
    { price_type: "paid" as const, price_amount: null, expected: null },
    { price_type: "free" as const, price_amount: null, expected: "Free" },
    { price_type: "paid" as const, price_amount: 0, expected: "$0" },
    { price_type: "paid" as const, price_amount: 15, expected: "$15" },
  ])(
    "shows pricing only when available: $price_type / $price_amount",
    async ({ expected, ...pricing }) => {
      vi.mocked(fetchApprovedEventById).mockResolvedValue({ ...event, ...pricing });
      renderPage();
      await screen.findByRole("heading", { name: "Havana Nights" });
      if (expected === null) {
        expect(document.querySelector(".event-page__strip-price")).not.toBeInTheDocument();
      } else {
        expect(screen.getByText(expected)).toBeInTheDocument();
      }
      expect(screen.queryByText("Pricing unavailable")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: /add to calendar/i })).toBeInTheDocument();
    }
  );

  it("shows only the practical facts the record carries", async () => {
    vi.mocked(fetchApprovedEventById).mockResolvedValue({
      ...event,
      dress_code: "Comfortable shoes",
      accessibility_note: "Step-free entrance",
    });
    renderPage();

    await screen.findByRole("heading", { name: "Havana Nights" });
    const facts = screen.getByLabelText("Practical details");
    expect(within(facts).getByText("Dress")).toBeInTheDocument();
    expect(within(facts).getByText("Comfortable shoes")).toBeInTheDocument();
    expect(within(facts).getByText("Accessibility")).toBeInTheDocument();
    expect(within(facts).getByText("Step-free entrance")).toBeInTheDocument();
    // Unrecorded facts get no row, never a placeholder.
    expect(within(facts).queryByText("Arriving")).not.toBeInTheDocument();
    expect(within(facts).queryByText("Age or ID")).not.toBeInTheDocument();
  });

  it("renders no practical facts block when nothing is recorded", async () => {
    renderPage();

    await screen.findByRole("heading", { name: "Havana Nights" });
    expect(screen.queryByLabelText("Practical details")).not.toBeInTheDocument();
  });

  it("publishes event-specific metadata and structured data on the canonical host", async () => {
    window.history.replaceState({}, "", "/events/2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c");
    renderPage();

    await screen.findByRole("heading", { name: "Havana Nights" });
    // The title keeps the night's own date, as the prerendered page does.
    expect(document.title).toBe("Havana Nights · Oct 23, 2026, 9:00 PM | Salsa Segura");
    // The record's own line, then the page's facts: the line alone is too short.
    expect(document.querySelector('meta[name="description"]')).toHaveAttribute(
      "content",
      "A real event description. Havana Nights on Oct 23, 2026 at Grand Ballroom. Salsa, bachata, and Latin dance on Salsa Segura."
    );
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://www.salsasegura.com/events/2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c"
    );

    const schema = document.querySelector("#event-detail-data");
    expect(schema).toBeInTheDocument();
    expect(JSON.parse(schema!.textContent!)).toMatchObject({
      "@type": "DanceEvent",
      name: "Havana Nights",
      location: { name: "Grand Ballroom" },
    });
    expect(JSON.parse(schema!.textContent!)).not.toHaveProperty("performer");
    // One graph only: a second partial DanceEvent would split the page's facts.
    const danceGraphs = [...document.querySelectorAll('script[type="application/ld+json"]')].filter(
      (node) => node.textContent?.includes('"@type":"DanceEvent"')
    );
    expect(danceGraphs).toHaveLength(1);
  });

  it("pages through every flyer on the cover and lists them all in the structured data", async () => {
    const flyers = ["https://x.test/a.jpg", "https://x.test/b.jpg", "https://x.test/c.jpg"];
    vi.mocked(fetchApprovedEventById).mockResolvedValue({
      ...event,
      image_url: flyers[0],
      image_urls: flyers,
    });
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });
    const cover = () => document.querySelector(".event-page__cover-img")!.getAttribute("src");

    expect(cover()).toBe(flyers[0]);
    expect(screen.getByText("Flyer 1 of 3")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Next flyer" }));
    expect(cover()).toBe(flyers[1]);
    await userEvent.click(screen.getByRole("button", { name: "Previous flyer" }));
    await userEvent.click(screen.getByRole("button", { name: "Previous flyer" }));
    expect(cover()).toBe(flyers[2]);

    expect(JSON.parse(document.querySelector("#event-detail-data")!.textContent!).image).toEqual(
      flyers
    );
  });

  it("keeps a single-flyer event's cover free of pager controls", async () => {
    vi.mocked(fetchApprovedEventById).mockResolvedValue({
      ...event,
      image_url: "https://x.test/a.jpg",
      image_urls: ["https://x.test/a.jpg"],
    });
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });
    expect(document.querySelector(".event-page__cover-img")).toHaveAttribute(
      "src",
      "https://x.test/a.jpg"
    );
    expect(screen.queryByRole("button", { name: "Next flyer" })).not.toBeInTheDocument();
    expect(document.querySelector(".event-page__cover")).not.toHaveAttribute("tabindex");
  });

  it("renders the v2 cover, action strip, and sidebar cards", async () => {
    renderPage();
    expect(await screen.findByRole("heading", { name: "Havana Nights" })).toBeInTheDocument();
    const coverImage = document.querySelector(".event-page__cover-img");
    expect(coverImage).toHaveAttribute(
      "src",
      expect.stringMatching(/\/images\/event-fallbacks\/.+\.svg/)
    );
    expect(coverImage).toHaveAttribute("alt", "");

    // Cover: back pill, then the facts card
    expect(screen.getByRole("link", { name: /the calendar/i })).toHaveAttribute(
      "href",
      "/calendar"
    );

    // Event facts and attendance actions
    expect(screen.getByText("$15")).toBeInTheDocument();
    expect(screen.getAllByText("288 Green St")[0]).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /rsvp/i })).toHaveAttribute(
      "href",
      "https://example.com/rsvp"
    );
    expect(screen.getByRole("button", { name: /add to calendar/i })).toBeInTheDocument();

    // Sidebar cards
    expect(screen.getByText("Hosted by")).toBeInTheDocument();
    expect(screen.getAllByText("Carlos").length).toBeGreaterThan(0);
    expect(screen.getByText("Listing source")).toBeInTheDocument();
    expect(screen.getByText("Independent verification date")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "How corrections work" })).toHaveAttribute(
      "href",
      "/help/listing-methodology#corrections-and-updates"
    );
    expect(screen.getByRole("link", { name: "Report a correction" })).toHaveAttribute(
      "href",
      "/contact"
    );
    expect(screen.getByText("Where")).toBeInTheDocument();
    expect(screen.getByText("Map preview")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /get directions/i })).toHaveAttribute(
      "href",
      expect.stringContaining("https://www.google.com/maps/search/?api=1&query=")
    );
    expect(screen.getByRole("button", { name: /instagram story/i })).toBeInTheDocument();
    expect(screen.getByText("Share this night")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy link" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Invite a friend" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "WhatsApp" })).toBeInTheDocument();
  });

  it("shows the host in the event facts card on every tab", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });

    const facts = document.querySelector(".event-page__strip");
    if (!facts) throw new Error("Expected the event facts card.");
    expect(facts).toHaveTextContent("Carlos");

    // The sidebar "Hosted by" card only renders on the About tab, so the
    // facts card is what keeps the host visible on the album tab too.
    await user.click(screen.getByRole("tab", { name: /photo album/i }));
    expect(document.querySelector(".event-page__strip")).toHaveTextContent("Carlos");
  });

  it("shows styles and tags as chips on the About tab", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });

    expect(screen.getByRole("tab", { name: /about the night/i })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(screen.getByText("Salsa")).toBeInTheDocument();
    expect(screen.getByText("Beginner friendly")).toBeInTheDocument();
    expect(screen.getByText("A real event description.")).toBeInTheDocument();
  });

  it("opens the full-size poster in a dialog and closes it with Escape", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /view poster/i }));
    expect(screen.getByRole("dialog", { name: "Event poster" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("switches to the Photo album tab and shows gallery images", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });

    await user.click(screen.getByRole("tab", { name: /photo album/i }));

    expect(screen.getByRole("img", { name: "Havana Nights gallery image 1" })).toHaveAttribute(
      "src",
      "https://example.com/photo.jpg"
    );
  });

  it("uses the existing not-found treatment when no approved event exists", async () => {
    vi.mocked(fetchApprovedEventById).mockResolvedValue(null);
    vi.mocked(fetchEventGoneStatus).mockResolvedValue(null);
    renderPage();
    expect(await screen.findByRole("heading", { name: "404" })).toBeInTheDocument();
    // The calendar is one click away, and the page says it is no longer listed.
    expect(await screen.findByText(/no longer listed/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse the calendar" })).toHaveAttribute(
      "href",
      "/calendar"
    );
  });

  it("states a verified cancellation, and never guesses when the status is unknown", async () => {
    vi.mocked(fetchApprovedEventById).mockResolvedValue(null);
    vi.mocked(fetchEventGoneStatus).mockResolvedValue("cancelled");
    const { unmount } = renderPage();
    expect(await screen.findByText(/cancelled by its host/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse the calendar" })).toHaveAttribute("href", "/calendar");
    unmount();

    vi.mocked(fetchEventGoneStatus).mockResolvedValue(null);
    renderPage();
    expect(await screen.findByText(/no longer listed/i)).toBeInTheDocument();
    expect(screen.queryByText(/cancelled by its host/i)).toBeNull();
  });

  it("renders selected same-city related event links after event detail content", async () => {
    vi.mocked(fetchApprovedEvents).mockResolvedValue([event, withinWeek, fallback]);
    renderPage();

    expect(
      await screen.findByRole("heading", { name: "More this week in Boston" })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /within week/i })).toHaveAttribute(
      "href",
      `/events/${withinWeek.id}`
    );
  });

  it("omits related-events strip when city query fails or selects no events", async () => {
    vi.mocked(fetchApprovedEvents).mockRejectedValue(new Error("offline"));
    renderPage();

    await screen.findByRole("heading", { name: "Havana Nights" });
    expect(screen.queryByRole("region", { name: /more/i })).not.toBeInTheDocument();
  });
  it("links the event to its metro landing, city page, venue page and a sibling event", async () => {
    vi.mocked(fetchActiveMetros).mockResolvedValue([activeBoston]);
    vi.mocked(fetchApprovedEventById).mockResolvedValue({
      ...event,
      public_entities: linkedEntities,
    });
    vi.mocked(fetchApprovedEvents).mockResolvedValue([event, withinWeek]);
    renderPage();

    expect(await screen.findByRole("link", { name: "All Boston events" })).toHaveAttribute(
      "href",
      "/events/boston"
    );
    expect(screen.getByRole("link", { name: "City Boston" })).toHaveAttribute(
      "href",
      "/cities/boston"
    );
    const venueLinks = screen.getAllByRole("link", { name: "Grand Ballroom" });
    expect(venueLinks.length).toBeGreaterThan(0);
    for (const anchor of venueLinks) {
      expect(anchor).toHaveAttribute("href", "/v/grand-ballroom");
    }
    expect(await screen.findByRole("link", { name: /within week/i })).toHaveAttribute(
      "href",
      "/events/event-2"
    );
  });
  it("omits metro, city and venue anchors when their targets are unpublished", async () => {
    vi.mocked(fetchActiveMetros).mockResolvedValue([]);
    vi.mocked(fetchApprovedEventById).mockResolvedValue({ ...event, public_entities: null });
    renderPage();

    await screen.findByRole("heading", { name: "Havana Nights" });
    expect(screen.queryByRole("link", { name: "Boston events" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "City Boston" })).not.toBeInTheDocument();
    expect(document.querySelector('a[href^="/v/"]')).toBeNull();
    expect(document.querySelector('a[href^="/cities/"]')).toBeNull();
  });
  it("sends PostHog view and RSVP events with event, city and organizer ids", async () => {
    const user = userEvent.setup();
    vi.mocked(posthog.capture).mockClear();
    vi.mocked(fetchApprovedEventById).mockResolvedValue({
      ...event,
      public_entities: {
        venue: null,
        organizer: {
          kind: "organizer",
          id: "org-9",
          name: "Carlos",
          slug: "carlos",
          description: null,
          image_url: null,
          city: "boston",
        },
        school: null,
        instructors: [],
        djs: [],
        schools: [],
        series: null,
        city: null,
        styles: [],
      },
    });
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });

    const ids = {
      event_id: "2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c",
      city: "boston",
      organizer_id: "org-9",
    };
    expect(posthog.capture).toHaveBeenCalledWith("event_viewed", expect.objectContaining(ids));
    await user.click(screen.getByRole("link", { name: /RSVP/ }));
    expect(posthog.capture).toHaveBeenCalledWith(
      "event_rsvp_clicked",
      expect.objectContaining({ ...ids, attendance_type: "ticket" })
    );
  });

  it("shares the selected event through the native share sheet with its tagged event URL", async () => {
    const user = userEvent.setup();
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, share });

    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });
    await user.click(screen.getByRole("button", { name: "Invite a friend" }));

    expect(share).toHaveBeenCalledWith({
      title: "Havana Nights",
      text: "Come dance with me at Havana Nights, Friday, October 23 at 9:00 PM at Grand Ballroom in Boston.",
      url: "https://www.salsasegura.com/events/2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c?utm_medium=share&utm_source=member&utm_campaign=event&utm_content=2f1d3c4b_5a69_4e8f_9b0c_1d2e3f4a5b6c",
    });
  });

  it("copies the invite when native sharing is unavailable", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, share: undefined, clipboard: { writeText } });

    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });
    await user.click(screen.getByRole("button", { name: "Invite a friend" }));

    expect(writeText).toHaveBeenCalledWith(
      "Come dance with me at Havana Nights, Friday, October 23 at 9:00 PM at Grand Ballroom in Boston.\nhttps://www.salsasegura.com/events/2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c?utm_medium=share&utm_source=member&utm_campaign=event&utm_content=2f1d3c4b_5a69_4e8f_9b0c_1d2e3f4a5b6c"
    );
    expect(screen.getByRole("status")).toHaveTextContent("Invite copied. Paste it to a friend.");
    // Copy link stays a separate, link-only action.
    expect(screen.getByRole("button", { name: "Copy link" })).toBeInTheDocument();
  });

  it("reports a failed copy without claiming success", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    vi.stubGlobal("navigator", { ...navigator, share: undefined, clipboard: { writeText } });

    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });
    await user.click(screen.getByRole("button", { name: "Invite a friend" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not copy the invite. Use Copy link instead."
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copied" })).not.toBeInTheDocument();
  });

  it("stays silent when the native share sheet is cancelled", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn();
    const share = vi.fn().mockRejectedValue(new DOMException("cancel", "AbortError"));
    vi.stubGlobal("navigator", { ...navigator, share, clipboard: { writeText } });

    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });
    await user.click(screen.getByRole("button", { name: "Invite a friend" }));

    expect(writeText).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("wraps tabs in a tablist with correct aria attributes", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });

    const tablist = screen.getByRole("tablist", { name: "Sections" });
    expect(tablist).toBeInTheDocument();

    const aboutTab = screen.getByRole("tab", { name: /about the night/i });
    const albumTab = screen.getByRole("tab", { name: /photo album/i });

    expect(aboutTab).toHaveAttribute("aria-selected", "true");
    expect(aboutTab).toHaveAttribute("aria-controls");
    expect(albumTab).toHaveAttribute("aria-selected", "false");
    expect(albumTab).toHaveAttribute("aria-controls");
    expect(aboutTab).toHaveAttribute("tabindex", "0");
    expect(albumTab).toHaveAttribute("tabindex", "-1");

    const aboutPanel = document.getElementById(aboutTab.getAttribute("aria-controls")!);
    expect(aboutPanel).toHaveAttribute("role", "tabpanel");
    expect(aboutPanel).toHaveAttribute("aria-labelledby", aboutTab.id);
  });

  it("switches tabpanel and roving tabindex on click", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });

    await user.click(screen.getByRole("tab", { name: /photo album/i }));

    const albumTab = screen.getByRole("tab", { name: /photo album/i });
    const aboutTab = screen.getByRole("tab", { name: /about the night/i });
    expect(albumTab).toHaveAttribute("aria-selected", "true");
    expect(albumTab).toHaveAttribute("tabindex", "0");
    expect(aboutTab).toHaveAttribute("aria-selected", "false");
    expect(aboutTab).toHaveAttribute("tabindex", "-1");

    const albumPanel = document.getElementById(albumTab.getAttribute("aria-controls")!);
    expect(albumPanel).toHaveAttribute("role", "tabpanel");
    expect(albumPanel).toHaveAttribute("aria-labelledby", albumTab.id);
  });

  it("navigates tabs with arrow keys", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });

    const aboutTab = screen.getByRole("tab", { name: /about the night/i });
    aboutTab.focus();
    await user.keyboard("{ArrowRight}");

    expect(screen.getByRole("tab", { name: /photo album/i })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(screen.getByRole("tab", { name: /about the night/i })).toHaveAttribute(
      "aria-selected",
      "false"
    );

    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: /about the night/i })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(screen.getByRole("tab", { name: /photo album/i })).toHaveAttribute(
      "aria-selected",
      "false"
    );
  });

  it("navigates to first tab with Home key", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });

    const albumTab = screen.getByRole("tab", { name: /photo album/i });
    await user.click(albumTab);
    expect(albumTab).toHaveAttribute("aria-selected", "true");

    albumTab.focus();
    await user.keyboard("{Home}");

    expect(screen.getByRole("tab", { name: /about the night/i })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(screen.getByRole("tab", { name: /about the night/i })).toHaveFocus();
  });

  it("navigates to last tab with End key", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });

    const aboutTab = screen.getByRole("tab", { name: /about the night/i });
    aboutTab.focus();
    await user.keyboard("{End}");

    expect(screen.getByRole("tab", { name: /photo album/i })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(screen.getByRole("tab", { name: /photo album/i })).toHaveFocus();
  });

  it("moves DOM focus to the newly active tab on arrow navigation", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });

    const aboutTab = screen.getByRole("tab", { name: /about the night/i });
    aboutTab.focus();
    await user.keyboard("{ArrowRight}");

    expect(screen.getByRole("tab", { name: /photo album/i })).toHaveFocus();
  });

  it("tracks each RSVP action without preventing external navigation", async () => {
    vi.mocked(recordEventTouch).mockClear();
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });

    expect(recordEventTouch).toHaveBeenCalledWith(
      "2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c",
      "view",
      event.city
    );

    const rsvpLink = screen.getByRole("link", { name: /RSVP/i });
    await user.click(rsvpLink);
    await user.click(rsvpLink);

    expect(recordEventTouch).toHaveBeenCalledTimes(3);
    expect(recordEventTouch).toHaveBeenNthCalledWith(
      2,
      "2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c",
      "ticket_click",
      event.city
    );
    expect(recordEventTouch).toHaveBeenNthCalledWith(
      3,
      "2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c",
      "ticket_click",
      event.city
    );
    expect(rsvpLink).toHaveAttribute("href", "https://example.com/rsvp");
  });

  it("records a share action when native sharing is dismissed", async () => {
    const user = userEvent.setup();
    const share = vi.fn().mockRejectedValue(new DOMException("Dismissed", "AbortError"));
    vi.stubGlobal("navigator", { ...navigator, share });

    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });
    await user.click(screen.getByRole("button", { name: "Invite a friend" }));

    expect(share).toHaveBeenCalledOnce();
    expect(recordEventTouch).toHaveBeenCalledWith(
      "2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c",
      "share",
      event.city
    );
  });

  it("tracks copy and destination-share actions without treating poster generation as a share", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });

    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });
    await user.click(screen.getByRole("button", { name: "Copy link" }));
    await user.click(screen.getByRole("link", { name: "WhatsApp" }));
    await user.click(screen.getByRole("button", { name: /Instagram story/i }));

    expect(recordEventTouch).toHaveBeenCalledWith(
      "2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c",
      "share",
      event.city
    );
    expect(
      vi.mocked(recordEventTouch).mock.calls.filter(([, kind]) => kind === "share")
    ).toHaveLength(2);
  });

  it("uses rsvp_click for free-event registration actions", async () => {
    vi.mocked(fetchApprovedEventById).mockResolvedValue({
      ...event,
      price_type: "free",
    });
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("heading", { name: "Havana Nights" });
    await user.click(screen.getByRole("link", { name: /RSVP/i }));

    expect(recordEventTouch).toHaveBeenCalledWith(
      "2f1d3c4b-5a69-4e8f-9b0c-1d2e3f4a5b6c",
      "rsvp_click",
      event.city
    );
  });
});
