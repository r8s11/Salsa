import { EVENT_RESPONSIBILITIES } from "../../features/events/model/eventResponsibility";
async function acknowledgeResponsibilities(user: UserEvent) {
  for (const [,label] of EVENT_RESPONSIBILITIES) await user.click(screen.getByLabelText(label));
}
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { DatabaseEvent } from "../../features/events/model/types";
import HostEditEventPage from "./HostEditEventPage";

const { useAuth } = vi.hoisted(() => ({ useAuth: vi.fn() }));
const { useMyOrganizers } = vi.hoisted(() => ({ useMyOrganizers: vi.fn() }));
const { useMyOrganizerEvents } = vi.hoisted(() => ({ useMyOrganizerEvents: vi.fn() }));
const { assertOrganizerAccess } = vi.hoisted(() => ({
  assertOrganizerAccess: vi.fn(),
}));
const { updateOrganizerEvent } = vi.hoisted(() => ({
  updateOrganizerEvent: vi.fn(),
}));
const { publishOrganizerEvent } = vi.hoisted(() => ({
  publishOrganizerEvent: vi.fn(),
}));
const { uploadEventFlyers } = vi.hoisted(() => ({
  uploadEventFlyers: vi.fn(),
}));
const { removeEventFlyer } = vi.hoisted(() => ({
  removeEventFlyer: vi.fn(),
}));
const { validateEventFlyer } = vi.hoisted(() => ({
  validateEventFlyer: vi.fn().mockReturnValue(null),
}));

vi.mock("../../contexts/useAuth", () => ({ useAuth }));
vi.mock("../../features/metros/hooks/useMetros", () => import("../../test/mockMetros"));
vi.mock("../../features/host/hooks/useMyOrganizers", () => ({ useMyOrganizers }));
vi.mock("../../features/host/hooks/useMyOrganizerEvents", () => ({ useMyOrganizerEvents }));
vi.mock("../../features/host/api/organizerAccessRepo", () => ({
  assertOrganizerAccess,
  updateOrganizerEvent,
  publishOrganizerEvent,
  OrganizerAccessError: class OrganizerAccessError extends Error {
    constructor(message: string) {
      super(message);
      this.name = "OrganizerAccessError";
    }
  },
  OrganizerConflictError: class OrganizerConflictError extends Error {
    constructor(message: string) {
      super(message);
      this.name = "OrganizerConflictError";
    }
  },
}));
vi.mock("../../features/events/api/eventFlyers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../features/events/api/eventFlyers")>()),
  uploadEventFlyers,
  removeEventFlyer,
  validateEventFlyer,
}));

const baseEvent: DatabaseEvent = {
  id: "event-1",
  title: "Havana Fridays",
  description: "Weekly salsa social with live music.",
  event_type: "social",
  event_date: "2026-09-18T20:00:00Z",
  event_time: "20:00",
  location: "Havana Club",
  address: "123 Main St, Boston, MA",
  price_type: "paid",
  price_amount: 15,
  rsvp_link: "https://tickets.example.com/havana",
  image_url: "https://cdn.example.com/flyer.png",
  image_urls: ["https://cdn.example.com/flyer.png"],
  submitter_name: "Carlos",
  submitter_email: "carlos@example.com",
  submitter_id: "user-1",
  status: "approved",
  source_type: "organizer",
  taxonomy_term_ids: ["style-1"],
  taxonomy_terms: [
    { id: "style-1", name: "Salsa", slug: "salsa", category: "dance_style", status: "active" },
  ],
  updated_at: "2026-08-25T00:00:00Z",
  cancellation_reason: null,
  sublocation: null,
  city: "boston",
  created_at: "2026-08-20T00:00:00Z",
  host: "Boston Salsa Collective",
  recurrence: "weekly",
  gallery: null,
  contact_email: "info@havanaclub.com",
  contact_instagram: "@havanaclub",
  contact_website: "https://havanaclub.com",
  venue_id: null,
  organizer_id: "org-1",
};

