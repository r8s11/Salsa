import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { buildEntityStructuredData } from "../../src/shared/seo/entityStructuredData.mjs";
import { buildPage, renderPage } from "./prerender-routes.mjs";
import { buildRouteTable, routeMeta } from "./public-routes.mjs";

// The source shell has the same head, #app mount and noscript markup Vite copies to dist.
const template = await readFile("index.html", "utf8");
const builtAt = new Date("2026-10-28T16:00:00Z");
const EVENT_ID = "123e4567-e89b-12d3-a456-426614174000";

// This snapshot is dated Oct 28 2026 and its event night is Oct 31, so the
// route table is asked for routes as of that build, not as of today.
const tableNow = builtAt.getTime();

const data = (overrides = {}) => ({
  loaded: true,
  builtAt,
  events: [],
  entities: [],
  metros: [],
  details: new Map(),
  ...overrides,
});
const FUTURE = "2099-01-01T00:00:00Z";
// Rows shaped like public_active_metros: a metro page exists only with events.
const METROS = [
  { slug: "boston", name: "Boston" },
  { slug: "new-york-city", name: "New York City" },
  { slug: "miami", name: "Miami" },
].map((metro) => ({ ...metro, upcoming_event_count: 3, next_event_at: FUTURE }));
const route = (path) =>
  buildRouteTable(routeMeta, [], [], METROS, tableNow).find((item) => item.path === path);
const render = (page) => renderPage(template, page, routeMeta.titleSuffix);
const appContent = (html) => html.match(/<div id="app">([\s\S]*?)<\/div>\s*<noscript>/)?.[1] ?? "";

it("prerenders a guide with its own heading and metadata", () => {
  const page = buildPage(route("/help/schools"), data());
  expect(page.title).toBe("School owners and managers");
  expect(page.description).toContain("timetable");
  expect(page.body).toContain("<h1>School owners and managers</h1>");
});

const event = {
  id: EVENT_ID,
  slug: "noche-latina",
  title: "Noche <Latina> & Friends",
  description: "Social dancing.\n\nDoors at 9 </script><script>alert(1)</script>",
  event_type: "social",
  event_date: "2026-10-31T01:00:00Z",
  location: "Havana Club",
  address: "288 Green St",
  city: "boston",
  host: "Roosevelt",
  price_type: "paid",
  price_amount: 15,
  price_currency: "USD",
  rsvp_link: "https://tickets.example.com/noche",
  image_url: "https://images.example.com/flyer.jpg",
  poster_image_url: null,
  public_entities: {
    venue: { kind: "venue", name: "Havana Club", slug: "havana-club" },
    djs: [{ kind: "dj", name: "DJ <X>", slug: "../x" }],
  },
};

describe("prerendered metro page", () => {
  it("carries the metro's own head tags and lists upcoming events as real content, once", () => {
    const html = render(
      buildPage(
        route("/events/boston"),
        data({
          events: [
            event,
            {
              ...event,
              id: "223e4567-e89b-12d3-a456-426614174000",
              slug: "old-night",
              title: "Old night",
              event_date: "2026-10-01T01:00:00Z",
            },
            {
              ...event,
              id: "323e4567-e89b-12d3-a456-426614174000",
              slug: "nyc-night",
              title: "NYC night",
              city: "new-york-city",
            },
          ],
        })
      )
    );

    expect(html).toContain("<title>Salsa &amp; Bachata Events in Boston | Salsa Segura</title>");
    expect(html).toContain(
      '<link rel="canonical" href="https://www.salsasegura.com/events/boston" />'
    );
    expect(html).toContain(
      '<meta property="og:url" content="https://www.salsasegura.com/events/boston" />'
    );
    expect(html).not.toContain('content="https://www.salsasegura.com/"');

    const app = appContent(html);
    expect(app).toContain("<h1>Salsa &amp; Bachata Events in Boston</h1>");
    expect(app).toContain('<a href="/events/noche-latina">Noche &lt;Latina&gt; &amp; Friends</a>');
    expect(app).toMatch(
      /<time datetime="2026-10-31T01:00:00Z">Fri, Oct 30, 9:00\sPM<\/time> · Havana Club/
    );
    expect(app).not.toContain("Old night");
    expect(app).not.toContain("NYC night");

    // One h1 without JavaScript: the noscript guide drops its intro but keeps navigation.
    expect(html.match(/<h1\b/g)).toHaveLength(1);
  });

  it("says so when a metro has no upcoming events, and omits listings entirely when data was not loaded", () => {
    expect(appContent(render(buildPage(route("/events/boston"), data())))).toContain(
      "No upcoming Boston events are listed right now."
    );
    const unloaded = appContent(
      render(buildPage(route("/events/boston"), data({ loaded: false })))
    );
    expect(unloaded).not.toContain("No upcoming");
    expect(unloaded).toContain("Salsa &amp; Bachata Events in Boston");
  });

  it.each([
    ["boston", "Boston", "Cambridge and Somerville"],
    ["new-york-city", "New York City", "Brooklyn and Queens are boroughs"],
  ])("includes the %s visitor steps and canonical even without a feed", (slug, name, area) => {
    const html = render(buildPage(route(`/events/${slug}`), data({ loaded: false })));
    const app = appContent(html);
    expect(app).toContain(`<h2>Visiting ${name}?</h2>`);
    expect(app).toContain(area);
    expect(app).toContain("confirm admission with the host");
    expect(app).toContain(`<a href="/calendar?city=${slug}">Open the ${name} calendar</a>`);
    expect(app).not.toContain("/itineraries/");
    expect(html).toContain(
      `<link rel="canonical" href="https://www.salsasegura.com/events/${slug}" />`
    );
  });
});

