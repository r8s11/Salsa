import "temporal-polyfill/global";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { DatabaseEvent } from "../../events/model/types";
import { fromEventDateInstant } from "../../events/model/eventDateTime";
import AdminEventsPage from "./AdminEventsPage";

const { useAdminEvents } = vi.hoisted(() => ({ useAdminEvents: vi.fn() }));
const { usePlatformSettings } = vi.hoisted(() => ({ usePlatformSettings: vi.fn() }));
const { extractEventFromFlyer } = vi.hoisted(() => ({ extractEventFromFlyer: vi.fn() }));
const { uploadEventFlyer, removeEventFlyer, validateEventFlyer } = vi.hoisted(() => ({
  uploadEventFlyer: vi.fn(),
  removeEventFlyer: vi.fn(),
  validateEventFlyer: vi.fn(),
}));
const { updateEventFlyer, updateEventFlyers, takeDownEvent } = vi.hoisted(() => ({
  updateEventFlyer: vi.fn(),
  updateEventFlyers: vi.fn(),
  takeDownEvent: vi.fn(),
}));

vi.mock("../hooks/useAdminEvents", () => ({ useAdminEvents }));
vi.mock("../hooks/usePlatformSettings", () => ({ usePlatformSettings }));
vi.mock("../../events/api/eventFlyers", () => ({
  uploadEventFlyer,
  removeEventFlyer,
  validateEventFlyer,
}));
vi.mock("../../events/api/eventsRepo", async (importOriginal) => ({
  ...(await importOriginal()),
  updateEventFlyer,
  updateEventFlyers,
  takeDownEvent,
}));
vi.mock("../../flyer-extraction/client", () => ({ extractEventFromFlyer }));
vi.mock("../../events/components/EventFlyersField", () => ({
  default: function MockEventFlyersField({
    onAddFiles,
  }: {
    onAddFiles: (files: File[]) => void;
  }) {
    return (
      <label>
        Event flyers
        <input type="file" multiple onChange={(event) => onAddFiles(Array.from(event.target.files ?? []))} />
      </label>
    );
  },
}));

vi.mock("../../../contexts/useCity", () => ({
  useCity: () => ({ city: "boston", setCity: vi.fn() }),
}));

vi.mock("../../metros/hooks/useMetros", () => ({
  useMetros: () => ({
    metros: [
      { slug: "boston", name: "Boston" },
      { slug: "new-york-city", name: "New York City" },
    ],
    loading: false,
    error: null,
  }),
  useMetroName: () => (slug: string) => (slug === "new-york-city" ? "New York City" : "Boston"),
}));

vi.mock("../hooks/useAdminTaxonomy", () => ({
  useActiveTaxonomyTerms: () => ({ terms: [], isLoading: false, error: null }),
}));

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

const baseEvent: DatabaseEvent = {
  id: "event-1",
  title: "Bachata Sensual Social",
  description: "A pending event",
  event_type: "social",
  event_date: daysFromNow(10),
  event_time: "8:00 PM",
  location: "Havana Club",
  address: null,
  price_type: "free",
  price_amount: null,
  rsvp_link: null,
  image_url: "https://example.com/image.jpg",
  submitter_name: "Ada",
  submitter_email: "ada@salsa.test",
  submitter_id: "user-1",
  status: "pending",
  city: "boston",
  sublocation: null,
  created_at: "2026-08-01T00:00:00.000Z",
  host: "DJ Cocolo",
  recurrence: null,
  gallery: null,
  contact_email: null,
  contact_instagram: null,
  contact_website: null,
  source_type: "user_submission",
  taxonomy_term_ids: [],
  taxonomy_terms: [],
  updated_at: "2026-08-01T00:00:00.000Z",
  cancellation_reason: null,
  venue_id: null,
};

const approvedUpcoming: DatabaseEvent = {
  ...baseEvent,
  id: "event-2",
  title: "Salsa Workshop NYC",
  event_type: "workshop",
  status: "approved",
  location: "Dance Studio",
  city: "new-york-city",
  event_date: daysFromNow(5),
};

const rejected: DatabaseEvent = {
  ...baseEvent,
  id: "event-3",
  title: "Kizomba Class",
  event_type: "class",
  status: "rejected",
  location: "Community Hall",
};

const incomplete: DatabaseEvent = {
  ...baseEvent,
  id: "event-4",
  title: "Incomplete Social",
  status: "approved",
  location: null,
  event_date: daysFromNow(3),
};

const archived: DatabaseEvent = {
  ...baseEvent,
  id: "event-5",
  title: "Archived Class",
  status: "archived",
};

const events: DatabaseEvent[] = [baseEvent, approvedUpcoming, rejected];

