import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { DatabaseEvent } from "../../events/model/types";
import HostDashboard from "./HostDashboard";
import RequireOrganizer from "../../auth/components/RequireOrganizer";
import { useMyEntityMemberships } from "../../workspaces/hooks/useMyEntityMemberships";
import type { EntityMembership } from "../../workspaces/model";

const { useAuth } = vi.hoisted(() => ({ useAuth: vi.fn() }));
const { useMySubmissions } = vi.hoisted(() => ({ useMySubmissions: vi.fn() }));
const { useMyOrganizers } = vi.hoisted(() => ({ useMyOrganizers: vi.fn() }));
const { useMyMemberConnections, useSetMemberConnection, useMyGallery, useSaveGallery } =
  vi.hoisted(() => ({
    useMyMemberConnections: vi.fn(),
    useSetMemberConnection: vi.fn(),
    useMyGallery: vi.fn(),
    useSaveGallery: vi.fn(),
  }));

vi.mock("../../../contexts/useAuth", () => ({ useAuth }));
const { useMyOrganizerEvents } = vi.hoisted(() => ({ useMyOrganizerEvents: vi.fn() }));

vi.mock("../../account/hooks/useMySubmissions", () => ({ useMySubmissions }));
vi.mock("../hooks/useMyOrganizers", () => ({ useMyOrganizers }));
vi.mock("../hooks/useMyOrganizerEvents", () => ({ useMyOrganizerEvents }));
vi.mock("../../workspaces/hooks/useMyEntityMemberships", () => ({
  useMyEntityMemberships: vi.fn(),
}));
vi.mock("../../workspaces/hooks/useMemberConnections", () => ({
  useMyMemberConnections,
  useSetMemberConnection,
  useMyGallery,
  useSaveGallery,
}));

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

const baseEvent: DatabaseEvent = {
  id: "base",
  title: "Base Event",
  description: null,
  event_type: "social",
  event_date: daysFromNow(10),
  event_time: "20:00",
  location: "Havana Club",
  address: null,
  price_type: "free",
  price_amount: null,
  rsvp_link: null,
  image_url: null,
  submitter_name: null,
  submitter_email: null,
  submitter_id: "user-1",
  status: "approved",
  source_type: "user_submission",
  taxonomy_term_ids: [],
  taxonomy_terms: [],
  updated_at: "2026-08-01T00:00:00Z",
  cancellation_reason: null,
  city: "boston",
  sublocation: null,
  created_at: "2026-08-01T00:00:00Z",
  host: null,
  recurrence: null,
  gallery: null,
  contact_email: null,
  contact_instagram: null,
  contact_website: null,
  venue_id: null,
};

const nextApproved: DatabaseEvent = {
  ...baseEvent,
  id: "next-approved",
  title: "Rooftop Social",
  event_date: daysFromNow(3),
};
const laterPending: DatabaseEvent = {
  ...baseEvent,
  id: "later-pending",
  title: "Mambo Workshop",
  status: "pending",
  event_date: daysFromNow(20),
};
const pastApproved: DatabaseEvent = {
  ...baseEvent,
  id: "past-approved",
  title: "Old Social",
  event_date: daysFromNow(-9),
};

function mockOwnerEvents(overrides: Record<string, unknown> = {}) {
  vi.mocked(useMySubmissions).mockReturnValue({
    submissions: [laterPending],
    approvedEvents: [nextApproved, pastApproved],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    ...overrides,
  });
}

function mockMyOrganizers(overrides: Record<string, unknown> = {}) {
  vi.mocked(useMyOrganizers).mockReturnValue({
    data: [],
    isLoading: false,
    ...overrides,
  });
}

function mockEntityMemberships(data: EntityMembership[]) {
  vi.mocked(useMyEntityMemberships).mockReturnValue({
    data,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useMyEntityMemberships>);
}

function mockConnections(data: { kind: string; id: string }[] = []) {
  vi.mocked(useMyMemberConnections).mockReturnValue({
    data,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useMyMemberConnections>);
  vi.mocked(useSetMemberConnection).mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
    error: null,
  } as unknown as ReturnType<typeof useSetMemberConnection>);
  vi.mocked(useMyGallery).mockReturnValue({
    data: [],
    isLoading: false,
    isError: false,
  } as unknown as ReturnType<typeof useMyGallery>);
  vi.mocked(useSaveGallery).mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useSaveGallery>);
}

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={["/host"]}>
      <HostDashboard />
    </MemoryRouter>
  );
}

