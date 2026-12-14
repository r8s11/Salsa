import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { EntityDirectorySections } from "./EntityDirectorySections";
import { EntityDirectoryResults } from "./EntityDirectoryResults";
import type { EntityDirectory } from "../../hooks/useEntityDirectory";
import { fetchEntityDirectory } from "../../api/entitiesRepo";
import type { PublicEntityKind, PublicEntityRef } from "../../model";

vi.mock("../../api/entitiesRepo", () => ({ fetchEntityDirectory: vi.fn(), fetchInstructorTrustLabels: vi.fn(async () => []) }));
vi.mock("../../../metros/hooks/useMetros", () => ({ useMetros: () => ({ metros: [{ slug: "boston", name: "Boston" }], loading: false, error: null }) }));
vi.mock("../../../workspaces/hooks/useDanceStyleOptions", () => ({ useDanceStyleOptions: () => ({ data: [{ id: "s1", name: "Salsa", slug: "salsa" }] }) }));
vi.mock("../../../../contexts/useAuth", () => ({ useAuth: () => ({ user: null, loading: false }) }));

const ref = (kind: PublicEntityKind, name: string, id: string): PublicEntityRef => ({
  kind, id, name, slug: id, description: null, image_url: null, city: "boston",
});

// The results read trust labels through the query client, so every render needs one.
const renderResults = (directory: EntityDirectory, resultLabel = "results", path = "/") => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}><EntityDirectoryResults label="Results" resultLabel={resultLabel} directory={directory} /></MemoryRouter>
  </QueryClientProvider>,
);

const renderSections = (onSeeAll = vi.fn()) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>
      <EntityDirectorySections label="Discover" search={{ query: "abc", city: "" }} onSeeAll={onSeeAll} />
    </MemoryRouter>
  </QueryClientProvider>,
);