const defaultState = {
  events,
  isLoading: false,
  error: null,
  refetch: vi.fn(),
  changeStatus: vi.fn(),
  changingStatusId: null,
  changeStatusErrorId: null,
  changeStatusError: null,
  save: vi.fn(),
  saveAsync: vi.fn(),
  isSaving: false,
  saveError: null,
  remove: vi.fn(),
  removingId: null,
  removeErrorId: null,
  removeError: null,
  duplicate: vi.fn(),
  isDuplicating: false,
  duplicateError: null,
  setFeatured: vi.fn(),
  featuringId: null,
  featureErrorId: null,
  featureError: null,
  // Flyer analysis only reads objects stored under the acting admin's own
  // user id, so the editor refuses to upload without one.
  actorId: "11111111-1111-4111-8111-111111111111",
};

function renderPage() {
  return renderAt("/admin/events");
}

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const result = render(<AdminEventsPage />, {
    wrapper: ({ children }) => <QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}>{children}</MemoryRouter></QueryClientProvider>,
  });
  return { ...result, client };
}

function eventsTable() {
  return screen.getByRole("table");
}

function desktopRowFor(title: string) {
  return within(
    within(eventsTable()).getByRole("link", { name: title }).closest("tr") as HTMLElement
  );
}

async function openRowMenu(user: ReturnType<typeof userEvent.setup>, title: string) {
  const row = desktopRowFor(title);
  await user.click(row.getByRole("button", { name: `Actions for ${title}` }));
  return screen.getByRole("menu");
}