describe("prerendered event page", () => {
  const html = render(
    buildPage(
      buildRouteTable(routeMeta, [event], [], [], tableNow).find((item) => item.type === "event"),
      data()
    )
  );

  it("renders crawlable details with the event's own head, image and canonical", () => {
    // The night keeps its whole name and its date; this name has no room for the start time.
    expect(html).toContain(
      "<title>Noche &lt;Latina&gt; &amp; Friends · Oct 30, 2026 | Salsa Segura</title>"
    );
    expect(html).toContain(
      '<link rel="canonical" href="https://www.salsasegura.com/events/noche-latina" />'
    );
    expect(html).toContain(
      '<meta property="og:image" content="https://images.example.com/flyer.jpg" />'
    );
    expect(html).toContain(
      '<meta name="twitter:image" content="https://images.example.com/flyer.jpg" />'
    );
    expect(html).not.toContain("og-image.jpg");
    expect(html).toContain('og:image:width" content="1200');
    expect(html).toContain('og:image:height" content="630');
    expect(html).toContain(
      'og:image:alt" content="Flyer for Noche &lt;Latina&gt; &amp; Friends on Salsa Segura"'
    );
    expect(html).toContain(
      'twitter:image:alt" content="Flyer for Noche &lt;Latina&gt; &amp; Friends on Salsa Segura"'
    );
    const app = appContent(html);
    expect(app).toContain("<h1>Noche &lt;Latina&gt; &amp; Friends</h1>");
    expect(app).toContain('<a href="/v/havana-club">Havana Club</a>');
    expect(app).toContain("Price: $15");
    expect(app).toContain(
      '<a href="https://tickets.example.com/noche" rel="nofollow noopener noreferrer">'
    );
    // An unroutable reference (unsafe slug) is shown as text, never as a link.
    expect(app).toContain("DJs: DJ &lt;X&gt;");
    expect(app).not.toContain("../x");
  });

  it("emits Event structured data that cannot break out of its script tag", () => {
    const block = html.match(
      /<script type="application\/ld\+json" id="event-detail-data">([\s\S]*?)<\/script>/
    )?.[1];
    expect(block).toBeDefined();
    expect(block).not.toContain("</script>");
    const parsed = JSON.parse(block);
    expect(parsed).toMatchObject({
      "@type": "DanceEvent",
      name: "Noche <Latina> & Friends",
      startDate: "2026-10-31T01:00:00Z",
      url: "https://www.salsasegura.com/events/noche-latina",
      location: { name: "Havana Club", address: { streetAddress: "288 Green St" } },
      offers: { price: 15, priceCurrency: "USD" },
    });
    expect(parsed.description).toContain("</script><script>alert(1)</script>");
  });

  it("emits one DanceEvent graph and never a second partial one", () => {
    const blocks = [
      ...html.matchAll(/<script type="application\/ld\+json" id="([^"]+)">([\s\S]*?)<\/script>/g),
    ].map(([, id, body]) => ({ id, body }));
    const dance = blocks.filter(({ body }) => body.includes('"@type":"DanceEvent"'));

    expect(dance.map(({ id }) => id)).toEqual(["event-detail-data"]);
  });

  it("does not invent a location, price or link the data does not support", () => {
    const bare = {
      ...event,
      location: null,
      address: null,
      price_type: null,
      price_amount: null,
      rsvp_link: "javascript:alert(1)",
      image_url: "data:text/html,x",
      public_entities: null,
    };
    const page = render(
      buildPage(
        buildRouteTable(routeMeta, [bare], [], [], tableNow).find((item) => item.type === "event"),
        data()
      )
    );
    const json = JSON.parse(page.match(/id="event-detail-data">([\s\S]*?)<\/script>/)[1]);
    expect(json.location).toBeUndefined();
    expect(json.offers).toBeUndefined();
    expect(page).not.toContain("javascript:");
    expect(page).not.toContain("data:text/html");
    expect(page).toContain("og-image.jpg");
  });

  it("fails the build rather than render an event without a usable date", () => {
    expect(() =>
      buildPage(
        {
          type: "event",
          path: `/events/${EVENT_ID}`,
          event: { ...event, event_date: "not a date" },
        },
        data()
      )
    ).toThrow(/invalid event_date/);
  });

  it("links the city calendar and the next approved event only when they are published", () => {
    const next = {
      ...event,
      id: "223e4567-e89b-12d3-a456-426614174000",
      slug: "next-night",
      title: "Next Night",
      event_date: "2099-01-02T01:00:00Z",
    };
    const eventRoute = buildRouteTable(routeMeta, [event, next], [], [], tableNow).find(
      (item) => item.type === "event" && item.path === "/events/noche-latina"
    );

    const linked = appContent(
      render(buildPage(eventRoute, data({ events: [event, next], metros: METROS })))
    );
    expect(linked).toContain('<a href="/events/boston">Boston events</a>');
    expect(linked).toContain('<a href="/events/next-night">Next Night</a>');

    // No active metro for the city: no anchor to an unindexed landing page.
    const withoutMetro = appContent(render(buildPage(eventRoute, data({ events: [event, next] }))));
    expect(withoutMetro).not.toContain("Boston events");

    // Nothing later in the city: no anchor pretending there is a next event.
    const alone = appContent(
      render(buildPage(eventRoute, data({ events: [event], metros: METROS })))
    );
    expect(alone).not.toContain('<a href="/events/next-night">');
  });
});