describe("HostDashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });

    vi.mocked(useAuth).mockReturnValue({ user: { id: "user-1" }, role: "organizer" });
    mockOwnerEvents();
    mockMyOrganizers();
    mockEntityMemberships([]);
    mockConnections();
  });

  it("sets a Los Angeles post-midnight event into the previous dance night", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-04T08:00:00Z") });
    try {
      mockOwnerEvents({ submissions: [], approvedEvents: [{
        ...nextApproved, city: "los-angeles", event_date: "2026-12-04T08:30:00Z",
      }] });
      renderDashboard();
      const entry = week().getByText("Rooftop Social");
      expect(entry.closest(".desk__division")).toHaveTextContent("Dec 3");
      expect(entry.closest("li")).toHaveTextContent(/12:30\sAM/);
    } finally {
      vi.useRealTimers();
    }
  });

  function entries() {
    return within(screen.getByRole("region", { name: "Your entries" }));
  }

  function week() {
    return within(screen.getByRole("region", { name: "Set for the week" }));
  }

  /** The standing rule states each count as "<figure> <label>". */
  function countFigure(label: RegExp): string {
    const node = screen.getByText(label).closest(".desk__count") as HTMLElement;
    return within(node).getByText(/^\d+$/).textContent ?? "";
  }

  it("lists every owned entry with its state in the margin", async () => {
    renderDashboard();

    expect(await entries().findByText("Rooftop Social")).toBeInTheDocument();
    expect(entries().getByText("Mambo Workshop")).toBeInTheDocument();
    expect(entries().getByText("Old Social")).toBeInTheDocument();
  });

  it("marks a pending entry as awaiting decision and an approved one as published", async () => {
    renderDashboard();

    await entries().findByText("Rooftop Social");
    expect(entries().getAllByRole("img", { name: "Awaiting decision" })).toHaveLength(1);
    expect(entries().getAllByRole("img", { name: "Published" })).toHaveLength(2);
  });

  it("states only the counts that represent work", async () => {
    renderDashboard();

    await entries().findByText("Rooftop Social");
    expect(countFigure(/awaiting review/)).toBe("1");
    expect(countFigure(/drafts?/)).toBe("0");
    expect(countFigure(/nights? ahead/)).toBe("2");
  });

  it("keeps a rejected entry listed and struck rather than hiding it", async () => {
    mockOwnerEvents({
      submissions: [{ ...laterPending, id: "rejected-1", status: "rejected" }],
      approvedEvents: [nextApproved],
    });
    renderDashboard();

    expect(await entries().findByRole("img", { name: "Rejected" })).toBeInTheDocument();
    // A rejected entry is not set into the week.
    expect(week().queryByText("Mambo Workshop")).not.toBeInTheDocument();
  });

  it("links every entry title to its Host detail page", async () => {
    renderDashboard();

    expect(await entries().findByRole("link", { name: "Rooftop Social" })).toHaveAttribute(
      "href",
      "/host/events/next-approved"
    );
    expect(entries().getByRole("link", { name: "Mambo Workshop" })).toHaveAttribute(
      "href",
      "/host/events/later-pending"
    );
  });

  it("sets an entry inside the week onto its own night", async () => {
    renderDashboard();

    expect(await week().findByText("Rooftop Social")).toBeInTheDocument();
    // 20 days out, past the seven divisions.
    expect(week().queryByText("Mambo Workshop")).not.toBeInTheDocument();
  });

  it("invites a first submission when nothing is scheduled", async () => {
    mockOwnerEvents({ submissions: [], approvedEvents: [] });
    renderDashboard();

    expect(await screen.findByText(/No entries yet/)).toBeInTheDocument();
  });

  it("offers submitting an event", async () => {
    renderDashboard();

    expect(await screen.findByRole("link", { name: "Submit an event" })).toHaveAttribute(
      "href",
      "/submit"
    );
  });

  it("surfaces a load failure instead of empty metrics", async () => {
    mockOwnerEvents({ submissions: [], approvedEvents: [], error: "Network error" });
    renderDashboard();

    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't load your events.");
  });

  it("merges organizer-owned canonical events and dedupes by id", async () => {
    const organizerEvent = {
      ...nextApproved,
      id: "organizer-draft",
      title: "Organizer Draft",
      status: "draft" as const,
      submitter_id: "another-user",
    };
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [organizerEvent, nextApproved],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    renderDashboard();

    expect(await entries().findByRole("link", { name: "Organizer Draft" })).toBeInTheDocument();
    expect(entries().getAllByText("Rooftop Social")).toHaveLength(1);
    expect(countFigure(/drafts?/)).toBe("1");
  });

  it("surfaces organizer load failures and retries the organizer query", async () => {
    const organizerRefetch = vi.fn();
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [],
      isLoading: false,
      error: "Organizer query failed",
      refetch: organizerRefetch,
    });
    renderDashboard();

    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't load your events.");
    within(screen.getByRole("alert")).getByRole("button", { name: "Try again" }).click();
    expect(organizerRefetch).toHaveBeenCalledTimes(1);
  });
});