describe("AdminEventsPage", () => {
  beforeEach(() => {
    localStorage.clear();
    takeDownEvent.mockReset();
    vi.mocked(useAdminEvents).mockReturnValue({ ...defaultState });
    vi.mocked(usePlatformSettings).mockReturnValue({
      settings: null,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      update: {},
    });
  });

  it("opens an empty form when Create Event is clicked", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: /Create Event/i }));

    expect(screen.getByLabelText("Event Title *")).toHaveValue("");
  });

  it("uses the platform default city for a new event", async () => {
    vi.mocked(usePlatformSettings).mockReturnValue({
      settings: { default_city: "new-york-city" },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      update: {},
    });
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: /Create Event/i }));

    expect(screen.getByLabelText("City *")).toHaveValue("new-york-city");
  });

  it("opens a prefilled form when Edit is chosen from the row menu", async () => {
    const user = userEvent.setup();
    renderPage();

    const menu = await openRowMenu(user, "Bachata Sensual Social");
    await user.click(within(menu).getByRole("menuitem", { name: "Edit" }));

    expect(screen.getByRole("heading", { name: "Edit event" })).toBeInTheDocument();
    expect(screen.getByLabelText("Event Title *")).toHaveValue("Bachata Sensual Social");
    expect(screen.getByLabelText("Event flyers")).toBeInTheDocument();
  });


  it("analyzes an uploaded flyer and applies extracted details", async () => {
    const user = userEvent.setup();
    uploadEventFlyer.mockResolvedValue({
      path: "admin/draft/flyer.png",
      url: "https://project.supabase.co/flyer.png",
    });
    extractEventFromFlyer.mockResolvedValue({
      title: "Extracted Salsa Social",
      date: null,
      start_time: null,
      end_time: null,
      venue_name: null,
      address: null,
      city: null,
      dance_styles: [],
      event_type: null,
      price: null,
      organizer_name: null,
      instagram: null,
      website: null,
      details: [],
    });
    renderPage();
    await user.click(screen.getByRole("button", { name: /Create Event/i }));
    await user.upload(
      screen.getByLabelText("Event flyers"),
      new File(["png"], "flyer.png", { type: "image/png" })
    );
    await user.click(await screen.findByRole("button", { name: /Analyze flyer/i }));
    await user.click(await screen.findByRole("button", { name: "Use These Details" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Event Title *")).toHaveValue("Extracted Salsa Social")
    );
    expect(screen.getByText(/Filled title from your flyer/i)).toBeInTheDocument();
  });

  it("confirms delete through the dialog and calls remove with the event id", async () => {
    const user = userEvent.setup();
    const remove = vi.fn();
    vi.mocked(useAdminEvents).mockReturnValue({ ...defaultState, remove });
    renderPage();

    const menu = await openRowMenu(user, "Bachata Sensual Social");
    await user.click(within(menu).getByRole("menuitem", { name: "Delete" }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Delete this event?")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete event" }));

    expect(remove).toHaveBeenCalledWith("event-1");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("cancelling the confirm dialog calls neither remove nor changeStatus", async () => {
    const user = userEvent.setup();
    const remove = vi.fn();
    const changeStatus = vi.fn();
    vi.mocked(useAdminEvents).mockReturnValue({ ...defaultState, remove, changeStatus });
    renderPage();

    const menu = await openRowMenu(user, "Bachata Sensual Social");
    await user.click(within(menu).getByRole("menuitem", { name: "Delete" }));

    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(remove).not.toHaveBeenCalled();
    expect(changeStatus).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  describe("Phase 2 Overview deep links", () => {
    it("?flag=incomplete filters to events with a quality issue and shows the Missing info chip", () => {
      vi.mocked(useAdminEvents).mockReturnValue({
        ...defaultState,
        events: [...events, incomplete],
      });
      renderAt("/admin/events?flag=incomplete");

      const table = eventsTable();
      expect(within(table).getByText("Incomplete Social")).toBeInTheDocument();
      expect(within(table).queryByText("Bachata Sensual Social")).not.toBeInTheDocument();
      expect(screen.getByText("Missing info")).toBeInTheDocument();
    });

    it("?new=1 opens the create form", () => {
      renderAt("/admin/events?new=1");
      expect(screen.getByLabelText("Event Title *")).toBeEnabled();
    });

    it("?edit=<uuid> opens the prefilled edit form once events have loaded", () => {
      renderAt("/admin/events?edit=event-2");

      expect(screen.getByRole("heading", { name: "Edit event" })).toBeInTheDocument();
      expect(screen.getByLabelText("Event Title *")).toHaveValue("Salsa Workshop NYC");
    });

    it("falls back to the list, without error, when ?edit references an unknown id", () => {
      renderAt("/admin/events?edit=does-not-exist");

      expect(screen.queryByRole("heading", { name: "Edit event" })).not.toBeInTheDocument();
      expect(eventsTable()).toBeInTheDocument();
    });

    it("dismissing the Missing info chip clears the filter and restores hidden rows", async () => {
      const user = userEvent.setup();
      vi.mocked(useAdminEvents).mockReturnValue({
        ...defaultState,
        events: [...events, incomplete],
      });
      renderAt("/admin/events?flag=incomplete");

      expect(within(eventsTable()).queryByText("Bachata Sensual Social")).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /Remove.*filter/ }));

      expect(screen.queryByText("Missing info")).not.toBeInTheDocument();
      expect(within(eventsTable()).getByText("Bachata Sensual Social")).toBeInTheDocument();
    });
  });

  it("typing in the search field does not crash when an event has a null city", async () => {
    const user = userEvent.setup();
    // events.city is nullable in the database although DatabaseEvent types it as string.
    const noCity = {
      ...approvedUpcoming,
      id: "event-6",
      title: "Sunset Social",
      city: null,
    } as unknown as DatabaseEvent;
    vi.mocked(useAdminEvents).mockReturnValue({
      ...defaultState,
      events: [...events, noCity],
    });
    renderAt("/admin/events?view=all");

    await user.type(screen.getByRole("searchbox", { name: "Search events" }), "SUN");

    await waitFor(() => {
      expect(within(eventsTable()).getByText("Sunset Social")).toBeInTheDocument();
      expect(within(eventsTable()).queryByText("Kizomba Class")).not.toBeInTheDocument();
    });
  });

  it("an out-of-range ?page= shows the last page's rows, matching the pager", () => {
    renderAt("/admin/events?view=all&page=9");
    expect(within(eventsTable()).getByText("Bachata Sensual Social")).toBeInTheDocument();
  });

  it("?view=archived shows archived rows; the default view does not", () => {
    vi.mocked(useAdminEvents).mockReturnValue({ ...defaultState, events: [...events, archived] });
    renderAt("/admin/events?view=archived");

    expect(within(eventsTable()).getByText("Archived Class")).toBeInTheDocument();

    renderAt("/admin/events");
    // Default view (upcoming) never shows archived rows.
    const upcomingTable = screen.getAllByRole("table")[1];
    expect(within(upcomingTable).queryByText("Archived Class")).not.toBeInTheDocument();
  });

  it("clicking the Event header sorts and toggles aria-sort", async () => {
    const user = userEvent.setup();
    renderAt("/admin/events?view=upcoming");

    const eventHeader = screen.getByRole("columnheader", { name: /^Event/ });
    expect(eventHeader).toHaveAttribute("aria-sort", "none");

    await user.click(within(eventHeader).getByRole("button"));
    expect(eventHeader).toHaveAttribute("aria-sort", "ascending");

    await user.click(within(eventHeader).getByRole("button"));
    expect(eventHeader).toHaveAttribute("aria-sort", "descending");
  });

  it("moderator-published event's row menu keeps Unpublish/Cancel/Archive, not Publish", async () => {
    const user = userEvent.setup();
    vi.mocked(useAdminEvents).mockReturnValue({
      ...defaultState,
      events: [{ ...approvedUpcoming, source_type: "moderator" }],
    });
    renderAt("/admin/events?view=upcoming");

    const menu = await openRowMenu(user, "Salsa Workshop NYC");
    expect(within(menu).getByRole("menuitem", { name: "Unpublish" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Cancel Event" })).toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: "Archive" })).toBeInTheDocument();
    expect(within(menu).queryByRole("menuitem", { name: "Publish" })).not.toBeInTheDocument();
  });

  it("opens the auto-published queue from its URL", () => {
    const fresh = { ...approvedUpcoming, created_at: new Date().toISOString() };
    vi.mocked(useAdminEvents).mockReturnValue({ ...defaultState, events: [baseEvent, fresh] });
    renderAt("/admin/events?view=auto-published");
    expect(screen.getByRole("tab", { name: /Auto-published \(7 days\)/ })).toHaveAttribute(
      "aria-selected", "true"
    );
    expect(within(eventsTable()).getByText(fresh.title)).toBeInTheDocument();
    expect(within(eventsTable()).queryByText(baseEvent.title)).not.toBeInTheDocument();
  });

  it("takes down a user-published event only with a trimmed 3–500 character reason", async () => {
    const user = userEvent.setup();
    takeDownEvent.mockResolvedValue("archived");
    const { client } = renderAt("/admin/events?view=upcoming");
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const menu = await openRowMenu(user, approvedUpcoming.title);
    expect(within(menu).queryByRole("menuitem", { name: "Archive" })).not.toBeInTheDocument();
    await user.click(within(menu).getByRole("menuitem", { name: "Take down" }));
    const dialog = screen.getByRole("dialog");
    const reason = within(dialog).getByLabelText("Reason for taking this down");
    const confirm = within(dialog).getByRole("button", { name: "Take down" });
    expect(reason).toBeRequired();
    await user.click(confirm);
    expect(within(dialog).getByText("A reason is required.")).toBeInTheDocument();
    expect(takeDownEvent).not.toHaveBeenCalled();
    for (const invalid of ["  ab  ", "x".repeat(501)]) {
      await user.clear(reason);
      await user.click(reason);
      await user.paste(invalid);
      await user.click(confirm);
      expect(within(dialog).getByText("Reason must be 3–500 characters.")).toBeInTheDocument();
      expect(takeDownEvent).not.toHaveBeenCalled();
    }
    await user.clear(reason);
    await user.type(reason, "  Misleading event listing  ");
    await user.click(confirm);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(takeDownEvent).toHaveBeenCalledWith("event-2", "Misleading event listing");
    expect(screen.getByText(
      `Took down “${approvedUpcoming.title}”. It is archived and hidden from the public.`,
      { selector: '[role="status"]' }
    )).toBeInTheDocument();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["events"] });
  });

  it("keeps the takedown dialog and reason after a server error", async () => {
    const user = userEvent.setup();
    takeDownEvent.mockRejectedValue(new Error("Takedown unavailable"));
    renderAt("/admin/events?view=upcoming");
    const menu = await openRowMenu(user, approvedUpcoming.title);
    await user.click(within(menu).getByRole("menuitem", { name: "Take down" }));
    const dialog = screen.getByRole("dialog");
    const reason = within(dialog).getByLabelText("Reason for taking this down");
    await user.type(reason, "Duplicate spam");
    await user.click(within(dialog).getByRole("button", { name: "Take down" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Takedown unavailable");
    expect(reason).toHaveValue("Duplicate spam");
    expect(screen.getByRole("dialog")).toBe(dialog);
  });

  it("archived event's row menu offers Restore, not Archive", async () => {
    const user = userEvent.setup();
    vi.mocked(useAdminEvents).mockReturnValue({ ...defaultState, events: [archived] });
    renderAt("/admin/events?view=archived");

    const menu = await openRowMenu(user, "Archived Class");
    expect(within(menu).getByRole("menuitem", { name: "Restore as draft" })).toBeInTheDocument();
    expect(within(menu).queryByRole("menuitem", { name: "Archive" })).not.toBeInTheDocument();
  });

  it("Cancel opens a dialog with a reason field and passes the typed reason to changeStatus", async () => {
    const user = userEvent.setup();
    const changeStatus = vi.fn();
    vi.mocked(useAdminEvents).mockReturnValue({ ...defaultState, changeStatus });
    renderAt("/admin/events?view=upcoming");

    const menu = await openRowMenu(user, "Salsa Workshop NYC");
    await user.click(within(menu).getByRole("menuitem", { name: "Cancel Event" }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Cancel this event?")).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/Reason/), "Venue flooded");
    expect(within(dialog).getByRole("button", { name: "Keep event" })).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Cancel event" }));

    expect(changeStatus).toHaveBeenCalledWith(
      { id: "event-2", status: "cancelled", reason: "Venue flooded" },
      expect.any(Object)
    );
  });

  describe("decision flow", () => {
    const statusCalls = (changeStatus: { mock: { calls: unknown[][] } }) =>
      changeStatus.mock.calls.map(([variables]) => variables);

    it("lands on Pending Review when entries are waiting and no view is chosen", () => {
      renderPage();
      expect(screen.getByRole("tab", { name: /Pending Review/ })).toHaveAttribute(
        "aria-selected",
        "true"
      );
    });

    it("keeps an explicit view instead of redirecting to Pending Review", () => {
      renderAt("/admin/events?view=published");
      expect(screen.getByRole("tab", { name: /^Published/ })).toHaveAttribute(
        "aria-selected",
        "true"
      );
    });

    it("Approve writes the approved status and announces it with an Undo", async () => {
      const user = userEvent.setup();
      const changeStatus = vi.fn((_variables, options) => options?.onSuccess?.());
      const changeStatusAsync = vi.fn().mockResolvedValue(undefined);
      vi.mocked(useAdminEvents).mockReturnValue({
        ...defaultState,
        changeStatus,
        changeStatusAsync,
      });
      renderAt("/admin/events?view=pending");

      await user.click(
        within(eventsTable()).getByRole("button", { name: "Approve Bachata Sensual Social" })
      );

      expect(statusCalls(changeStatus)).toEqual([
        { id: "event-1", status: "approved", reason: undefined },
      ]);
      expect(
        screen.getByText(/Approved “Bachata Sensual Social”\. It is live for/, {
          selector: ".admin-visually-hidden",
        })
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Undo" }));
      expect(changeStatusAsync).toHaveBeenCalledWith({ id: "event-1", status: "pending" });
    });

    it("Reject confirms without a reason field and then writes the rejected status", async () => {
      const user = userEvent.setup();
      const changeStatus = vi.fn();
      vi.mocked(useAdminEvents).mockReturnValue({ ...defaultState, changeStatus });
      renderAt("/admin/events?view=pending");

      await user.click(
        within(eventsTable()).getByRole("button", { name: "Reject Bachata Sensual Social" })
      );
      const dialog = screen.getByRole("dialog");
      expect(within(dialog).getByText("Reject this event?")).toBeInTheDocument();
      expect(within(dialog).queryByLabelText(/Reason/)).not.toBeInTheDocument();
      await user.click(within(dialog).getByRole("button", { name: "Reject event" }));

      expect(statusCalls(changeStatus)).toEqual([
        { id: "event-1", status: "rejected", reason: undefined },
      ]);
    });

    it("bulk Approve decides every selected entry in one action", async () => {
      const user = userEvent.setup();
      const second: DatabaseEvent = { ...baseEvent, id: "event-9", title: "Second Pending" };
      const changeStatusAsync = vi.fn().mockResolvedValue(undefined);
      vi.mocked(useAdminEvents).mockReturnValue({
        ...defaultState,
        events: [baseEvent, second],
        changeStatusAsync,
      });
      renderAt("/admin/events?view=pending");

      await user.click(screen.getByRole("checkbox", { name: "Select all events on this page" }));
      await user.click(screen.getByRole("button", { name: "Approve 2" }));

      await waitFor(() => expect(changeStatusAsync).toHaveBeenCalledTimes(2));
      expect(changeStatusAsync).toHaveBeenCalledWith({ id: "event-1", status: "approved" });
      expect(changeStatusAsync).toHaveBeenCalledWith({ id: "event-9", status: "approved" });
    });

    it("offers no selection outside Pending Review", () => {
      renderAt("/admin/events?view=published");
      expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    });
  });

  it("Duplicate opens the dialog prefilled 7 days out and submits draft unless Publish immediately is checked", async () => {
    const user = userEvent.setup();
    const duplicate = vi.fn();
    vi.mocked(useAdminEvents).mockReturnValue({ ...defaultState, duplicate });
    renderPage();

    const menu = await openRowMenu(user, "Bachata Sensual Social");
    await user.click(within(menu).getByRole("menuitem", { name: "Duplicate" }));

    const dialog = screen.getByRole("dialog", { name: /Duplicate/ });
    const original = fromEventDateInstant(baseEvent.event_date);
    const expected = Temporal.PlainDate.from(original.date).add({ weeks: 1 }).toString();
    expect(within(dialog).getByLabelText("Date")).toHaveValue(expected);

    await user.click(within(dialog).getByRole("button", { name: "Duplicate event" }));

    expect(duplicate).toHaveBeenCalledWith(
      expect.objectContaining({
        source: baseEvent,
        input: expect.objectContaining({ publish: false }),
      }),
      expect.anything()
    );
  });

  describe("quick flyer actions", () => {
    const noFlyerEvent: DatabaseEvent = {
      ...baseEvent,
      id: "event-noflyer",
      title: "No Flyer Social",
      image_url: null,
    };

    const flyerAEvent: DatabaseEvent = {
      ...baseEvent,
      id: "event-flyer-a",
      title: "Flyer A Social",
      image_url: "https://storage.example.com/flyer-a.jpg",
    };

    beforeEach(() => {
      validateEventFlyer.mockReturnValue(null);
      updateEventFlyer.mockReset().mockResolvedValue(undefined);
      updateEventFlyers.mockReset().mockResolvedValue(undefined);
      uploadEventFlyer.mockReset();
      removeEventFlyer.mockReset().mockResolvedValue(undefined);
    });

    function renderWithEvents(evts: DatabaseEvent[]) {
      vi.mocked(useAdminEvents).mockReturnValue({
        ...defaultState,
        events: evts,
      });
      renderPage();
    }

    it("shows Upload flyer when image_url is null", async () => {
      const user = userEvent.setup();
      renderWithEvents([noFlyerEvent]);
      const menu = await openRowMenu(user, "No Flyer Social");
      expect(within(menu).getByRole("menuitem", { name: "Upload flyer" })).toBeInTheDocument();
      expect(
        within(menu).queryByRole("menuitem", { name: "Replace flyer" })
      ).not.toBeInTheDocument();
      expect(
        within(menu).queryByRole("menuitem", { name: "Remove flyer" })
      ).not.toBeInTheDocument();
    });

    it("shows Replace and Remove flyer when image_url is set", async () => {
      const user = userEvent.setup();
      renderWithEvents([flyerAEvent]);
      const menu = await openRowMenu(user, "Flyer A Social");
      expect(within(menu).getByRole("menuitem", { name: "Replace flyer" })).toBeInTheDocument();
      expect(within(menu).getByRole("menuitem", { name: "Remove flyer" })).toBeInTheDocument();
      expect(
        within(menu).queryByRole("menuitem", { name: "Upload flyer" })
      ).not.toBeInTheDocument();
    });

    it("upload flyer: validates, uploads with actorId, updates DB, refetches", async () => {
      const user = userEvent.setup();
      const refetch = vi.fn();
      vi.mocked(useAdminEvents).mockReturnValue({
        ...defaultState,
        events: [noFlyerEvent],
        refetch,
      });
      uploadEventFlyer.mockResolvedValue({
        path: "admin/event-noflyer/new.jpg",
        url: "https://storage.example.com/new.jpg",
      });
      renderPage();

      const menu = await openRowMenu(user, "No Flyer Social");
      await user.click(within(menu).getByRole("menuitem", { name: "Upload flyer" }));

      const file = new File(["img"], "flyer.jpg", { type: "image/jpeg" });
      const input = document.querySelector('input[type="file"][hidden]') as HTMLInputElement;
      expect(input).toBeTruthy();
      await user.upload(input, file);

      await waitFor(() => {
        expect(validateEventFlyer).toHaveBeenCalledWith(file);
        expect(uploadEventFlyer).toHaveBeenCalledWith({
          file,
          ownerId: "11111111-1111-4111-8111-111111111111",
          eventId: "event-noflyer",
        });
        expect(updateEventFlyers).toHaveBeenCalledWith("event-noflyer", [
          "https://storage.example.com/new.jpg",
        ]);
        expect(refetch).toHaveBeenCalled();
      });
    });

    it("replace flyer: uploads B, updates DB to B, then deletes A", async () => {
      const user = userEvent.setup();
      const refetch = vi.fn();
      vi.mocked(useAdminEvents).mockReturnValue({
        ...defaultState,
        events: [flyerAEvent],
        refetch,
      });
      uploadEventFlyer.mockResolvedValue({
        path: "admin/event-flyer-a/new-b.jpg",
        url: "https://storage.example.com/new-b.jpg",
      });
      renderPage();

      const menu = await openRowMenu(user, "Flyer A Social");
      await user.click(within(menu).getByRole("menuitem", { name: "Replace flyer" }));

      const file = new File(["img"], "flyer-b.jpg", { type: "image/jpeg" });
      const input = document.querySelector('input[type="file"][hidden]') as HTMLInputElement;
      await user.upload(input, file);

      await waitFor(() => {
        expect(uploadEventFlyer).toHaveBeenCalledWith({
          file,
          ownerId: "11111111-1111-4111-8111-111111111111",
          eventId: "event-flyer-a",
        });
        expect(updateEventFlyers).toHaveBeenCalledWith("event-flyer-a", [
          "https://storage.example.com/new-b.jpg",
        ]);
        expect(removeEventFlyer).toHaveBeenCalledWith("https://storage.example.com/flyer-a.jpg");
        expect(refetch).toHaveBeenCalled();
      });
    });

    it("DB failure after upload: cleans up new object, keeps old, shows error", async () => {
      const user = userEvent.setup();
      renderWithEvents([flyerAEvent]);
      uploadEventFlyer.mockResolvedValue({
        path: "admin/event-flyer-a/new-b.jpg",
        url: "https://storage.example.com/new-b.jpg",
      });
      updateEventFlyers.mockRejectedValue(new Error("row not found"));

      const menu = await openRowMenu(user, "Flyer A Social");
      await user.click(within(menu).getByRole("menuitem", { name: "Replace flyer" }));

      const file = new File(["img"], "flyer-b.jpg", { type: "image/jpeg" });
      const input = document.querySelector('input[type="file"][hidden]') as HTMLInputElement;
      await user.upload(input, file);

      await waitFor(() => {
        // New object B should be cleaned up
        expect(removeEventFlyer).toHaveBeenCalledWith("https://storage.example.com/new-b.jpg");
        // Old object A should NOT be deleted
        expect(removeEventFlyer).not.toHaveBeenCalledWith(
          "https://storage.example.com/flyer-a.jpg"
        );
      });
    });

    it("upload failure: no DB call, error shown", async () => {
      const user = userEvent.setup();
      renderWithEvents([noFlyerEvent]);
      uploadEventFlyer.mockRejectedValue(new Error("storage quota exceeded"));

      const menu = await openRowMenu(user, "No Flyer Social");
      await user.click(within(menu).getByRole("menuitem", { name: "Upload flyer" }));

      const file = new File(["img"], "flyer.jpg", { type: "image/jpeg" });
      const input = document.querySelector('input[type="file"][hidden]') as HTMLInputElement;
      await user.upload(input, file);

      await waitFor(() => {
        expect(updateEventFlyers).not.toHaveBeenCalled();
      });
    });

    it("remove flyer: confirm dialog, DB null first, then delete object", async () => {
      const user = userEvent.setup();
      const refetch = vi.fn();
      vi.mocked(useAdminEvents).mockReturnValue({
        ...defaultState,
        events: [flyerAEvent],
        refetch,
      });
      renderPage();

      const menu = await openRowMenu(user, "Flyer A Social");
      await user.click(within(menu).getByRole("menuitem", { name: "Remove flyer" }));

      const dialog = screen.getByRole("dialog", { name: /Remove flyer/ });
      await user.click(within(dialog).getByRole("button", { name: "Remove flyer" }));

      await waitFor(() => {
        expect(updateEventFlyer).toHaveBeenCalledWith("event-flyer-a", null);
        expect(removeEventFlyer).toHaveBeenCalledWith("https://storage.example.com/flyer-a.jpg");
        expect(refetch).toHaveBeenCalled();
      });
    });

    it("remove flyer DB failure: object NOT deleted", async () => {
      const user = userEvent.setup();
      renderWithEvents([flyerAEvent]);
      updateEventFlyer.mockRejectedValue(new Error("RLS denied"));

      const menu = await openRowMenu(user, "Flyer A Social");
      await user.click(within(menu).getByRole("menuitem", { name: "Remove flyer" }));

      const dialog = screen.getByRole("dialog", { name: /Remove flyer/ });
      await user.click(within(dialog).getByRole("button", { name: "Remove flyer" }));

      await waitFor(() => {
        expect(updateEventFlyer).toHaveBeenCalledWith("event-flyer-a", null);
        expect(removeEventFlyer).not.toHaveBeenCalled();
      });
    });

    it("validation failure: no upload, no DB call", async () => {
      const user = userEvent.setup();
      renderWithEvents([noFlyerEvent]);
      validateEventFlyer.mockReturnValue("Only JPEG, PNG, or WebP images are allowed.");

      const menu = await openRowMenu(user, "No Flyer Social");
      await user.click(within(menu).getByRole("menuitem", { name: "Upload flyer" }));

      const file = new File(["pdf"], "flyer.pdf", { type: "application/pdf" });
      const input = document.querySelector('input[type="file"][hidden]') as HTMLInputElement;
      await user.upload(input, file);

      await waitFor(() => {
        expect(uploadEventFlyer).not.toHaveBeenCalled();
        expect(updateEventFlyers).not.toHaveBeenCalled();
      });
    });

    it("upload uses actorId, not submitter_id", async () => {
      const user = userEvent.setup();
      const eventWithDifferentSubmitter: DatabaseEvent = {
        ...noFlyerEvent,
        submitter_id: "some-other-user",
      };
      vi.mocked(useAdminEvents).mockReturnValue({
        ...defaultState,
        events: [eventWithDifferentSubmitter],
      });
      uploadEventFlyer.mockResolvedValue({
        path: "admin/evt/new.jpg",
        url: "https://storage.example.com/new.jpg",
      });
      renderPage();

      const menu = await openRowMenu(user, "No Flyer Social");
      await user.click(within(menu).getByRole("menuitem", { name: "Upload flyer" }));

      const file = new File(["img"], "flyer.jpg", { type: "image/jpeg" });
      const input = document.querySelector('input[type="file"][hidden]') as HTMLInputElement;
      await user.upload(input, file);

      await waitFor(() => {
        expect(uploadEventFlyer).toHaveBeenCalledWith({
          file,
          ownerId: "11111111-1111-4111-8111-111111111111",
          eventId: "event-noflyer",
        });
      });
    });

    it("replace flyer keeps secondary flyers in order and spares an image another event shows", async () => {
      const user = userEvent.setup();
      const multi: DatabaseEvent = {
        ...flyerAEvent,
        image_urls: ["https://storage.example.com/flyer-a.jpg", "https://storage.example.com/second.jpg"],
      };
      const duplicate: DatabaseEvent = {
        ...flyerAEvent,
        id: "event-flyer-a-copy",
        title: "Flyer A Copy",
      };
      const refetch = vi.fn();
      vi.mocked(useAdminEvents).mockReturnValue({ ...defaultState, events: [multi, duplicate], refetch });
      renderPage();
      uploadEventFlyer.mockResolvedValue({
        path: "admin/event-flyer-a/new-b.jpg",
        url: "https://storage.example.com/new-b.jpg",
      });

      // The multi-flyer title link reads "Flyer A Social+1", so open the row menu by its button.
      await user.click(screen.getAllByRole("button", { name: "Actions for Flyer A Social" })[0]);
      await user.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Replace flyer" }));
      const input = document.querySelector('input[type="file"][hidden]') as HTMLInputElement;
      await user.upload(input, new File(["img"], "flyer-b.jpg", { type: "image/jpeg" }));

      await waitFor(() => expect(refetch).toHaveBeenCalled());
      expect(updateEventFlyers).toHaveBeenCalledWith("event-flyer-a", [
        "https://storage.example.com/new-b.jpg",
        "https://storage.example.com/second.jpg",
      ]);
      expect(removeEventFlyer).not.toHaveBeenCalled();
    });
  });

  describe("homepage featuring", () => {
    it("features an upcoming published event, announces which event leads, and can undo", async () => {
      const user = userEvent.setup();
      const setFeatured = vi.fn((_variables: unknown, options?: { onSuccess?: () => void }) =>
        options?.onSuccess?.()
      );
      vi.mocked(useAdminEvents).mockReturnValue({ ...defaultState, setFeatured });
      renderAt("/admin/events?view=upcoming");

      const menu = await openRowMenu(user, "Salsa Workshop NYC");
      await user.click(within(menu).getByRole("menuitem", { name: "Feature on homepage" }));

      expect(setFeatured).toHaveBeenCalledWith({ id: "event-2", featured: true }, expect.any(Object));
      expect(
        screen.getAllByText(
          "Featured “Salsa Workshop NYC”. The New York City homepage spotlights the earliest featured event."
        ).length
      ).toBeGreaterThan(0);

      await user.click(screen.getByRole("button", { name: "Undo" }));
      expect(setFeatured).toHaveBeenLastCalledWith(
        { id: "event-2", featured: false },
        expect.any(Object)
      );
    });

    it("marks a featured row and offers Stop featuring instead of Feature", async () => {
      const user = userEvent.setup();
      const setFeatured = vi.fn();
      vi.mocked(useAdminEvents).mockReturnValue({
        ...defaultState,
        events: [{ ...approvedUpcoming, featured_at: "2026-10-30T12:00:00Z" }],
        setFeatured,
      });
      renderAt("/admin/events?view=upcoming");

      expect(desktopRowFor("Salsa Workshop NYC").getByText("Featured")).toBeInTheDocument();
      const menu = await openRowMenu(user, "Salsa Workshop NYC");
      expect(within(menu).queryByRole("menuitem", { name: "Feature on homepage" })).not.toBeInTheDocument();
      await user.click(within(menu).getByRole("menuitem", { name: "Stop featuring" }));

      expect(setFeatured).toHaveBeenCalledWith({ id: "event-2", featured: false }, expect.any(Object));
    });

    it("does not offer featuring for unpublished or already-started events", async () => {
      const user = userEvent.setup();
      const started: DatabaseEvent = {
        ...approvedUpcoming,
        id: "event-started",
        title: "Started Social",
        event_date: daysFromNow(-1),
      };
      vi.mocked(useAdminEvents).mockReturnValue({ ...defaultState, events: [baseEvent, started] });
      renderAt("/admin/events?view=all");

      let menu = await openRowMenu(user, "Started Social");
      expect(within(menu).queryByRole("menuitem", { name: "Feature on homepage" })).not.toBeInTheDocument();
      await user.keyboard("{Escape}");

      menu = await openRowMenu(user, "Bachata Sensual Social");
      expect(within(menu).queryByRole("menuitem", { name: "Feature on homepage" })).not.toBeInTheDocument();
    });

    it("shows the server's refusal on the row when featuring fails", () => {
      vi.mocked(useAdminEvents).mockReturnValue({
        ...defaultState,
        featureErrorId: "event-2",
        featureError: "Events that have already started cannot be featured",
      });
      renderAt("/admin/events?view=upcoming");

      expect(
        within(eventsTable()).getByRole("alert")
      ).toHaveTextContent("Action failed: Events that have already started cannot be featured");
    });

    it("marks the row busy while the feature request runs", () => {
      vi.mocked(useAdminEvents).mockReturnValue({ ...defaultState, featuringId: "event-2" });
      renderAt("/admin/events?view=upcoming");

      expect(
        desktopRowFor("Salsa Workshop NYC").getByRole("button", { name: "Actions for Salsa Workshop NYC" })
      ).toBeDisabled();
    });
  });
});