describe("all-kinds directory search", () => {
  it("sections each kind, places first, so same-name listings and busy kinds stay apart", async () => {
    const events = Array.from({ length: 7 }, (_, index) => ({ ...ref("event", "ABC Studio Social", `e${index}`), event_date: `2026-12-0${index + 1}T20:00:00Z` }));
    vi.mocked(fetchEntityDirectory).mockImplementation(async ({ kind }) => ({
      event: events,
      organizer: [ref("organizer", "ABC Studio", "o1")],
      school: [ref("school", "ABC Studio", "s1")],
      venue: [ref("venue", "ABC Studio", "v1")],
    } as Partial<Record<PublicEntityKind, PublicEntityRef[]>>)[kind!] ?? []);
    const onSeeAll = vi.fn();
    renderSections(onSeeAll);

    expect((await screen.findAllByRole("heading", { level: 2 })).map((heading) => heading.textContent))
      .toEqual(["Schools", "Venues", "Organizers", "Events"]);
    expect(within(screen.getByRole("region", { name: "Venues" })).getByRole("link")).toHaveAttribute("href", "/v/v1");
    const eventSection = screen.getByRole("region", { name: "Events" });
    expect(within(eventSection).getAllByRole("link")).toHaveLength(6);
    expect(within(eventSection).getByText("Tue, Dec 1")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Venues" })).queryByRole("button")).not.toBeInTheDocument();
    within(eventSection).getByRole("button", { name: "See all events" }).click();
    expect(onSeeAll).toHaveBeenCalledWith("event");
  });
});

describe("typed directory results", () => {
  it("leaves out the kind label every card would repeat", () => {
    const directory = {
      search: { query: "", city: "boston", kind: "venue" }, entities: [ref("venue", "Gold Room", "v1"), ref("venue", "Club Azul", "v2")],
      isPending: false, error: null, offset: 0, pageSize: 24, retry: vi.fn(), setOffset: vi.fn(),
    } as unknown as EntityDirectory;
    renderResults(directory, "venues");
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Gold Roomboston", "Club Azulboston"]);
  });

  it("announces only a settled range, never the card text or the whole region", () => {
    const directory = {
      search: { query: "", city: "boston", kind: "venue" }, entities: [ref("venue", "Gold Room", "v1"), ref("venue", "Club Azul", "v2")],
      isPending: false, error: null, offset: 24, pageSize: 24, retry: vi.fn(), setOffset: vi.fn(),
    } as unknown as EntityDirectory;
    renderResults(directory, "venues");
    expect(screen.getByRole("region", { name: "Results" })).not.toHaveAttribute("aria-live");
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Showing 25–26");
    expect(status.textContent).not.toMatch(/Gold Room|Club Azul/);
  });
});

describe("directory pagination links", () => {
  const page = (offset: number, count: number) => ({
    search: { query: "", city: "boston", kind: "venue" },
    entities: Array.from({ length: count }, (_, index) => ref("venue", `Room ${index}`, `v${offset + index}`)),
    isPending: false, error: null, offset, pageSize: 24, retry: vi.fn(), setOffset: vi.fn(),
  }) as unknown as EntityDirectory;

  it("first page: Next is a link, Previous is not a link", () => {
    renderResults(page(0, 24), "venues", "/venues?city=boston");
    expect(screen.queryByRole("link", { name: "Previous" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute("href", "/venues?city=boston&from=24");
    expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute("rel", "next");
  });

  it("middle page: both are real links that keep the filters", () => {
    renderResults(page(24, 24), "venues", "/venues?city=boston&from=24");
    expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute("href", "/venues?city=boston");
    expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute("rel", "prev");
    expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute("href", "/venues?city=boston&from=48");
  });

  it("last page: Previous is a link, Next is not", () => {
    renderResults(page(48, 7), "venues", "/venues?city=boston&from=48");
    expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute("href", "/venues?city=boston&from=24");
    expect(screen.queryByRole("link", { name: "Next" })).not.toBeInTheDocument();
  });

  it("empty results: no pager and no invented links", () => {
    renderResults(page(0, 0), "venues");
    expect(screen.queryByRole("navigation", { name: "Directory pages" })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("No venues found.");
  });
});

describe("instructor lesson-fit results", () => {
  const instructors = (overrides: Partial<EntityDirectory>) => ({
    search: { query: "", city: "boston", kind: "instructor", teaching: { audience: "private", level: "beginner", style: "salsa" } },
    entities: [], isPending: false, error: null, offset: 0, pageSize: 24, retry: vi.fn(), setOffset: vi.fn(), removeCriterion: vi.fn(),
    ...overrides,
  }) as unknown as EntityDirectory;

  it("names every active choice on no match and removes only the one asked for", () => {
    const directory = instructors({});
    renderResults(directory, "instructors");
    expect(screen.getByRole("status")).toHaveTextContent("No instructors found.");
    const choices = screen.getByRole("list", { name: "Your choices" });
    expect(within(choices).getAllByRole("listitem").map((item) => item.firstChild?.textContent))
      .toEqual(["City: Boston", "Type: Instructor", "Style: Salsa", "Level: Beginner", "Private"]);
    within(choices).getByRole("button", { name: "Remove City: Boston" }).click();
    expect(directory.removeCriterion).toHaveBeenCalledTimes(1);
    expect(directory.removeCriterion).toHaveBeenCalledWith("city");
  });

  it("treats a failed lookup as an error, never as no matches", () => {
    renderResults(instructors({ error: new Error("boom") }), "instructors");
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn’t load these instructors.");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(screen.queryByRole("list", { name: "Your choices" })).not.toBeInTheDocument();
  });

  it("links each match to its existing profile", () => {
    renderResults(instructors({ entities: [ref("instructor", "Ana Rivera", "ana-rivera")] }), "instructors");
    expect(screen.getByRole("link", { name: /Ana Rivera/ })).toHaveAttribute("href", "/i/ana-rivera");
  });
});