describe("HostDashboard organizer access foundation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({ user: { id: "user-1" }, role: "organizer" });
    mockOwnerEvents();
    mockEntityMemberships([]);
    mockConnections();
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it("lists the signed-in user's active organizer memberships", async () => {
    mockMyOrganizers({
      data: [
        {
          organizerId: "org-1",
          organizerName: "Havana Club",
          organizerSlug: "havana-club",
          organizerStatus: "active",
          memberRole: "owner",
        },
      ],
    });
    renderDashboard();

    expect(await screen.findByText("Your organizers")).toBeInTheDocument();
    const organizerSection = screen.getByRole("region", { name: "Your organizers" });
    const organizerCard = within(organizerSection).getByText("Havana Club").closest("li");
    expect(organizerCard).not.toBeNull();
    expect(organizerCard).toHaveTextContent("Havana Club");
    expect(organizerCard).toHaveTextContent("Owner");
    expect(screen.getByRole("link", { name: "Choose the right event workflow" })).toHaveAttribute(
      "href", "/help/organizers#choose-the-right-event-workflow"
    );
  });

  it("shows the access-request state for signed-in users without memberships", async () => {
    mockMyOrganizers();
    renderDashboard();

    expect(await screen.findByText(/No organizer access yet/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "How to get organizer access" })).toHaveAttribute(
      "href", "/help/organizers#get-organizer-access"
    );
  });

  it("points platform roles at Admin instead of the request flow", async () => {
    vi.mocked(useAuth).mockReturnValue({ user: { id: "admin-1" }, role: "admin", isAdmin: true });
    mockMyOrganizers();
    renderDashboard();

    expect(await screen.findByText(/Platform tools live in/)).toBeInTheDocument();
  });
});

describe("RequireOrganizer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockOwnerEvents();
    mockMyOrganizers();
    mockEntityMemberships([]);
    mockConnections();
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  function renderGuardedHost() {
    return render(
      <MemoryRouter initialEntries={["/host"]}>
        <Routes>
          <Route
            path="/host"
            element={
              <RequireOrganizer>
                <HostDashboard />
              </RequireOrganizer>
            }
          />
          <Route path="/" element={<div>Public home</div>} />
          <Route path="/signin" element={<div>Sign in</div>} />
        </Routes>
      </MemoryRouter>
    );
  }

  it("admits the organizer role that Host represents", async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { id: "user-1" },
      loading: false,
      isOrganizer: true,
    });
    renderGuardedHost();

    expect(await screen.findByRole("region", { name: "Your entries" })).toBeInTheDocument();
  });

  it("admits signed-in users without organizer access so the page can render the request state", async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { id: "regular-1" },
      loading: false,
      isOrganizer: false,
    });
    renderGuardedHost();

    expect(await screen.findByText(/No organizer access yet/)).toBeInTheDocument();
  });

  it("sends a signed-out visitor to sign in", async () => {
    vi.mocked(useAuth).mockReturnValue({ user: null, loading: false, isOrganizer: false });
    renderGuardedHost();

    expect(await screen.findByText("Sign in")).toBeInTheDocument();
  });
});

