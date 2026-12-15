import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CityProvider } from "../../contexts/CityContext";
import HostCreateEventPage from "./HostCreateEventPage";
import { EVENT_RESPONSIBILITIES } from "../../features/events/model/eventResponsibility";
import { UncertainWriteError } from "../../features/events/api/uncertainWrite";

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  useMyOrganizers: vi.fn(),
  createOrganizerEvent: vi.fn(),
  updateOrganizerEvent: vi.fn(),
  uploadEventFlyers: vi.fn(),
  removeEventFlyer: vi.fn(),
  searchEntityMatches: vi.fn(),
}));
vi.mock("../../contexts/useAuth", () => ({ useAuth: mocks.useAuth }));
vi.mock("../../features/metros/hooks/useMetros", () => import("../../test/mockMetros"));
vi.mock("../../features/account/hooks/useOwnProfile", () => ({
  useOwnProfile: () => ({ profile: null, isLoading: false, error: null }),
}));
vi.mock("../../features/host/hooks/useMyOrganizers", () => ({
  useMyOrganizers: mocks.useMyOrganizers,
}));
vi.mock("../../features/host/api/organizerAccessRepo", () => ({
  createOrganizerEvent: mocks.createOrganizerEvent,
  updateOrganizerEvent: mocks.updateOrganizerEvent,
  OrganizerAccessError: class OrganizerAccessError extends Error {},
}));
vi.mock("../../features/entity-matching/entityReviewClient", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../features/entity-matching/entityReviewClient")>()),
  searchEntityMatches: mocks.searchEntityMatches,
}));
vi.mock("../../features/events/api/eventFlyers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../features/events/api/eventFlyers")>()),
  uploadEventFlyers: mocks.uploadEventFlyers,
  removeEventFlyer: mocks.removeEventFlyer,
  validateEventFlyer: () => null,
}));

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <CityProvider>
        <MemoryRouter>
          <HostCreateEventPage />
        </MemoryRouter>
      </CityProvider>
    </QueryClientProvider>
  );
}