function renderEdit(eventId: string = "event-1") {
  return render(
    <MemoryRouter initialEntries={[`/host/events/${eventId}/edit`]}>
      <Routes>
        <Route path="/host/events/:eventId/edit" element={<HostEditEventPage />} />
        <Route path="/host/events/:eventId" element={<div>Host Event Detail</div>} />
        <Route path="/host/events" element={<div>Host My Events</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("HostEditEventPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({ user: { id: "user-1" }, role: "organizer" });
    vi.mocked(useMyOrganizers).mockReturnValue({
      data: [
        {
          organizerId: "org-1",
          organizerName: "Boston Salsa Collective",
          organizerSlug: "boston-salsa",
          organizerStatus: "active",
          memberRole: "owner",
        },
      ],
      isLoading: false,
    });
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [baseEvent],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    vi.mocked(assertOrganizerAccess).mockResolvedValue({
      organizerId: "org-1",
      organizerName: "Boston Salsa Collective",
      organizerSlug: "boston-salsa",
      organizerStatus: "active",
      memberRole: "owner",
    });
    vi.mocked(updateOrganizerEvent).mockResolvedValue(undefined);
  });

  it("renders the edit form with preloaded event values", async () => {
    renderEdit();

    expect(await screen.findByDisplayValue("Havana Fridays")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Weekly salsa social with live music.")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Havana Club")).toBeInTheDocument();
    expect(screen.getByDisplayValue("123 Main St, Boston, MA")).toBeInTheDocument();
    expect(screen.getByDisplayValue("https://tickets.example.com/havana")).toBeInTheDocument();
    expect(screen.getByDisplayValue("info@havanaclub.com")).toBeInTheDocument();
    expect(screen.getByDisplayValue("@havanaclub")).toBeInTheDocument();
    expect(screen.getByDisplayValue("https://havanaclub.com")).toBeInTheDocument();
  });

  it("shows the organizer name", async () => {
    renderEdit();

    expect(await screen.findByRole("heading", { name: "Edit event" })).toBeInTheDocument();
    expect(screen.getByText("Organizer")).toBeInTheDocument();
  });

  it("shows event not found for unknown event", async () => {
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });

    renderEdit("unknown-event");

    expect(await screen.findByRole("heading", { name: /Event not found/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to My Events/i })).toHaveAttribute(
      "href",
      "/host/events"
    );
  });

  it("shows access denied for unauthorized user", async () => {
    vi.mocked(assertOrganizerAccess).mockRejectedValue(new Error("No access"));

    renderEdit();

    expect(
      await screen.findByRole("heading", { name: /don't have (edit )?access/i })
    ).toBeInTheDocument();
  });

  it("shows read-only state for editor role", async () => {
    vi.mocked(useMyOrganizers).mockReturnValue({
      data: [
        {
          organizerId: "org-1",
          organizerName: "Boston Salsa Collective",
          organizerSlug: "boston-salsa",
          organizerStatus: "active",
          memberRole: "editor",
        },
      ],
      isLoading: false,
    });
    vi.mocked(assertOrganizerAccess).mockResolvedValue({
      organizerId: "org-1",
      organizerName: "Boston Salsa Collective",
      organizerSlug: "boston-salsa",
      organizerStatus: "active",
      memberRole: "editor",
    });

    renderEdit();

    expect(
      await screen.findByRole("heading", { name: /don't have edit access/i })
    ).toBeInTheDocument();
  });

  it("saves changes and navigates to detail page", async () => {
    const user = userEvent.setup();
    renderEdit();

    await screen.findByRole("heading", { name: "Edit event" });

    const titleInput = screen.getByDisplayValue("Havana Fridays");
    await user.clear(titleInput);
    await user.type(titleInput, "Havana Fridays Salsa Night");

    await user.click(screen.getByRole("button", { name: /Save Changes/i }));

    await waitFor(() => {
      expect(updateOrganizerEvent).toHaveBeenCalledWith(
        "event-1",
        expect.objectContaining({ title: "Havana Fridays Salsa Night" }),
        expect.anything()
      );
    });
  });

  it("reloads every saved event type and saves edits to the selection", async () => {
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [{ ...baseEvent, event_type: "social", event_types: ["social", "live_music"] }],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    const user = userEvent.setup();
    renderEdit();

    await screen.findByRole("heading", { name: "Edit event" });
    expect(screen.getByRole("button", { name: "Social" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Live Music" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.getByRole("button", { name: "Concert" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );

    await user.click(screen.getByRole("button", { name: "Social" }));
    await user.click(screen.getByRole("button", { name: "Concert" }));
    await user.click(screen.getByRole("button", { name: /Save Changes/i }));

    await waitFor(() => {
      expect(updateOrganizerEvent).toHaveBeenCalledWith(
        "event-1",
        expect.objectContaining({
          event_type: "live_music",
          event_types: ["live_music", "concert"],
        }),
        expect.anything()
      );
    });
  });

  it("saves a changed borough for a New York City event", async () => {
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [{ ...baseEvent, city: "new-york-city", sublocation: "manhattan" }],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    const user = userEvent.setup();
    renderEdit();

    await screen.findByRole("heading", { name: "Edit event" });
    const borough = screen.getByLabelText("Borough");
    expect(borough).toHaveValue("manhattan");
    await user.selectOptions(borough, "staten-island");
    await user.click(screen.getByRole("button", { name: /Save Changes/i }));

    await waitFor(() => {
      expect(updateOrganizerEvent).toHaveBeenCalledWith(
        "event-1",
        expect.objectContaining({ city: "new-york-city", sublocation: "staten-island" }),
        expect.anything()
      );
    });
  });

  it("sends a null borough when the city moves out of New York City", async () => {
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [{ ...baseEvent, city: "new-york-city", sublocation: "manhattan" }],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    const user = userEvent.setup();
    renderEdit();

    await screen.findByRole("heading", { name: "Edit event" });
    await user.selectOptions(screen.getByLabelText("City *"), "boston");
    expect(screen.queryByLabelText("Borough")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Save Changes/i }));

    await waitFor(() => {
      expect(updateOrganizerEvent).toHaveBeenCalledWith(
        "event-1",
        expect.objectContaining({ city: "boston", sublocation: null }),
        expect.anything()
      );
    });
  });

  it("does not send forbidden fields like status or organizer_id", async () => {
    const user = userEvent.setup();
    renderEdit();

    await screen.findByRole("heading", { name: "Edit event" });

    await user.click(screen.getByRole("button", { name: /Save Changes/i }));

    await waitFor(() => {
      expect(updateOrganizerEvent).toHaveBeenCalledWith(
        "event-1",
        expect.not.objectContaining({
          status: expect.anything(),
          organizer_id: expect.anything(),
          submitter_id: expect.anything(),
          source_type: expect.anything(),
          venue_id: expect.anything(),
          created_at: expect.anything(),
        }),
        expect.anything()
      );
    });
  });

  it("shows error message on save failure", async () => {
    vi.mocked(updateOrganizerEvent).mockRejectedValue(new Error("Network error"));
    const user = userEvent.setup();
    renderEdit();

    await screen.findByRole("heading", { name: "Edit event" });

    await user.click(screen.getByRole("button", { name: /Save Changes/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't save/i);
  });

  it("shows permission error on access denial", async () => {
    vi.mocked(updateOrganizerEvent).mockRejectedValue(
      new Error("You don't have permission to edit this event.")
    );
    const user = userEvent.setup();
    renderEdit();

    await screen.findByRole("heading", { name: "Edit event" });

    await user.click(screen.getByRole("button", { name: /Save Changes/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/don't have permission/i);
  });

  it("navigates back to event detail on cancel", async () => {
    renderEdit();

    await screen.findByRole("heading", { name: "Edit event" });

    expect(screen.getByRole("link", { name: /Cancel/i })).toHaveAttribute(
      "href",
      "/host/events/event-1"
    );
  });

  it("shows loading state while event data loads", () => {
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [],
      isLoading: true,
      error: null,
      refetch: vi.fn(),
    });

    renderEdit();

    expect(screen.getByRole("status")).toHaveTextContent(/loading/i);
  });

  it("allows removing flyer and deletes the stored object only after the update succeeds", async () => {
    const user = userEvent.setup();
    renderEdit();

    await screen.findByRole("heading", { name: "Edit event" });

    await user.click(screen.getByRole("button", { name: /Remove flyer 1/i }));
    await user.click(screen.getByRole("button", { name: /Save Changes/i }));

    await waitFor(() => {
      expect(updateOrganizerEvent).toHaveBeenCalledWith(
        "event-1",
        expect.objectContaining({ image_url: null, image_urls: null }),
        expect.anything()
      );
    });
    await waitFor(() =>
      expect(removeEventFlyer).toHaveBeenCalledWith("https://cdn.example.com/flyer.png")
    );
    expect(vi.mocked(updateOrganizerEvent).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(removeEventFlyer).mock.invocationCallOrder[0]
    );
  });

  it("keeps a removed flyer object when another event still shows it", async () => {
    const user = userEvent.setup();
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [
        baseEvent,
        {
          ...baseEvent,
          id: "event-2",
          title: "Havana Saturdays",
          image_url: "https://cdn.example.com/flyer.png",
          image_urls: ["https://cdn.example.com/flyer.png"],
        },
      ],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    renderEdit();

    await screen.findByRole("heading", { name: "Edit event" });
    await user.click(screen.getByRole("button", { name: /Remove flyer 1/i }));
    await user.click(screen.getByRole("button", { name: /Save Changes/i }));

    await screen.findByText("Host Event Detail");
    expect(updateOrganizerEvent).toHaveBeenCalledWith(
      "event-1",
      expect.objectContaining({ image_url: null, image_urls: null }),
      expect.anything()
    );
    expect(removeEventFlyer).not.toHaveBeenCalled();
  });

  it("keeps a removed flyer object while its event belongs to a series", async () => {
    const user = userEvent.setup();
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [{ ...baseEvent, series_id: "series-1" }],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    renderEdit();

    await screen.findByRole("heading", { name: "Edit event" });
    await user.click(screen.getByRole("button", { name: /Remove flyer 1/i }));
    await user.click(screen.getByRole("button", { name: /Save Changes/i }));

    await screen.findByText("Host Event Detail");
    expect(updateOrganizerEvent).toHaveBeenCalledWith(
      "event-1",
      expect.objectContaining({ image_url: null, image_urls: null }),
      expect.anything()
    );
    expect(removeEventFlyer).not.toHaveBeenCalled();
  });

  it("keeps stored flyers when the update fails", async () => {
    const user = userEvent.setup();
    vi.mocked(updateOrganizerEvent).mockRejectedValue(new Error("boom"));
    renderEdit();

    await screen.findByRole("heading", { name: "Edit event" });
    await user.click(screen.getByRole("button", { name: /Remove flyer 1/i }));
    await user.click(screen.getByRole("button", { name: /Save Changes/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't save/i);
    expect(removeEventFlyer).not.toHaveBeenCalled();
  });

  it("reorders flyers so the moved one becomes the primary", async () => {
    const user = userEvent.setup();
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [
        {
          ...baseEvent,
          image_url: "https://cdn.example.com/a.png",
          image_urls: ["https://cdn.example.com/a.png", "https://cdn.example.com/b.png"],
        },
      ],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    renderEdit();

    await screen.findByRole("heading", { name: "Edit event" });
    await user.click(screen.getByRole("button", { name: /Move flyer 2 earlier/i }));
    await user.click(screen.getByRole("button", { name: /Save Changes/i }));

    await waitFor(() => expect(updateOrganizerEvent).toHaveBeenCalledTimes(1));
    expect(updateOrganizerEvent).toHaveBeenCalledWith(
      "event-1",
      expect.objectContaining({
        image_url: "https://cdn.example.com/b.png",
        image_urls: ["https://cdn.example.com/b.png", "https://cdn.example.com/a.png"],
      }),
      expect.anything()
    );
    expect(removeEventFlyer).not.toHaveBeenCalled();
    expect(uploadEventFlyers).not.toHaveBeenCalled();
  });

  it("adds a new flyer after the stored ones and persists the full order", async () => {
    const user = userEvent.setup();
    const file = new File(["test"], "test.png", { type: "image/png" });
    vi.mocked(uploadEventFlyers).mockResolvedValue([
      { path: "user-1/event-1/test.png", url: "https://cdn.example.com/new-flyer.png" },
    ]);

    renderEdit();

    await screen.findByRole("heading", { name: "Edit event" });
    await user.upload(screen.getByLabelText(/Event flyers/i), file);
    await user.click(screen.getByRole("button", { name: /Save Changes/i }));

    await waitFor(() => expect(updateOrganizerEvent).toHaveBeenCalledTimes(2));
    expect(uploadEventFlyers).toHaveBeenCalledWith({
      files: [file],
      ownerId: "user-1",
      eventId: "event-1",
    });
    expect(updateOrganizerEvent).toHaveBeenLastCalledWith("event-1", {
      image_url: "https://cdn.example.com/flyer.png",
      image_urls: ["https://cdn.example.com/flyer.png", "https://cdn.example.com/new-flyer.png"],
    });
  });

  it("removes new uploads when attaching them fails", async () => {
    const user = userEvent.setup();
    vi.mocked(uploadEventFlyers).mockResolvedValue([
      { path: "user-1/event-1/test.png", url: "https://cdn.example.com/new-flyer.png" },
    ]);
    vi.mocked(updateOrganizerEvent)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("temporary"));

    renderEdit();

    await screen.findByRole("heading", { name: "Edit event" });
    await user.upload(
      screen.getByLabelText(/Event flyers/i),
      new File(["test"], "test.png", { type: "image/png" })
    );
    await user.click(screen.getByRole("button", { name: /Save Changes/i }));

    await waitFor(() =>
      expect(removeEventFlyer).toHaveBeenCalledWith("https://cdn.example.com/new-flyer.png")
    );
    expect(removeEventFlyer).not.toHaveBeenCalledWith("https://cdn.example.com/flyer.png");
  });

  it("shows the empty dropzone when the event has no flyers", async () => {
    vi.mocked(useMyOrganizerEvents).mockReturnValue({
      events: [{ ...baseEvent, image_url: null, image_urls: null }],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });

    renderEdit();

    expect(await screen.findByText(/Drop your flyers here/i)).toBeInTheDocument();
  });

  it("manager can edit event", async () => {
    vi.mocked(useMyOrganizers).mockReturnValue({
      data: [
        {
          organizerId: "org-1",
          organizerName: "Boston Salsa Collective",
          organizerSlug: "boston-salsa",
          organizerStatus: "active",
          memberRole: "manager",
        },
      ],
      isLoading: false,
    });
    vi.mocked(assertOrganizerAccess).mockResolvedValue({
      organizerId: "org-1",
      organizerName: "Boston Salsa Collective",
      organizerSlug: "boston-salsa",
      organizerStatus: "active",
      memberRole: "manager",
    });

    renderEdit();

    expect(await screen.findByRole("heading", { name: "Edit event" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Save Changes/i })).toBeInTheDocument();
  });

  describe("publishing a draft", () => {
    const draftEvent = { ...baseEvent, status: "draft" as const };

    function useEvent(event: DatabaseEvent) {
      vi.mocked(useMyOrganizerEvents).mockReturnValue({
        events: [event],
        isLoading: false,
        error: null,
        refetch: vi.fn(),
      });
    }

    it("is not offered for an event that is already published", async () => {
      renderEdit();
      await screen.findByRole("heading", { name: "Edit event" });
      expect(screen.queryByRole("button", { name: "Publish Event" })).not.toBeInTheDocument();
    });

    it("is not offered to a member without write access", async () => {
      useEvent(draftEvent);
      vi.mocked(assertOrganizerAccess).mockResolvedValue({
        organizerId: "org-1",
        organizerName: "Boston Salsa Collective",
        organizerSlug: "boston-salsa",
        organizerStatus: "active",
        memberRole: "editor",
      });
      renderEdit();
      await screen.findByRole("heading", { name: /don't have edit access/i });
      expect(screen.queryByRole("button", { name: "Publish Event" })).not.toBeInTheDocument();
    });

    it("blocks publishing while there are unsaved edits", async () => {
      useEvent(draftEvent);
      const user = userEvent.setup();
      renderEdit();
      const title = await screen.findByDisplayValue("Havana Fridays");
      await user.type(title, " Deluxe");
      await acknowledgeResponsibilities(user);
      await user.click(screen.getByRole("button", { name: "Publish Event" }));

      expect(await screen.findByRole("alert")).toHaveTextContent(/save your changes first/i);
      expect(publishOrganizerEvent).not.toHaveBeenCalled();
    });

    it("U4 responsibility checklist publishes the draft only after all checks", async () => {
      const refetch = vi.fn().mockResolvedValue({ data: [{ ...draftEvent, status: "approved" }] });
      vi.mocked(useMyOrganizerEvents).mockReturnValue({
        events: [draftEvent],
        isLoading: false,
        error: null,
        refetch,
      });
      publishOrganizerEvent.mockResolvedValue(undefined);
      const user = userEvent.setup();
      renderEdit();
      await screen.findByDisplayValue("Havana Fridays");
      expect(screen.getByRole("button", { name: "Publish Event" })).toBeDisabled();
      for (const [,label] of EVENT_RESPONSIBILITIES) expect(screen.getByLabelText(label)).not.toBeChecked();
      await acknowledgeResponsibilities(user);
      await user.click(screen.getByRole("button", { name: "Publish Event" }));

      // A confirmed publish opens the event page, which carries the share controls.
      expect(await screen.findByText("Host Event Detail")).toBeInTheDocument();
      expect(publishOrganizerEvent).toHaveBeenCalledWith("event-1", { admission_payments: true, signup_counts: true, guest_notices: true, version: "2026-11-14" });
      expect(updateOrganizerEvent).not.toHaveBeenCalled();
      expect(refetch).toHaveBeenCalled();
    });

    it("offers no public link when the server does not yet show the event as public", async () => {
      const refetch = vi.fn().mockResolvedValue({ data: [draftEvent] });
      vi.mocked(useMyOrganizerEvents).mockReturnValue({ events: [draftEvent], isLoading: false, error: null, refetch });
      publishOrganizerEvent.mockResolvedValue(undefined);
      const user = userEvent.setup();
      renderEdit();
      await screen.findByDisplayValue("Havana Fridays");
      await acknowledgeResponsibilities(user);
      await user.click(screen.getByRole("button", { name: "Publish Event" }));

      expect(await screen.findByRole("status")).toHaveTextContent(/couldn't confirm the event is public/i);
      expect(screen.getByRole("link", { name: "Open event" })).toHaveAttribute("href", "/host/events/event-1");
      expect(screen.queryByRole("link", { name: /public event/i })).not.toBeInTheDocument();
      expect(publishOrganizerEvent).toHaveBeenCalledTimes(1);
    });

    it("saving changes never publishes", async () => {
      useEvent(draftEvent);
      const user = userEvent.setup();
      renderEdit();
      await screen.findByDisplayValue("Havana Fridays");
      await user.click(screen.getByRole("button", { name: /Save Changes/i }));
      await waitFor(() => expect(updateOrganizerEvent).toHaveBeenCalled());
      expect(publishOrganizerEvent).not.toHaveBeenCalled();
    });

    it("shows the error and keeps the draft when publishing fails", async () => {
      useEvent(draftEvent);
      publishOrganizerEvent.mockRejectedValue(new Error("boom"));
      const user = userEvent.setup();
      renderEdit();
      await screen.findByDisplayValue("Havana Fridays");
      await acknowledgeResponsibilities(user);
      await user.click(screen.getByRole("button", { name: "Publish Event" }));

      expect(await screen.findByRole("alert")).toHaveTextContent(/still a draft/i);
      expect(screen.getByRole("button", { name: "Publish Event" })).toBeEnabled();
      expect(screen.queryByRole("link", { name: "View public event" })).not.toBeInTheDocument();
    });

    it("explains a permission denial", async () => {
      useEvent(draftEvent);
      publishOrganizerEvent.mockRejectedValue(
        new Error("active owner or manager membership required")
      );
      const user = userEvent.setup();
      renderEdit();
      await screen.findByDisplayValue("Havana Fridays");
      await acknowledgeResponsibilities(user);
      await user.click(screen.getByRole("button", { name: "Publish Event" }));

      expect(await screen.findByRole("alert")).toHaveTextContent(/permission to publish/i);
    });
  });
});