describe("HostDashboard listings", () => {
  const school = {
    kind: "school" as const,
    id: "school-1",
    name: "Salsa Academy",
    slug: "salsa-academy",
    status: "active" as const,
    city: "Boston",
    image_url: null,
    member_role: "manager" as const,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({ user: { id: "user-1" }, role: null });
    mockOwnerEvents({ submissions: [], approvedEvents: [] });
    mockMyOrganizers();
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it("links each managed listing to its workspace with the member's role", async () => {
    mockEntityMemberships([
      school,
      { ...school, kind: "venue", id: "venue-1", name: "Havana Club", member_role: "owner" },
    ]);
    renderDashboard();

    const listings = await screen.findByRole("region", { name: "My Entities" });
    const schoolLink = within(listings).getByRole("link", { name: /Salsa Academy/ });
    expect(schoolLink).toHaveAttribute("href", "/host/schools/school-1");
    expect(schoolLink).toHaveTextContent("School");
    expect(schoolLink).toHaveTextContent("Manager");
    expect(within(listings).getByRole("link", { name: /Havana Club/ })).toHaveAttribute(
      "href",
      "/host/venues/venue-1"
    );
  });

  it("lands a listing member without organizer access on their listings, not the access request", async () => {
    mockEntityMemberships([school]);
    renderDashboard();

    expect(await screen.findByRole("region", { name: "My Entities" })).toBeInTheDocument();
    expect(screen.queryByText(/No organizer access yet/)).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Your organizers" })).not.toBeInTheDocument();
  });

  it("keeps the organizer roster beside listings for someone who has both", async () => {
    mockEntityMemberships([school]);
    mockMyOrganizers({
      data: [
        {
          organizerId: "org-1",
          organizerName: "Havana Club",
          organizerSlug: "havana-club",
          organizerStatus: "active",
          memberRole: "owner",
        },
      ],
    });
    renderDashboard();

    expect(await screen.findByRole("region", { name: "My Entities" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Your organizers" })).toBeInTheDocument();
  });

  it("shows an empty entities list for someone who manages none", async () => {
    mockEntityMemberships([]);
    mockConnections();
    renderDashboard();

    expect(await screen.findByText(/No organizer access yet/)).toBeInTheDocument();
    const entities = screen.getByRole("region", { name: "My Entities" });
    expect(within(entities).getByText(/No listings yet/)).toBeInTheDocument();
  });

  it("offers the connection toggle only to owners and managers", async () => {
    mockEntityMemberships([
      school,
      { ...school, kind: "dj", id: "dj-2", name: "DJ Sol", slug: "dj-sol", member_role: "editor" },
    ]);
    renderDashboard();

    const listings = await screen.findByRole("region", { name: "My Entities" });
    const managerRow = within(listings).getByText("Salsa Academy").closest("li") as HTMLElement;
    expect(
      within(managerRow).getByRole("button", { name: "Show on my member page" })
    ).toHaveAttribute("aria-pressed", "false");
    const editorRow = within(listings).getByText("DJ Sol").closest("li") as HTMLElement;
    expect(within(editorRow).queryByRole("button", { name: /member page/ })).not.toBeInTheDocument();
  });

  it("reads the toggle state from the loaded connections", async () => {
    mockEntityMemberships([school]);
    mockConnections([{ kind: "school", id: "school-1" }]);
    renderDashboard();

    const listings = await screen.findByRole("region", { name: "My Entities" });
    const row = within(listings).getByText("Salsa Academy").closest("li") as HTMLElement;
    const toggle = within(row).getByRole("button", { name: "Remove from my member page" });
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(row).toHaveTextContent(/does not change/i);
  });

  it("lists My Profile and Settings as their own sections", async () => {
    renderDashboard();

    const profile = await screen.findByRole("region", { name: "My Profile" });
    expect(within(profile).getByRole("link", { name: "Edit profile" })).toHaveAttribute(
      "href",
      "/profile/edit"
    );
    expect(within(profile).getByRole("link", { name: "Open settings" })).toHaveAttribute(
      "href",
      "/account"
    );
  });
});

describe("HostDashboard task-first next actions", () => {
  const school = {
    kind: "school" as const,
    id: "school-1",
    name: "Salsa Academy",
    slug: "salsa-academy",
    status: "active" as const,
    city: "Boston",
    image_url: null,
    member_role: "owner" as const,
  };
  const org = {
    organizerId: "org-1",
    organizerName: "Havana Club",
    organizerSlug: "havana-club",
    organizerStatus: "active",
    memberRole: "owner" as const,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({ user: { id: "user-1" }, role: null });
    mockOwnerEvents({ submissions: [], approvedEvents: [] });
    mockMyOrganizers();
    mockEntityMemberships([]);
    mockConnections();
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it("leads an organizer with a draft on resuming that draft", async () => {
    mockMyOrganizers({ data: [org] });
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [{ ...baseEvent, id: "draft-1", title: "Friday Social", status: "draft" }],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    renderDashboard();

    const panel = await screen.findByRole("region", { name: "Next steps" });
    expect(within(panel).getByRole("link", { name: /Continue editing/ })).toHaveAttribute(
      "href",
      "/host/events/draft-1/edit"
    );
    expect(within(panel).getByText("Friday Social")).toBeInTheDocument();
  });

  it("leads an organizer with no drafts on posting a new event under their own name", async () => {
    mockMyOrganizers({ data: [org] });
    renderDashboard();

    const panel = await screen.findByRole("region", { name: "Next steps" });
    expect(within(panel).getByText("Organizer · Havana Club")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Start from a blank form" })).toHaveAttribute(
      "href",
      "/host/events/new"
    );
    expect(within(panel).getByRole("link", { name: "Bulk import posters" })).toHaveAttribute(
      "href",
      "/host/events/import-flyers"
    );
  });

  it("leads a listing-only owner on posting for that listing, not the access request", async () => {
    mockEntityMemberships([school]);
    renderDashboard();

    const panel = await screen.findByRole("region", { name: "Next steps" });
    expect(within(panel).getByText("School · Salsa Academy · Boston")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Start with a poster" })).toHaveAttribute(
      "href",
      "/submit?school=salsa-academy"
    );
    expect(screen.queryByText(/No organizer access yet/)).not.toBeInTheDocument();
    expect(within(panel).queryByRole("link", { name: /Request access/ })).not.toBeInTheDocument();
  });

  it("leads someone with no access on requesting it, distinct from a load failure", async () => {
    renderDashboard();

    const panel = await screen.findByRole("region", { name: "Next steps" });
    expect(within(panel).getByRole("link", { name: /Request access/ })).toHaveAttribute(
      "href",
      "/contact"
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows a retry on a membership load failure, never the no-access request", async () => {
    vi.mocked(useMyEntityMemberships).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useMyEntityMemberships>);
    renderDashboard();

    const panel = await screen.findByRole("region", { name: "Next steps" });
    expect(within(panel).getByRole("button", { name: /Try again/ })).toBeInTheDocument();
    expect(within(panel).queryByRole("link", { name: /Request access/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/No organizer access yet/)).not.toBeInTheDocument();
  });

  it("puts a role-gated action beside each listing and keeps its id in the link", async () => {
    mockEntityMemberships([
      school,
      { ...school, kind: "dj", id: "dj-1", name: "DJ Luna", slug: "dj-luna", member_role: "editor" },
    ]);
    renderDashboard();

    const listings = await screen.findByRole("region", { name: "My Entities" });
    const schoolRow = within(listings).getByText("Salsa Academy").closest("li") as HTMLElement;
    expect(within(schoolRow).getByRole("link", { name: "Open workspace" })).toHaveAttribute(
      "href",
      "/host/schools/school-1"
    );
    // An editor keeps front-desk upkeep but gets no profile-edit CTA.
    const djRow = within(listings).getByText("DJ Luna").closest("li") as HTMLElement;
    expect(within(djRow).getByRole("link", { name: "Open workspace" })).toHaveAttribute(
      "href",
      "/host/djs/dj-1"
    );
    expect(within(djRow).queryByRole("link", { name: "Edit profile" })).not.toBeInTheDocument();
  });

  it("offers an organizer owner a create-event action beside their organizer", async () => {
    mockMyOrganizers({ data: [org] });
    renderDashboard();

    const organizers = await screen.findByRole("region", { name: "Your organizers" });
    const row = within(organizers).getByText("Havana Club").closest("li") as HTMLElement;
    expect(within(row).getByRole("link", { name: "Create event" })).toHaveAttribute(
      "href",
      "/host/events/new"
    );
  });

  it("shows an editor organizer no privileged create action", async () => {
    mockMyOrganizers({ data: [{ ...org, memberRole: "editor" }] });
    renderDashboard();

    const organizers = await screen.findByRole("region", { name: "Your organizers" });
    const row = within(organizers).getByText("Havana Club").closest("li") as HTMLElement;
    expect(within(row).queryByRole("link", { name: "Create event" })).not.toBeInTheDocument();
  });
});
