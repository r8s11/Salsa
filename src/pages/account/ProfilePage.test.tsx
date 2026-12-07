import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { DatabaseEvent } from "../../features/events/model/types";
import ProfilePage from "./ProfilePage";

const mocks = vi.hoisted(() => ({
  signOut: vi.fn(),
  refetch: vi.fn(),
  auth: {
    user: { id: "user-1", email: "dancer@example.com" } as { id: string; email: string } | null,
  },
  submissions: {
    submissions: [] as DatabaseEvent[],
    approvedEvents: [] as DatabaseEvent[],
    isLoading: false,
    error: null as string | null,
  },
  ownProfile: {
    profile: null as unknown,
    isLoading: false,
    error: null as string | null,
    refetch: vi.fn(),
  },
  listings: [] as { kind: string; id: string; name: string; member_role: string }[],
  shared: [] as {
    id: string;
    title: string;
    event_date: string;
    event_time: string | null;
    location: string | null;
  }[],
}));

vi.mock("../../contexts/useAuth", () => ({
  useAuth: () => ({ ...mocks.auth, signOut: mocks.signOut }),
}));

vi.mock("../../features/account/hooks/useMySubmissions", () => ({
  useMySubmissions: () => ({ ...mocks.submissions, refetch: mocks.refetch }),
}));

vi.mock("../../features/account/hooks/useOwnProfile", () => ({
  useOwnProfile: () => mocks.ownProfile,
}));

vi.mock("../../features/workspaces/hooks/useMyEntityMemberships", () => ({
  useMyEntityMemberships: () => ({ data: mocks.listings }),
}));

vi.mock("../../features/host/hooks/useMySharedEvents", () => ({
  useMySharedEvents: () => ({ data: mocks.shared }),
}));

const bostonApproved: DatabaseEvent = {
  id: "boston-approved",
  title: "Boston Social",
  description: null,
  event_type: "social",
  event_date: "2026-08-20T20:00:00Z",
  event_time: null,
  location: null,
  address: null,
  price_type: "free",
  price_amount: null,
  rsvp_link: null,
  image_url: null,
  submitter_name: null,
  submitter_email: null,
  submitter_id: "user-1",
  status: "approved",
  city: "boston",
  sublocation: null,
  created_at: "2026-08-01T00:00:00Z",
  host: null,
  recurrence: null,
  gallery: null,
  contact_email: null,
  contact_instagram: null,
  contact_website: null,
  source_type: "user_submission",
  taxonomy_term_ids: [],
  taxonomy_terms: [],
  updated_at: "2026-08-01T00:00:00Z",
  cancellation_reason: null,
  venue_id: null,
};
const nycApproved: DatabaseEvent = {
  ...bostonApproved,
  id: "nyc-approved",
  title: "NYC Workshop",
  event_type: "workshop",
  city: "new-york-city",
};
const pending: DatabaseEvent = {
  ...bostonApproved,
  id: "pending",
  title: "Pending Class",
  event_type: "class",
  status: "pending",
};
const rejected: DatabaseEvent = {
  ...bostonApproved,
  id: "rejected",
  title: "Rejected Social",
  status: "rejected",
};

function renderPage() {
  return render(
    <MemoryRouter>
      <ProfilePage />
    </MemoryRouter>
  );
}