describe("prerendered entity page", () => {
  const entity = {
    kind: "venue",
    id: "v1",
    name: "Havana & Co",
    slug: "havana-co",
    description: "Salsa <room>",
    image_url: null,
    city: "boston",
    state_region: "MA",
    website: "https://havana.example.com",
  };
  const detail = {
    entity,
    upcoming: [
      {
        id: EVENT_ID,
        slug: "noche-latina",
        title: "Noche",
        event_date: "2026-10-31T01:00:00Z",
        city: "boston",
        location: "Havana Club",
      },
    ],
    past: [],
    related: [
      { kind: "organizer", name: "Boston Salsa", slug: "boston-salsa" },
      { kind: "organizer", name: "Bad", slug: "Bad Slug" },
    ],
  };
  const page = buildPage(
    { type: "entity", path: "/v/havana-co", entity },
    data({ details: new Map([["/v/havana-co", detail]]) })
  );
  const html = render(page);

  it("uses the entity's name and description for the head and lists its events and routable relations", () => {
    // The listing carries its kind and place, so equal names in two cities differ.
    expect(html).toContain("<title>Havana &amp; Co · Venue in Boston, MA | Salsa Segura</title>");
    // A short own line is followed by the listing's own name and place.
    expect(html).toContain(
      '<meta name="description" content="Salsa &lt;room&gt;. Havana &amp; Co in Boston, MA. Upcoming salsa and bachata events and profile details on Salsa Segura." />'
    );
    expect(html).toContain(
      '<link rel="canonical" href="https://www.salsasegura.com/v/havana-co" />'
    );
    const app = appContent(html);
    expect(app).toContain("Venue · boston, MA");
    expect(app).toContain(
      '<a href="https://havana.example.com/" rel="noopener noreferrer">Website</a>'
    );
    expect(app).toContain('<a href="/events/noche-latina">Noche</a>');
    expect(app).toContain('<a href="/o/boston-salsa">Boston Salsa</a>');
    expect(app).not.toContain("Bad Slug");
  });
});