describe("HostCreateEventPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.searchEntityMatches.mockResolvedValue([]);
  });

  it("U4 responsibility checklist allows private drafts and requires every check for publication", async () => {
    const user = userEvent.setup();
    mocks.useAuth.mockReturnValue({ user: { id: "user-1", email: "host@example.com" } });
    mocks.useMyOrganizers.mockReturnValue({ data: [{ organizerId: "org-1", organizerName: "Artist organizer", organizerStatus: "active", memberRole: "owner" }], isLoading: false });
    mocks.createOrganizerEvent.mockResolvedValue("evt-1");
    renderPage();
    const publish = screen.getByRole("button", { name: "Publish Event" });
    expect(publish).toBeDisabled();
    for (const [,label] of EVENT_RESPONSIBILITIES) expect(screen.getByLabelText(label)).not.toBeChecked();
    await user.type(screen.getByLabelText("Event Title *"), "Checklist social");
    await user.click(screen.getByRole("button", { name: "Social" }));
    await user.type(screen.getByLabelText("Date *"), "2099-10-24");
    await user.click(screen.getByRole("button", { name: "Save Draft" }));
    await waitFor(() => expect(mocks.createOrganizerEvent).toHaveBeenCalledWith("org-1", expect.not.objectContaining({ publication_ack: expect.anything() }), false, expect.any(String)));
    for (const [,label] of EVENT_RESPONSIBILITIES.slice(0,2)) await user.click(screen.getByLabelText(label));
    expect(publish).toBeDisabled();
    await user.click(screen.getByLabelText(EVENT_RESPONSIBILITIES[2][1]));
    await user.click(publish);
    await waitFor(() => expect(mocks.createOrganizerEvent).toHaveBeenLastCalledWith("org-1", expect.objectContaining({ publication_ack: { admission_payments: true, signup_counts: true, guest_notices: true, version: "2026-11-14" } }), true, expect.any(String)));
  });

  it("shows inline basics validation on the shared organizer form", async () => {
    const user = userEvent.setup();
    mocks.useAuth.mockReturnValue({ user: { id: "user-1", email: "host@example.com" } });
    mocks.useMyOrganizers.mockReturnValue({
      data: [{ organizerId: "org-1", organizerName: "Artist organizer", organizerStatus: "active", memberRole: "owner" }],
      isLoading: false,
    });
    renderPage();
    await user.click(screen.getByRole("button", { name: "Save Draft" }));
    expect(screen.getByText("Please enter an event title.")).toBeVisible();
    expect(screen.getByLabelText("Event Title *")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Choose an event type.")).toBeVisible();
    expect(mocks.createOrganizerEvent).not.toHaveBeenCalled();
  });

  it("previews the complete draft before saving and returns to editing", async () => {
    const user = userEvent.setup();
    mocks.useAuth.mockReturnValue({ user: { id: "user-1", email: "host@example.com" } });
    mocks.useMyOrganizers.mockReturnValue({
      data: [{ organizerId: "org-1", organizerName: "Artist organizer", organizerStatus: "active", memberRole: "owner" }],
      isLoading: false,
    });
    renderPage();
    await user.type(screen.getByLabelText("Event Title *"), "Preview social");
    await user.click(screen.getByRole("button", { name: "Social" }));
    await user.type(screen.getByLabelText("Date *"), "2099-10-24");
    await user.type(screen.getByLabelText("Start Time"), "20:00");
    await user.type(screen.getByLabelText("Venue Name"), "Studio 1");
    await user.type(screen.getByLabelText("Description"), "A night of salsa");
    await user.click(screen.getByRole("button", { name: "Preview event" }));

    const dialog = screen.getByRole("dialog", { name: "Event preview" });
    expect(within(dialog).getByRole("heading", { name: "Preview social" })).toBeVisible();
    expect(within(dialog).getByText(/2099-10-24 · 20:00/)).toBeVisible();
    expect(within(dialog).getByText(/Studio 1/)).toBeVisible();
    expect(within(dialog).getByText("A night of salsa")).toBeVisible();
    expect(within(dialog).getByText(/Social/)).toBeVisible();
    expect(mocks.createOrganizerEvent).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Back to editing" }));
    expect(screen.queryByRole("dialog", { name: "Event preview" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Event Title *")).toHaveValue("Preview social");
  });

  it("shows the resolved time zone and saves the organizer date and time as that zone's instant", async () => {
    const user = userEvent.setup();
    mocks.useAuth.mockReturnValue({ user: { id: "user-1", email: "host@example.com" } });
    mocks.useMyOrganizers.mockReturnValue({
      data: [{ organizerId: "org-1", organizerName: "Boston Salsa Collective", organizerStatus: "active", memberRole: "owner" }],
      isLoading: false,
    });
    mocks.createOrganizerEvent.mockResolvedValue("evt-1");
    renderPage();

    expect(screen.getByText("Event times are in America/New_York.")).toBeVisible();
    await user.type(screen.getByLabelText("Event Title *"), "Summer Social");
    await user.click(screen.getByRole("button", { name: "Social" }));
    await user.type(screen.getByLabelText("Date *"), "2027-07-18");
    await user.type(screen.getByLabelText("Start Time"), "20:00");
    await user.click(screen.getByRole("button", { name: "Save Draft" }));

    await waitFor(() =>
      expect(mocks.createOrganizerEvent).toHaveBeenCalledWith(
        "org-1",
        expect.objectContaining({
          city: "boston",
          event_time: "20:00",
          event_date: "2027-07-19T00:00:00Z",
        }),
        false,
        expect.any(String)
      )
    );
  });

  it("links an existing venue, fills its details, and saves the canonical venue id", async () => {
    const user = userEvent.setup();
    const venue = {
      id: "11111111-1111-4111-8111-111111111111",
      name: "Gran Salón",
      address: "123 Main St",
      city: "Boston",
      state_region: "MA",
    };
    mocks.useAuth.mockReturnValue({ user: { id: "user-1", email: "host@example.com" } });
    mocks.useMyOrganizers.mockReturnValue({
      data: [{ organizerId: "org-1", organizerName: "Boston Salsa Collective", organizerStatus: "active", memberRole: "owner" }],
      isLoading: false,
    });
    mocks.searchEntityMatches.mockResolvedValue([venue]);
    mocks.createOrganizerEvent.mockResolvedValue("evt-1");
    renderPage();

    await user.type(screen.getByLabelText("Event Title *"), "Gran Social");
    await user.click(screen.getByRole("button", { name: "Social" }));
    await user.type(screen.getByLabelText("Date *"), "2099-10-24");
    await user.type(screen.getByLabelText("Venue Name"), "Gran");
    expect(await screen.findByText(/123 Main St/)).toBeVisible();
    expect(screen.getByText(/Boston, MA/)).toBeVisible();
    await user.click(await screen.findByRole("button", { name: /Link Gran Salón/i }));

    expect(screen.getByLabelText("Venue Name")).toHaveValue("Gran Salón");
    expect(screen.getByLabelText("Address")).toHaveValue("123 Main St");
    expect(screen.getByText(/Linked to the listed venue/i)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Save Draft" }));
    await waitFor(() =>
      expect(mocks.createOrganizerEvent).toHaveBeenCalledWith(
        "org-1",
        expect.objectContaining({
          venue_id: venue.id,
          location: "Gran Salón",
          address: "123 Main St",
          entity_review: expect.objectContaining({
            venue: expect.objectContaining({ decision: "existing", selected_id: venue.id }),
          }),
        }),
        false,
        expect.any(String)
      )
    );
  });

  it("flags a venue record with no address and clears the link when the venue name changes", async () => {
    const user = userEvent.setup();
    mocks.useAuth.mockReturnValue({ user: { id: "user-1", email: "host@example.com" } });
    mocks.useMyOrganizers.mockReturnValue({
      data: [{ organizerId: "org-1", organizerName: "Boston Salsa Collective", organizerStatus: "active", memberRole: "owner" }],
      isLoading: false,
    });
    mocks.searchEntityMatches.mockResolvedValue([
      { id: "22222222-2222-4222-8222-222222222222", name: "Hall Sin Dirección", city: "Boston" },
    ]);
    mocks.createOrganizerEvent.mockResolvedValue("evt-1");
    renderPage();

    await user.type(screen.getByLabelText("Event Title *"), "Hall Social");
    await user.click(screen.getByRole("button", { name: "Social" }));
    await user.type(screen.getByLabelText("Date *"), "2099-10-24");
    await user.type(screen.getByLabelText("Venue Name"), "Hall");
    await user.click(await screen.findByRole("button", { name: /Link Hall Sin Dirección/i }));

    expect(screen.getByText(/no street address/i)).toBeVisible();
    await user.type(screen.getByLabelText("Venue Name"), " Annex");
    expect(screen.queryByText(/Linked to the listed venue/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/no street address/i)).not.toBeInTheDocument();
    expect(await screen.findByText(/Already listed/i)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Save Draft" }));
    await waitFor(() =>
      expect(mocks.createOrganizerEvent).toHaveBeenCalledWith(
        "org-1",
        expect.objectContaining({ venue_id: null, location: "Hall Sin Dirección Annex" }),
        false,
        expect.any(String)
      )
    );
  });

  it("uses the only active manageable organizer without showing a selector", async () => {
    mocks.useAuth.mockReturnValue({ user: { id: "user-1", email: "host@example.com" } });
    mocks.useMyOrganizers.mockReturnValue({
      data: [
        {
          organizerId: "org-1",
          organizerName: "Boston Salsa Collective",
          organizerStatus: "active",
          memberRole: "owner",
        },
      ],
      isLoading: false,
      error: null,
    });
    mocks.createOrganizerEvent.mockResolvedValue("evt-1");

    renderPage();

    expect(screen.getByText("Boston Salsa Collective")).toBeInTheDocument();
    expect(screen.queryByLabelText("Organizer")).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Creating event for" })).toBeInTheDocument();
    expect(screen.getByText("Creating event for")).toHaveAttribute(
      "id",
      "host-event-organizer-label"
    );
    expect(screen.queryByLabelText("Organizer")).not.toBeInTheDocument();
    expect(mocks.createOrganizerEvent).not.toHaveBeenCalled();
  });
  it("shows a safe organizer access error with retry instead of the no-organizer state", () => {
    mocks.useAuth.mockReturnValue({ user: { id: "user-1", email: "host@example.com" } });
    mocks.useMyOrganizers.mockReturnValue({
      data: [],
      isLoading: false,
      error: new Error("network down"),
      refetch: vi.fn(),
    });

    renderPage();

    expect(screen.getByRole("alert")).toHaveTextContent(/couldn't check organizer access/i);
    expect(screen.getByRole("button", { name: "Try Again" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Create an Organizer first" })
    ).not.toBeInTheDocument();
  });

  it("excludes inactive organizers and editors from creation access", () => {
    mocks.useAuth.mockReturnValue({ user: { id: "user-1", email: "host@example.com" } });
    mocks.useMyOrganizers.mockReturnValue({
      data: [
        {
          organizerId: "org-1",
          organizerName: "Suspended Club",
          organizerStatus: "suspended",
          memberRole: "owner",
        },
        {
          organizerId: "org-2",
          organizerName: "Editor Club",
          organizerStatus: "active",
          memberRole: "editor",
        },
      ],
      isLoading: false,
      error: null,
    });

    renderPage();

    expect(
      screen.getByRole("heading", { name: "You don't have create access" })
    ).toBeInTheDocument();
    expect(screen.getByText(/owners and managers can create/i)).toBeInTheDocument();
    expect(screen.queryByText("Suspended Club")).not.toBeInTheDocument();
    expect(screen.queryByText("Editor Club")).not.toBeInTheDocument();
  });

  it("selects one of multiple active owner/manager organizers and persists draft styles", async () => {
    const user = userEvent.setup();
    mocks.useAuth.mockReturnValue({ user: { id: "user-1", email: "host@example.com" } });
    mocks.useMyOrganizers.mockReturnValue({
      data: [
        {
          organizerId: "org-1",
          organizerName: "Boston Salsa Collective",
          organizerStatus: "active",
          memberRole: "owner",
        },
        {
          organizerId: "org-2",
          organizerName: "NYC Dance Co",
          organizerStatus: "active",
          memberRole: "manager",
        },
      ],
      isLoading: false,
      error: null,
    });
    mocks.createOrganizerEvent.mockResolvedValue("evt-1");

    renderPage();
    await user.selectOptions(screen.getByRole("combobox", { name: "Creating event for" }), "org-2");
    await user.type(screen.getByLabelText("Event Title *"), "Tuesday Social");
    await user.click(screen.getByRole("button", { name: "Social" }));
    await user.type(screen.getByLabelText("Date *"), "2099-10-24");
    await user.click(screen.getByRole("button", { name: "Salsa" }));
    await user.click(screen.getByRole("button", { name: "Save Draft" }));

    await waitFor(() => expect(mocks.createOrganizerEvent).toHaveBeenCalledTimes(1));
    expect(mocks.createOrganizerEvent).toHaveBeenCalledWith(
      "org-2",
      expect.objectContaining({ title: "Tuesday Social", dance_styles: ["salsa"] }),
      false,
      expect.any(String)
    );
  });

  it("creates a New York City event in the chosen borough, and without one outside NYC", async () => {
    const user = userEvent.setup();
    mocks.useAuth.mockReturnValue({ user: { id: "user-1", email: "host@example.com" } });
    mocks.useMyOrganizers.mockReturnValue({
      data: [
        {
          organizerId: "org-1",
          organizerName: "NYC Dance Co",
          organizerStatus: "active",
          memberRole: "owner",
        },
      ],
      isLoading: false,
      error: null,
    });
    mocks.createOrganizerEvent.mockResolvedValue("evt-1");

    renderPage();
    await user.type(screen.getByLabelText("Event Title *"), "Rooftop Social");
    await user.click(screen.getByRole("button", { name: "Social" }));
    await user.type(screen.getByLabelText("Date *"), "2099-10-24");
    await user.selectOptions(screen.getByLabelText("City *"), "new-york-city");
    await user.selectOptions(screen.getByLabelText("Borough"), "brooklyn");
    await user.click(screen.getByRole("button", { name: "Save Draft" }));

    await waitFor(() => expect(mocks.createOrganizerEvent).toHaveBeenCalledTimes(1));
    expect(mocks.createOrganizerEvent).toHaveBeenLastCalledWith(
      "org-1",
      expect.objectContaining({ city: "new-york-city", sublocation: "brooklyn" }),
      false,
      expect.any(String)
    );

    await user.selectOptions(screen.getByLabelText("City *"), "boston");
    await user.click(screen.getByRole("button", { name: "Save Draft" }));
    await waitFor(() => expect(mocks.createOrganizerEvent).toHaveBeenCalledTimes(2));
    expect(mocks.createOrganizerEvent).toHaveBeenLastCalledWith(
      "org-1",
      expect.objectContaining({ city: "boston", sublocation: null }),
      false,
      expect.any(String)
    );
  });

  it("shows a safe access error and does not retry the mutation implicitly", async () => {
    const user = userEvent.setup();
    mocks.useAuth.mockReturnValue({ user: { id: "user-1", email: "host@example.com" } });
    mocks.useMyOrganizers.mockReturnValue({
      data: [
        {
          organizerId: "org-1",
          organizerName: "Boston Salsa Collective",
          organizerStatus: "active",
          memberRole: "owner",
        },
      ],
      isLoading: false,
      error: null,
    });
    mocks.createOrganizerEvent.mockRejectedValue(
      new Error("active owner or manager membership required")
    );

    renderPage();
    await user.type(screen.getByLabelText("Event Title *"), "Tuesday Social");
    await user.click(screen.getByRole("button", { name: "Social" }));
    await user.type(screen.getByLabelText("Date *"), "2099-10-24");
    await user.click(screen.getByRole("button", { name: "Save Draft" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/don't have permission/i);
    expect(mocks.createOrganizerEvent).toHaveBeenCalledTimes(1);
  });
  it("keeps one request id so a retry after a lost response cannot create a second event", async () => {
    const user = userEvent.setup();
    mocks.useAuth.mockReturnValue({ user: { id: "user-1", email: "host@example.com" } });
    mocks.useMyOrganizers.mockReturnValue({
      data: [
        {
          organizerId: "org-1",
          organizerName: "Boston Salsa Collective",
          organizerStatus: "active",
          memberRole: "owner",
        },
      ],
      isLoading: false,
      error: null,
    });
    mocks.createOrganizerEvent
      .mockRejectedValueOnce(new UncertainWriteError())
      .mockResolvedValueOnce("evt-1");

    renderPage();
    await user.type(screen.getByLabelText("Event Title *"), "Tuesday Social");
    await user.click(screen.getByRole("button", { name: "Social" }));
    await user.type(screen.getByLabelText("Date *"), "2099-10-24");
    await user.click(screen.getByRole("button", { name: "Save Draft" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/may already exist/i);
    await user.click(screen.getByRole("button", { name: "Save Draft" }));

    await waitFor(() => expect(mocks.createOrganizerEvent).toHaveBeenCalledTimes(2));
    const requestIds = mocks.createOrganizerEvent.mock.calls.map((call) => call[3]);
    expect(requestIds[0]).toEqual(expect.any(String));
    expect(requestIds[1]).toBe(requestIds[0]);
  });

  it("keeps a created event when flyer attachment fails and cleans up the uploaded object", async () => {
    const user = userEvent.setup();
    mocks.useAuth.mockReturnValue({ user: { id: "user-1", email: "host@example.com" } });
    mocks.useMyOrganizers.mockReturnValue({
      data: [
        {
          organizerId: "org-1",
          organizerName: "Boston Salsa Collective",
          organizerStatus: "active",
          memberRole: "owner",
        },
      ],
      isLoading: false,
      error: null,
    });
    mocks.createOrganizerEvent.mockResolvedValue("evt-1");
    mocks.uploadEventFlyers.mockResolvedValue([{ url: "https://cdn.test/flyer.jpg", path: "x" }]);
    mocks.updateOrganizerEvent.mockRejectedValue(new Error("temporary update failure"));

    const view = renderPage();
    await user.type(screen.getByLabelText("Event Title *"), "Tuesday Social");
    await user.click(screen.getByRole("button", { name: "Social" }));
    await user.type(screen.getByLabelText("Date *"), "2099-10-24");
    const input = view.container.querySelector('input[type="file"]');
    expect(input).not.toBeNull();
    await user.upload(
      input as HTMLInputElement,
      new File(["flyer"], "flyer.jpg", { type: "image/jpeg" })
    );
    await user.click(screen.getByRole("button", { name: "Save Draft" }));

    await waitFor(() => expect(mocks.updateOrganizerEvent).toHaveBeenCalledTimes(1));
    expect(mocks.removeEventFlyer).toHaveBeenCalledWith("https://cdn.test/flyer.jpg");
    expect(mocks.createOrganizerEvent).toHaveBeenCalledTimes(1);
  });

  it("uploads every chosen flyer in order and sends the primary plus the full list", async () => {
    const user = userEvent.setup();
    mocks.useAuth.mockReturnValue({ user: { id: "user-1", email: "host@example.com" } });
    mocks.useMyOrganizers.mockReturnValue({
      data: [
        {
          organizerId: "org-1",
          organizerName: "Boston Salsa Collective",
          organizerStatus: "active",
          memberRole: "owner",
        },
      ],
      isLoading: false,
      error: null,
    });
    mocks.createOrganizerEvent.mockResolvedValue("evt-1");
    mocks.updateOrganizerEvent.mockResolvedValue(undefined);
    mocks.uploadEventFlyers.mockResolvedValue([
      { url: "https://cdn.test/a.jpg", path: "user-1/evt-1/a.jpg" },
      { url: "https://cdn.test/b.jpg", path: "user-1/evt-1/b.jpg" },
    ]);

    const view = renderPage();
    await user.type(screen.getByLabelText("Event Title *"), "Tuesday Social");
    await user.click(screen.getByRole("button", { name: "Social" }));
    await user.type(screen.getByLabelText("Date *"), "2099-10-24");
    const input = view.container.querySelector('input[type="file"]') as HTMLInputElement;
    const first = new File(["a"], "a.jpg", { type: "image/jpeg" });
    const second = new File(["b"], "b.jpg", { type: "image/jpeg" });
    await user.upload(input, [first, second]);
    await user.click(screen.getByRole("button", { name: "Save Draft" }));

    await waitFor(() => expect(mocks.updateOrganizerEvent).toHaveBeenCalledTimes(1));
    expect(mocks.uploadEventFlyers).toHaveBeenCalledWith({
      files: [first, second],
      ownerId: "user-1",
      eventId: "evt-1",
    });
    expect(mocks.updateOrganizerEvent).toHaveBeenCalledWith("evt-1", {
      image_url: "https://cdn.test/a.jpg",
      image_urls: ["https://cdn.test/a.jpg", "https://cdn.test/b.jpg"],
    });
    expect(mocks.removeEventFlyer).not.toHaveBeenCalled();
  });

  it("shows the organizer-roles help message and link for an editor-only membership", () => {
    mocks.useAuth.mockReturnValue({ user: { id: "user-1", email: "host@example.com" } });
    mocks.useMyOrganizers.mockReturnValue({
      data: [
        {
          organizerId: "org-1",
          organizerName: "Editor Club",
          organizerStatus: "active",
          memberRole: "editor",
        },
      ],
      isLoading: false,
      error: null,
    });

    renderPage();

    expect(
      screen.getByText(
        "Creating and importing events needs an active Owner or Manager role on an organizer."
      )
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Understand organizer roles" })).toHaveAttribute(
      "href",
      "/help/organizers#what-each-organizer-role-can-do"
    );
  });

  it("shows the organizer-access help link when there is no organizer membership", () => {
    mocks.useAuth.mockReturnValue({ user: { id: "user-1", email: "host@example.com" } });
    mocks.useMyOrganizers.mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    });

    renderPage();

    expect(
      screen.getByText(
        "Organizer access is granted by the Salsa Segura team once a request is approved."
      )
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "How to get organizer access" })).toHaveAttribute(
      "href",
      "/help/organizers#get-organizer-access"
    );
  });
});
