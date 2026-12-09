import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { SchoolProfile } from "./SchoolProfile";
import { VenueProfile } from "./VenueProfile";
import type { EntityDetail, EventSummary, PublicEntityRef } from "../../model";
import { fetchEntityRoster } from "../../api/entitiesRepo";

vi.mock("../../../metros/hooks/useMetros", () => ({
  useMetros: () => ({ metros: [{ slug: "boston", name: "Boston" }] }),
}));
vi.mock("../../../../contexts/useAuth", () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock("../../../../lib/supabase", () => ({ supabase: { rpc: async () => ({ data: [], error: null }) } }));
vi.mock("../../../workspaces/components/public/EntityClaimControl", () => ({ EntityClaimControl: () => null }));
vi.mock("../../../workspaces/components/public/SchoolOfferingsSection", () => ({ SchoolOfferingsSection: () => null }));
vi.mock("../../api/entitiesRepo", () => ({
  fetchVenueResidentDjs: async () => [],
  fetchEntityRoster: vi.fn(async () => []),
}));

const style: PublicEntityRef = {
  kind: "style",
  id: "st1",
  name: "Salsa On2",
  slug: "on2",
  description: null,
  image_url: null,
  city: null,
  category: "dance_style",
};
const teacher: PublicEntityRef = {
  kind: "instructor",
  id: "i1",
  name: "Ana Rivera",
  slug: "ana-rivera",
  description: null,
  image_url: null,
  city: null,
};

function night(id: string, date: string): EventSummary {
  return { id, slug: `night-${id}`, title: `Night ${id}`, event_date: date, city: "boston", location: "The Hall", image_url: null };
}

function renderPage(detail: EntityDetail) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        {detail.entity.kind === "school" ? <SchoolProfile detail={detail} /> : <VenueProfile detail={detail} />}
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const school: EntityDetail = {
  entity: {
    kind: "school",
    id: "s1",
    name: "Ritmo Academy",
    slug: "ritmo-academy",
    description: "On2 from the ground up.",
    image_url: null,
    city: "boston",
    state_region: "MA",
    address: "1 Main St",
  },
  upcoming: [night("a", "2026-12-10T23:00:00Z")],
  past: [night("b", "2026-11-01T23:00:00Z")],
  related: [style, teacher],
};

it("gives schools the shared profile header, chips and one avatar", () => {
  const { container } = renderPage(school);
  expect(screen.getByRole("heading", { level: 1, name: "Ritmo Academy" })).toBeInTheDocument();
  expect(container.querySelector(".pf-hero")).not.toBeNull();
  // One frame: nothing renders the legacy profile__ classes any more.
  expect(container.querySelector('[class*="profile__"]')).toBeNull();
  expect(container.querySelector(".pf-hero__avatar-empty")).toHaveTextContent("RA");
  expect(screen.getByRole("link", { name: "Salsa On2" })).toHaveAttribute("href", "/styles/on2");
  expect(screen.getByRole("link", { name: /Ana Rivera/ })).toHaveAttribute("href", "/i/ana-rivera");
  expect(screen.getByRole("list", { name: "Dance styles taught" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Night a" })).toHaveAttribute("href", "/events/night-a");
});

it("lists a confirmed appointment apart from event co-appearance", async () => {
  const guestTeacher: PublicEntityRef = { ...teacher, id: "i2", name: "Beto Cruz", slug: "beto-cruz" };
  vi.mocked(fetchEntityRoster).mockResolvedValueOnce([teacher]);
  renderPage({ ...school, related: [style, teacher, guestTeacher] });

  const confirmedList = await screen.findByRole("heading", { name: "Instructors at this school" });
  expect(confirmedList).toBeInTheDocument();
  expect(screen.getByText(/Confirmed current teaching appointments/)).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Seen at this school's events" })).toBeInTheDocument();
  expect(screen.getByText(/not a confirmed current appointment/)).toBeInTheDocument();
  // The confirmed instructor appears once, in the confirmed roster.
  expect(screen.getAllByRole("link", { name: /Ana Rivera/ })).toHaveLength(1);
  expect(screen.getByRole("link", { name: /Beto Cruz/ })).toHaveAttribute("href", "/i/beto-cruz");
});

it("keeps the venue's access note and related chips inside the same frame", () => {
  renderPage({
    entity: {
      kind: "venue",
      id: "v1",
      name: "The Hall",
      slug: "the-hall",
      description: "A room for dancing.",
      image_url: null,
      city: "boston",
      origin: "flyer",
    },
    upcoming: [],
    past: [],
    related: [style],
    venue_visit_access_note: "Step-free entry.",
  });
  expect(screen.getByRole("heading", { level: 1, name: "The Hall" })).toBeInTheDocument();
  expect(screen.getByText("Step-free entry.")).toBeInTheDocument();
  expect(screen.getByText("No upcoming nights")).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 2, name: "Listed alongside" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Salsa On2" })).toHaveAttribute("href", "/styles/on2");
  expect(screen.getByText(/Added from an event flyer/)).toBeInTheDocument();
});