describe("entity structured data", () => {
  const profiles = [
    ["venue", "/v", "PerformingArtsTheater"],
    ["school", "/s", "EducationalOrganization"],
    ["instructor", "/i", "Person"],
    ["dj", "/dj", "Person"],
    ["artist", "/a", "Person"],
  ];

  it.each(profiles)("renders one public graph for %s", (kind, prefix, type) => {
    const entity = {
      kind,
      id: "e1",
      slug: "dance",
      name: "Dance </script> & friends",
      city: "Boston",
      metro_slug: "boston",
      description: null,
    };
    const detail = {
      entity,
      upcoming: [
        {
          id: EVENT_ID,
          slug: "next-night",
          title: "Next night",
          event_date: FUTURE,
          location: "Hall",
        },
        { id: EVENT_ID, slug: "old-night", title: "Old night", event_date: "2000-01-01T00:00:00Z" },
        {
          id: EVENT_ID,
          slug: "private-night",
          title: "Private",
          event_date: FUTURE,
          status: "pending",
        },
      ],
      past: [],
      related: [],
    };
    const path = `${prefix}/dance`;
    const html = render(
      buildPage({ type: "entity", path, entity }, data({ details: new Map([[path, detail]]) }))
    );
    const blocks = [
      ...html.matchAll(
        /<script type="application\/ld\+json" id="entity-profile-data">([\s\S]*?)<\/script>/g
      ),
    ];
    expect(blocks).toHaveLength(1);
    expect(blocks[0][1]).not.toContain("</script>");
    const graph = JSON.parse(blocks[0][1]);
    expect(graph).toMatchObject({
      "@type": type,
      name: entity.name,
      url: `https://www.salsasegura.com${path}`,
    });
    expect(JSON.stringify(graph)).toContain("Boston");
    expect(JSON.stringify(graph)).toContain("https://www.salsasegura.com/events/boston");
    expect(JSON.stringify(graph)).toContain("next-night");
    expect(JSON.stringify(graph)).not.toContain("old-night");
    expect(JSON.stringify(graph)).not.toContain("private-night");
    expect(graph.address.addressLocality).toBe("Boston");
    expect(graph.address).not.toHaveProperty("streetAddress");
    expect(graph.telephone).toBeUndefined();
    expect(graph.openingHours).toBeUndefined();
    expect(graph.priceRange).toBeUndefined();
  });

  it("keeps public DJ facts while omitting unsafe URLs and unknown location", () => {
    const entity = {
      kind: "dj",
      id: "d1",
      slug: "dj-name",
      name: "Original",
      city: null,
      website: "javascript:alert(1)",
      instagram: "https://instagram.com/dj",
      image_url: "data:text/html,x",
    };
    const detail = {
      entity,
      upcoming: [],
      past: [],
      related: [],
      dj_profile: {
        display_name: "DJ Name",
        tagline: "Music",
        cover_image_url: "https://example.com/photo.jpg",
        social_links: { unsafe: "javascript:alert(1)", safe: "https://example.com/music" },
      },
    };
    const path = "/dj/dj-name";
    const html = render(
      buildPage({ type: "entity", path, entity }, data({ details: new Map([[path, detail]]) }))
    );
    const graph = JSON.parse(html.match(/id="entity-profile-data">([\s\S]*?)<\/script>/)[1]);
    expect(graph).toMatchObject({
      "@type": "Person",
      name: "DJ Name",
      alternateName: "Original",
      jobTitle: "DJ",
      image: "https://example.com/photo.jpg",
      description: "Music",
      sameAs: ["https://instagram.com/dj", "https://example.com/music"],
    });
    expect(graph.address).toBeUndefined();
    expect(graph.homeLocation).toBeUndefined();
    expect(JSON.stringify(graph)).not.toContain("javascript:");
  });
});