describe("ProfilePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.user = { id: "user-1", email: "dancer@example.com" };
    mocks.submissions = {
      submissions: [pending, rejected],
      approvedEvents: [bostonApproved, nycApproved],
      isLoading: false,
      error: null,
    };
    mocks.ownProfile.profile = null;
    mocks.ownProfile.isLoading = false;
    mocks.ownProfile.error = null;
    mocks.listings = [];
    mocks.shared = [];
  });

  it("offers in-place photo and cover editing on your own profile", () => {
    renderPage();

    expect(screen.getByRole("link", { name: /cover/i })).toHaveAttribute(
      "href",
      "/profile/edit?focus=cover"
    );
    expect(screen.getByRole("link", { name: "Add a profile photo" })).toHaveAttribute(
      "href",
      "/profile/edit?focus=photo"
    );
  });

  it("links each managed listing to its workspace", () => {
    mocks.listings = [{ kind: "dj", id: "dj-1", name: "DJ Lumbre", member_role: "owner" }];
    renderPage();

    expect(screen.getByRole("heading", { name: "Your listings" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /DJ Lumbre/ })).toHaveAttribute(
      "href",
      "/host/djs/dj-1"
    );
  });

  it("hides the listings section from people who manage nothing", () => {
    renderPage();

    expect(screen.queryByRole("heading", { name: "Your listings" })).not.toBeInTheDocument();
  });

  it("shows stats derived from submissions", () => {
    renderPage();

    expect(screen.getByText("Events Hosted")).toBeInTheDocument();
    expect(screen.getByText("Pending")).toBeInTheDocument();
    expect(screen.getByText("Total Submissions")).toBeInTheDocument();
  });

  it("shows all submissions in a list", () => {
    renderPage();

    expect(screen.getByText("Boston Social")).toBeInTheDocument();
    expect(screen.getByText("NYC Workshop")).toBeInTheDocument();
    expect(screen.getByText("Pending Class")).toBeInTheDocument();
    expect(screen.getByText("Rejected Social")).toBeInTheDocument();
  });

  it("shows View on calendar link for approved submissions", () => {
    renderPage();

    const links = screen.getAllByText("View on calendar");
    expect(links).toHaveLength(2);
    expect(links[0].closest("a")).toHaveAttribute(
      "href",
      "/calendar?event=boston-approved&city=boston"
    );
    expect(links[1].closest("a")).toHaveAttribute(
      "href",
      "/calendar?event=nyc-approved&city=new-york-city"
    );
  });

  it("shows Edit link for pending and rejected submissions", () => {
    renderPage();

    const editLinks = screen.getAllByText("Edit");
    expect(editLinks).toHaveLength(2);
    expect(editLinks[0].closest("a")).toHaveAttribute("href", "/profile/edit/pending");
    expect(editLinks[1].closest("a")).toHaveAttribute("href", "/profile/edit/rejected");
  });

  it("lists events the member edits for their posters", () => {
    mocks.shared = [
      {
        id: "shared-night",
        title: "Shared Salsa",
        event_date: "2026-08-22T23:00:00Z",
        event_time: null,
        location: "Studio 5",
      },
    ];
    renderPage();

    const section = screen
      .getByRole("heading", { name: "Events you can edit" })
      .closest("section")!;
    expect(section).toHaveTextContent("Shared Salsa");
    expect(
      screen.getAllByText("Edit").map((link) => link.closest("a")?.getAttribute("href"))
    ).toContain("/profile/edit/shared-night");
  });

  it("shows loading state", () => {
    mocks.submissions = { submissions: [], approvedEvents: [], isLoading: true, error: null };
    renderPage();
    expect(screen.getByText("Loading profile…")).toBeInTheDocument();
  });

  it("shows error state with retry", () => {
    mocks.submissions = {
      submissions: [],
      approvedEvents: [],
      isLoading: false,
      error: "Network error",
    };
    renderPage();
    expect(screen.getByText("Couldn't load your profile: Network error")).toBeInTheDocument();
  });

  it("shows empty state when no submissions", () => {
    mocks.submissions = { submissions: [], approvedEvents: [], isLoading: false, error: null };
    renderPage();
    expect(screen.getByText(/You haven't submitted any events yet/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Submit one" })).toHaveAttribute("href", "/submit");
  });

  it("does not show Edit link for approved submissions", () => {
    renderPage();

    const editLinks = screen.getAllByText("Edit");
    expect(editLinks).toHaveLength(2);
  });

  // ---- Phase 6 correction ----
  // /profile is where the editor returns after saving, so it must show the
  // persisted profile row, not the auth metadata. It previously read
  // user_metadata.full_name, so a saved display_name never appeared here.

  function savedProfile(overrides: Record<string, unknown> = {}) {
    return {
      id: "user-1",
      display_name: "Maria Santos",
      username: "mariasalsa",
      avatar_url: null,
      status: "active",
      status_reason: null,
      created_at: "2026-01-15T00:00:00Z",
      ...overrides,
    };
  }

  it("shows the saved display name from the profile row", () => {
    mocks.ownProfile.profile = savedProfile();
    renderPage();

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Maria Santos");
    expect(screen.queryByText("dancer")).not.toBeInTheDocument();
  });

  it("renders the saved photo with referrers suppressed", () => {
    mocks.ownProfile.profile = savedProfile({ avatar_url: "https://cdn.test/maria.png" });
    renderPage();

    const img = screen.getByRole("presentation", { hidden: true }) as HTMLImageElement;
    expect(img.getAttribute("src")).toBe("https://cdn.test/maria.png");
    expect(img.getAttribute("referrerpolicy")).toBe("no-referrer");
  });

  it("falls back to initials when the saved photo fails to load", () => {
    mocks.ownProfile.profile = savedProfile({ avatar_url: "https://cdn.test/gone.png" });
    const { container } = renderPage();

    fireEvent.error(screen.getByRole("presentation", { hidden: true }));

    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("MS")).toBeInTheDocument();
  });

  it("attempts a fresh load when the saved photo URL changes after a failure", () => {
    mocks.ownProfile.profile = savedProfile({ avatar_url: "https://cdn.test/gone.png" });
    const { container, rerender } = renderPage();

    fireEvent.error(screen.getByRole("presentation", { hidden: true }));
    expect(container.querySelector("img")).toBeNull();

    mocks.ownProfile.profile = savedProfile({ avatar_url: "https://cdn.test/fresh.png" });
    rerender(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    );

    const img = container.querySelector("img") as HTMLImageElement;
    expect(img).not.toBeNull();
    expect(img.getAttribute("src")).toBe("https://cdn.test/fresh.png");
  });

  it("shows the @username line under the display name", () => {
    mocks.ownProfile.profile = savedProfile();
    renderPage();

    const usernameEl = screen.getByText("@mariasalsa");
    const nameEl = screen.getByRole("heading", { level: 1 });
    expect(usernameEl).toBeInTheDocument();
    expect(
      nameEl.compareDocumentPosition(usernameEl) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("never assigns a stored photo value the save path would reject", () => {
    mocks.ownProfile.profile = savedProfile({ avatar_url: "https://user:pass@cdn.test/x.png" });
    const { container } = renderPage();

    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("MS")).toBeInTheDocument();
  });

  it("keeps the existing email-derived fallback when no profile row exists", () => {
    mocks.ownProfile.profile = null;
    renderPage();

    expect(screen.getByText("dancer")).toBeInTheDocument();
  });

  it("links personal-profile help on your own profile", () => {
    mocks.ownProfile.profile = savedProfile();
    renderPage();

    expect(screen.getByRole("link", { name: "Help with your personal profile" })).toHaveAttribute(
      "href",
      "/help/dancers#update-your-personal-profile"
    );
  });
});