it("drops the graph when the configured canonical origin is malformed", () => {
  expect(
    buildEntityStructuredData(
      {
        entity: { kind: "school", slug: "school", name: "School" },
        upcoming: [],
        past: [],
        related: [],
      },
      "not a url"
    )
  ).toBeNull();
});

describe("stable routes", () => {
  it("carries noindex onto routes that must not rank", () => {
    const html = render(buildPage(route("/submit"), data({ loaded: false })));
    expect(html).toContain('<meta name="robots" content="noindex, follow" />');
  });

  it("prerenders a directory as a list of links to its entities", () => {
    const html = render(
      buildPage(
        route("/venues"),
        data({
          entities: [
            { kind: "venue", name: "B Hall", slug: "b-hall", city: "new-york-city" },
            { kind: "venue", name: "A Hall", slug: "a-hall", city: "boston" },
            { kind: "school", name: "Not a venue", slug: "school" },
          ],
        })
      )
    );
    const app = appContent(html);
    expect(app.indexOf("A Hall")).toBeGreaterThan(-1);
    expect(app.indexOf("A Hall")).toBeLessThan(app.indexOf("B Hall"));
    expect(app).toContain('<a href="/v/a-hall">A Hall</a> · boston');
    expect(app).not.toContain("Not a venue");
  });
});

describe("route table", () => {
  it("keeps a metro without approved upcoming events out of the build", () => {
    const table = buildRouteTable(routeMeta, [], [], [METROS[0]], tableNow);
    expect(table.find((item) => item.path === "/events/boston")?.type).toBe("metro");
    expect(table.some((item) => item.path === "/events/miami")).toBe(false);
  });

  it("lets a stable route win over an event slug and never routes unsafe slugs", () => {
    const table = buildRouteTable(
      routeMeta,
      [
        { ...event, slug: "boston" },
        { ...event, id: "423e4567-e89b-12d3-a456-426614174000", slug: "Bad Slug" },
      ],
      [{ kind: "venue", name: "x", slug: "../etc" }],
      METROS,
      tableNow
    );
    expect(table.find((item) => item.path === "/events/boston").type).toBe("metro");
    expect(table.some((item) => item.path.includes(".."))).toBe(false);
    expect(table.some((item) => item.path === "/events/423e4567-e89b-12d3-a456-426614174000")).toBe(
      true
    );
  });
});

describe("prerendered classes near me page", () => {
  const classEvent = { ...event, id: "423e4567-e89b-12d3-a456-426614174000", slug: "beginner-salsa", title: "Beginner Salsa", event_type: "class", event_types: ["class"], event_date: FUTURE };
  const social = { ...event, id: "523e4567-e89b-12d3-a456-426614174000", slug: "salsa-social", title: "Salsa Social", event_type: "social", event_types: ["social"], event_date: FUTURE };
  const classesRoute = (events) =>
    buildRouteTable(routeMeta, events, [], METROS, tableNow).find((item) => item.path === "/events/boston/classes");

  it("lists only classes and workshops with their venue", () => {
    const html = render(
      buildPage(classesRoute([classEvent, social, { ...classEvent, id: "623e4567-e89b-12d3-a456-426614174000", slug: "workshop", title: "Bachata Workshop", event_type: "workshop", event_types: ["workshop"] }]), data({ events: [classEvent, social, { ...classEvent, id: "623e4567-e89b-12d3-a456-426614174000", slug: "workshop", title: "Bachata Workshop", event_type: "workshop", event_types: ["workshop"] }] }))
    );
    const content = appContent(html);
    expect(html).toContain("<title>Salsa &amp; Bachata Classes in Boston | Salsa Segura</title>");
    expect(content).toContain("Beginner Salsa");
    expect(content).toContain("Bachata Workshop");
    expect(content).toContain("Havana Club");
    expect(content).not.toContain("Salsa Social");
  });

  it("has no route, and so no indexable page, for a metro without classes", () => {
    expect(classesRoute([social])).toBeUndefined();
    expect(buildRouteTable(routeMeta, [], [], METROS, tableNow).some((item) => item.path === "/events/boston/classes")).toBe(false);
  });
});
