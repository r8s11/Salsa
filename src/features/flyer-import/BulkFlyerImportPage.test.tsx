import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import BulkFlyerImportPage from "./BulkFlyerImportPage";
import { EVENT_RESPONSIBILITIES } from "../../features/events/model/eventResponsibility";
import type * as EventFlyersApi from "../../features/events/api/eventFlyers";
import { UncertainWriteError } from "../../features/events/api/uncertainWrite";
async function acknowledgeResponsibilities(user: UserEvent) {
  for (const [,label] of EVENT_RESPONSIBILITIES) await user.click(screen.getByLabelText(label));
}

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  useMyOrganizers: vi.fn(),
  uploadEventFlyer: vi.fn(),
  removeEventFlyer: vi.fn(),
  extractEventFromFlyer: vi.fn(),
  createOrganizerEvent: vi.fn(),
  createEventAsAdmin: vi.fn(),
  useActiveTaxonomyTerms: vi.fn(),
}));
vi.mock("../../contexts/useAuth", () => ({ useAuth: mocks.useAuth }));
vi.mock("../../contexts/useCity", () => ({ useCity: () => ({ city: "boston" }) }));
vi.mock("../../features/metros/hooks/useMetros", () => import("../../test/mockMetros"));
vi.mock("../../features/admin/hooks/useAdminTaxonomy", () => ({
  useActiveTaxonomyTerms: mocks.useActiveTaxonomyTerms,
}));
vi.mock("../../features/host/hooks/useMyOrganizers", () => ({
  useMyOrganizers: mocks.useMyOrganizers,
}));
vi.mock("../../features/events/api/eventFlyers", async (importOriginal) => ({
  ...(await importOriginal<typeof EventFlyersApi>()),
  uploadEventFlyer: mocks.uploadEventFlyer,
  removeEventFlyer: mocks.removeEventFlyer,
}));
vi.mock("../../features/flyer-extraction/client", () => ({
  extractEventFromFlyer: mocks.extractEventFromFlyer,
}));
vi.mock("../../features/host/api/organizerAccessRepo", () => ({
  createOrganizerEvent: mocks.createOrganizerEvent,
}));
vi.mock("../../features/events/api/eventsRepo", () => ({
  createEventAsAdmin: mocks.createEventAsAdmin,
}));
vi.mock("../../features/entity-matching/entityReviewClient", () => ({
  reconcileEntities: vi.fn().mockRejectedValue(new Error("Entity lookup unavailable")),
  searchEntityMatches: vi.fn().mockResolvedValue([]),
}));

const extracted = (title: string) => ({
  title,
  date: "2099-07-12",
  start_time: "20:00",
  end_time: null,
  venue_name: "Studio 5",
  address: "5 Main St",
  city: "Boston",
  dance_styles: ["salsa"],
  event_type: "social",
  price: null,
  organizer_name: null,
  instagram: null,
  website: null,
  details: [],
});

function renderPage(mode: "host" | "admin") {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <BulkFlyerImportPage mode={mode} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.useAuth.mockReturnValue({
    user: { id: "user-1", email: "owner@example.com" },
    isAdmin: true,
  });
  mocks.useMyOrganizers.mockReturnValue({
    data: [
      {
        organizerId: "org-1",
        organizerName: "Dance Club",
        organizerStatus: "active",
        memberRole: "owner",
      },
    ],
    isLoading: false,
    error: null,
  });
  mocks.useActiveTaxonomyTerms.mockImplementation((category: string) => ({
    terms:
      category === "dance_style"
        ? [
            {
              id: "salsa-id",
              name: "Salsa",
              slug: "salsa",
              category: "dance_style",
              status: "active",
            },
          ]
        : [],
    isLoading: false,
    error: null,
  }));
  mocks.uploadEventFlyer.mockImplementation(
    async ({ file, eventId }: { file: File; eventId: string }) => {
      if (!/^(submission|admin-draft)-[0-9a-f-]{36}$/.test(eventId)) {
        throw new Error("Flyer extraction rejects this storage path.");
      }
      return { url: `https://example.com/${file.name}`, path: `user-1/${eventId}/${file.name}` };
    }
  );
  mocks.removeEventFlyer.mockResolvedValue(undefined);
  mocks.extractEventFromFlyer.mockImplementation(async (url: string) =>
    extracted(url.includes("first") ? "First social" : "Second social")
  );
  mocks.createOrganizerEvent.mockResolvedValue("event-1");
  mocks.createEventAsAdmin.mockResolvedValue(undefined);
});

const frame = (fileName: string) =>
  screen.findByRole("button", { name: new RegExp(`^${fileName.replace(".", "\\.")}: `) });
const detail = (fileName: string) => screen.getByRole("region", { name: `Review ${fileName}` });
const saveBar = () => screen.getByRole("region", { name: "Save confirmed flyers" });

describe("BulkFlyerImportPage", () => {
  it("publishes only flyers explicitly confirmed after review", async () => {
    const user = userEvent.setup();
    renderPage("host");
    await user.upload(screen.getByLabelText("Flyer images"), [
      new File(["one"], "first.png", { type: "image/png" }),
      new File(["two"], "second.png", { type: "image/png" }),
    ]);
    await waitFor(() => expect(screen.getByLabelText("Flyer images")).toBeEnabled());
    expect(within(saveBar()).getByRole("button", { name: "Publish" })).toBeDisabled();

    await user.click(await frame("second.png"));
    await user.click(screen.getByRole("button", { name: "Skip this flyer" }));
    await user.click(await frame("first.png"));
    await user.click(screen.getByRole("button", { name: "Confirm details against flyer" }));
    await acknowledgeResponsibilities(user);
    await user.click(within(saveBar()).getByRole("button", { name: "Publish 1 event" }));
    await waitFor(() => expect(within(saveBar()).getByRole("status")).toHaveTextContent("1 published."));
    expect(mocks.createOrganizerEvent).toHaveBeenCalledOnce();
    expect(mocks.createOrganizerEvent).toHaveBeenCalledWith(
      "org-1",
      expect.objectContaining({
        title: "First social",
        image_url: "https://example.com/first.png",
        dance_styles: ["salsa"],
      }),
      true
    );
    expect(mocks.removeEventFlyer).toHaveBeenCalledWith("https://example.com/second.png");
  });

  it("undoes an accidental skip with its attachment and edits", async () => {
    const user = userEvent.setup();
    const page = renderPage("host");
    await user.upload(screen.getByLabelText("Flyer images"), [
      new File(["one"], "first.png", { type: "image/png" }),
      new File(["two"], "second.png", { type: "image/png" }),
    ]);
    await waitFor(() => expect(screen.getByLabelText("Flyer images")).toBeEnabled());
    await user.click(await frame("second.png"));
    const title = screen.getByLabelText("Event Title *");
    await user.clear(title);
    await user.type(title, "Second edited");
    await user.click(screen.getByRole("button", { name: "Skip this flyer" }));

    expect(await frame("second.png")).toHaveAccessibleName("second.png: Skipped");
    // The upload stays while the skip can still be undone.
    expect(mocks.removeEventFlyer).not.toHaveBeenCalledWith("https://example.com/second.png");
    expect(screen.getByText(/second\.png skipped\./)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Undo skip" }));

    expect(await frame("second.png")).toHaveAccessibleName("second.png: Needs review");
    const review = detail("second.png");
    expect(within(review).getByRole("img", { name: "Flyer second.png" })).toHaveAttribute(
      "src",
      "https://example.com/second.png"
    );
    expect(within(review).getByLabelText("Event Title *")).toHaveValue("Second edited");
    // Restored from the kept upload, never uploaded twice.
    expect(mocks.uploadEventFlyer).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("button", { name: "Undo skip" })).not.toBeInTheDocument();

    // Leaving the batch closes the undo path and cleans the kept upload.
    page.unmount();
    expect(mocks.removeEventFlyer).toHaveBeenCalledWith("https://example.com/second.png");
  });

  it("clears the undo path once the batch is saved", async () => {
    const user = userEvent.setup();
    renderPage("admin");
    await user.upload(screen.getByLabelText("Flyer images"), [
      new File(["one"], "first.png", { type: "image/png" }),
      new File(["two"], "second.png", { type: "image/png" }),
    ]);
    await waitFor(() => expect(screen.getByLabelText("Flyer images")).toBeEnabled());
    await user.click(await frame("second.png"));
    await user.click(screen.getByRole("button", { name: "Skip this flyer" }));
    expect(screen.getByRole("button", { name: "Undo skip" })).toBeInTheDocument();

    await user.click(await frame("first.png"));
    await user.click(screen.getByRole("button", { name: "Confirm details against flyer" }));
    await user.click(within(saveBar()).getByRole("button", { name: "Save 1 as draft" }));

    await waitFor(() =>
      expect(within(saveBar()).getByRole("status")).toHaveTextContent("1 draft saved.")
    );
    expect(screen.queryByRole("button", { name: "Undo skip" })).not.toBeInTheDocument();
    expect(mocks.removeEventFlyer).toHaveBeenCalledWith("https://example.com/second.png");
  });

  it("shows a matching advisory report, ignores stale reports, and does not gate saving", async () => {
    const user = userEvent.setup();
    let input: Blob | undefined;
    vi.stubGlobal("URL", class extends URL {
      static createObjectURL(blob: Blob) { input = blob; return "blob:integrity-test"; }
      static revokeObjectURL() {}
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    try {
      renderPage("admin");
      await user.upload(screen.getByLabelText("Flyer images"), [
        new File(["one"], "first.png", { type: "image/png" }),
      ]);
      await user.click(await screen.findByRole("button", { name: "Confirm details against flyer" }));
      await user.click(screen.getByText("Integrity check (optional)"));
      await user.click(screen.getByRole("button", { name: "Download publication facts" }));
      let exported = "";
      const reader = new FileReader();
      reader.onload = () => { exported = String(reader.result); };
      reader.readAsText(input!);
      await waitFor(() => expect(exported).not.toBe(""));
      expect(exported).not.toContain("First social");
      expect(exported).not.toContain("example.com");
      const batch = JSON.parse(exported);
      const payload = {
        version: 1, mode: "shadow", batch_id: batch.batch_id, generated_at: "2026-01-01T00:00:00Z",
        rows: [{ id: batch.rows[0].id, findings: [
          "end_after_start", "required_fields", "reviewed", "has_provenance", "actor_allowed",
          "relations_valid", "conflict_free", "timezone_valid", "intent_allowed",
        ].map((code) => ({ code, status: code === "end_after_start" ? "violation" : "pass",
          message: code === "end_after_start" ? "An explicit end must follow the event start." : "Checked." })) }],
      };
      const load = async (batchId: string) => {
        const report = new File(["report"], "report.json", { type: "application/json" });
        Object.defineProperty(report, "text", { value: async () => JSON.stringify({ ...payload, batch_id: batchId }) });
        await user.upload(screen.getByLabelText("Load integrity report"), report);
      };
      await load("wrong-batch");
      expect(await screen.findByText("This report does not match the downloaded batch or is not valid.")).toBeVisible();
      await load(batch.batch_id);
      expect(await screen.findByText("Review: An explicit end must follow the event start.")).toBeVisible();
      expect(within(saveBar()).getByRole("button", { name: "Publish 1 event" })).toBeEnabled();
      await user.clear(screen.getByLabelText("Event Title *"));
      expect(screen.queryByText("Review: An explicit end must follow the event start.")).not.toBeInTheDocument();
      await user.type(screen.getByLabelText("Event Title *"), "Corrected title");
      await user.click(screen.getByRole("button", { name: "Confirm details against flyer" }));
      await user.click(within(saveBar()).getByRole("button", { name: "Publish 1 event" }));
      await waitFor(() => expect(within(saveBar()).getByRole("status")).toHaveTextContent("1 published."));
      expect(mocks.createEventAsAdmin).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
      click.mockRestore();
    }
  });

  it("allows correcting extracted fields before saving admin drafts", async () => {
    const user = userEvent.setup();
    renderPage("admin");
    await user.upload(
      screen.getByLabelText("Flyer images"),
      new File(["one"], "first.png", { type: "image/png" })
    );
    await user.click(await screen.findByRole("button", { name: "Confirm details against flyer" }));
    expect(await frame("first.png")).toHaveAccessibleName("first.png: Confirmed");
    await user.clear(screen.getByLabelText("Event Title *"));
    await user.type(screen.getByLabelText("Event Title *"), "Corrected title");
    expect(await frame("first.png")).toHaveAccessibleName("first.png: Needs review");
    await user.click(screen.getByRole("button", { name: "Confirm details against flyer" }));
    await user.click(within(saveBar()).getByRole("button", { name: "Save 1 as draft" }));
    await waitFor(() =>
      expect(within(saveBar()).getByRole("status")).toHaveTextContent("1 draft saved.")
    );
    expect(mocks.createEventAsAdmin).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Corrected title",
        image_url: "https://example.com/first.png",
        taxonomy_term_ids: ["salsa-id"],
      }),
      { id: "user-1", email: "owner@example.com" },
      false
    );
  });


  it("refuses to confirm a flyer that could not be saved", async () => {
    const user = userEvent.setup();
    mocks.extractEventFromFlyer.mockResolvedValue({ ...extracted(""), date: null });
    renderPage("admin");
    await user.upload(
      screen.getByLabelText("Flyer images"),
      new File(["one"], "first.png", { type: "image/png" })
    );
    await user.click(await screen.findByRole("button", { name: "Confirm details against flyer" }));
    expect(within(detail("first.png")).getByRole("alert")).toHaveTextContent(
      "Event title is required."
    );
    expect(await frame("first.png")).toHaveAccessibleName("first.png: Needs review");
    expect(within(saveBar()).getByRole("button", { name: "Publish" })).toBeDisabled();
    expect(mocks.createEventAsAdmin).not.toHaveBeenCalled();
  });

  it("keeps a flyer with no event type from blocking the rest of the batch", async () => {
    const user = userEvent.setup();
    mocks.extractEventFromFlyer.mockImplementation(async (url: string) =>
      url.includes("first")
        ? extracted("First social")
        : { ...extracted("Second social"), event_type: null }
    );
    renderPage("host");
    await user.upload(screen.getByLabelText("Flyer images"), [
      new File(["one"], "first.png", { type: "image/png" }),
      new File(["two"], "second.png", { type: "image/png" }),
    ]);
    await waitFor(() => expect(screen.getByLabelText("Flyer images")).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Confirm details against flyer" }));
    // Confirming advances to the next flyer that still needs review.
    expect(detail("second.png")).toHaveTextContent(
      "Event type was not identified on the flyer; choose one."
    );
    await user.click(screen.getByRole("button", { name: "Confirm details against flyer" }));
    expect(within(detail("second.png")).getByRole("alert")).toHaveTextContent(
      "Choose an event type."
    );

    await acknowledgeResponsibilities(user);
    await user.click(within(saveBar()).getByRole("button", { name: "Publish 1 event" }));
    await waitFor(() => expect(within(saveBar()).getByRole("status")).toHaveTextContent("1 published."));
    expect(mocks.createOrganizerEvent).toHaveBeenCalledOnce();
    expect(mocks.createOrganizerEvent.mock.calls[0][1]).toEqual(
      expect.objectContaining({ title: "First social" })
    );
  });

  it("saves confirmed flyers while other flyers are still being read", async () => {
    const user = userEvent.setup();
    const pending = Promise.withResolvers<object>();
    mocks.extractEventFromFlyer.mockImplementation((url: string) =>
      url.includes("first") ? Promise.resolve(extracted("First social")) : pending.promise
    );
    renderPage("host");
    await user.upload(screen.getByLabelText("Flyer images"), [
      new File(["one"], "first.png", { type: "image/png" }),
      new File(["two"], "second.png", { type: "image/png" }),
    ]);
    await user.click(await screen.findByRole("button", { name: "Confirm details against flyer" }));
    expect(await frame("second.png")).toHaveAccessibleName("second.png: Reading");
    await acknowledgeResponsibilities(user);
    await user.click(within(saveBar()).getByRole("button", { name: "Publish 1 event" }));
    await waitFor(() => expect(mocks.createOrganizerEvent).toHaveBeenCalledOnce());
    pending.resolve(extracted("Second social"));
    await waitFor(async () =>
      expect(await frame("second.png")).toHaveAccessibleName("second.png: Needs review")
    );
  });

  it("surfaces an extracted city that cannot be matched before review confirmation", async () => {
    const user = userEvent.setup();
    mocks.extractEventFromFlyer.mockResolvedValue({ ...extracted("City social"), city: "Atlantis" });
    renderPage("admin");
    await user.upload(
      screen.getByLabelText("Flyer images"),
      new File(["one"], "city.png", { type: "image/png" })
    );

    expect(await screen.findByRole("note")).toHaveTextContent(
      /Could not match flyer city "Atlantis" to a supported city/
    );
    expect(await frame("city.png")).toHaveAccessibleName("city.png: Needs review");
  });

  it("flags the default city when extraction finds no flyer city", async () => {
    const user = userEvent.setup();
    mocks.extractEventFromFlyer.mockResolvedValue({ ...extracted("Boston social"), city: null });
    renderPage("admin");
    await user.upload(
      screen.getByLabelText("Flyer images"),
      new File(["one"], "missing-city.png", { type: "image/png" })
    );

    expect(await screen.findByRole("note")).toHaveTextContent(
      /City was not identified on the flyer; verify the selected city/
    );
  });

  it("retains the uploaded flyer and draft after analysis fails and allows manual entry", async () => {
    const user = userEvent.setup();
    mocks.extractEventFromFlyer.mockRejectedValueOnce(new Error("Analysis unavailable"));
    renderPage("admin");
    await user.upload(
      screen.getByLabelText("Flyer images"),
      new File(["one"], "first.png", { type: "image/png" })
    );

    await waitFor(async () =>
      expect(await frame("first.png")).toHaveAccessibleName("first.png: Analysis failed")
    );
    const review = detail("first.png");
    expect(within(review).getByRole("alert")).toHaveTextContent("Analysis unavailable");
    expect(within(review).getByRole("button", { name: "Retry analysis" })).toBeInTheDocument();
    await user.click(within(review).getByRole("button", { name: "Continue manually" }));

    expect(screen.getByRole("img", { name: "Flyer first.png" })).toHaveAttribute(
      "src",
      "https://example.com/first.png"
    );
    expect(screen.getByLabelText("Event Title *")).toBeInTheDocument();
    expect(await frame("first.png")).toHaveAccessibleName("first.png: Needs review");
  });

  it("U4 responsibility checklist retries only a failed publish without repeating successful events", async () => {
    const user = userEvent.setup();
    mocks.createOrganizerEvent
      .mockResolvedValueOnce("event-1")
      .mockRejectedValueOnce(new Error("Save failed"))
      .mockResolvedValueOnce("event-2");
    renderPage("host");
    await user.upload(screen.getByLabelText("Flyer images"), [
      new File(["one"], "first.png", { type: "image/png" }),
      new File(["two"], "second.png", { type: "image/png" }),
    ]);
    await waitFor(() => expect(screen.getByLabelText("Flyer images")).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Confirm details against flyer" }));
    await user.click(screen.getByRole("button", { name: "Confirm details against flyer" }));
    expect(within(saveBar()).getByRole("button", { name: "Publish 2 events" })).toBeDisabled();
    await acknowledgeResponsibilities(user);
    await user.click(within(saveBar()).getByRole("button", { name: "Publish 2 events" }));
    await waitFor(() =>
      expect(within(saveBar()).getByRole("status")).toHaveTextContent("1 published · 1 failed.")
    );
    expect(await frame("first.png")).toHaveAccessibleName("first.png: Published");
    expect(await frame("second.png")).toHaveAccessibleName("second.png: Save failed");
    const review = detail("second.png");
    expect(within(review).getByRole("img", { name: "Flyer second.png" })).toBeInTheDocument();
    expect(within(review).getByLabelText("Event Title *")).toHaveValue("Second social");

    await user.click(within(review).getByRole("button", { name: "Retry save" }));
    await waitFor(async () =>
      expect(await frame("second.png")).toHaveAccessibleName("second.png: Published")
    );
    expect(mocks.createOrganizerEvent).toHaveBeenCalledTimes(3);
    for (const call of mocks.createOrganizerEvent.mock.calls) expect(call[1].publication_ack).toEqual({ admission_payments: true, signup_counts: true, guest_notices: true, version: "2026-11-14" });
    expect(mocks.createOrganizerEvent.mock.calls[2][1]).toEqual(
      expect.objectContaining({ title: "Second social" })
    );
    expect(await frame("first.png")).toHaveAccessibleName("first.png: Published");
  });

  it("lists each flyer's real outcome and resends only the failed flyer, once per click burst", async () => {
    const user = userEvent.setup();
    mocks.createEventAsAdmin
      .mockResolvedValueOnce("event-1")
      .mockRejectedValueOnce(new Error("Venue is required."))
      .mockResolvedValue("event-2");
    renderPage("admin");
    await user.upload(screen.getByLabelText("Flyer images"), [
      new File(["one"], "first.png", { type: "image/png" }),
      new File(["two"], "second.png", { type: "image/png" }),
    ]);
    await waitFor(() => expect(screen.getByLabelText("Flyer images")).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Confirm details against flyer" }));
    await user.click(screen.getByRole("button", { name: "Confirm details against flyer" }));

    await user.dblClick(within(saveBar()).getByRole("button", { name: "Save 2 as drafts" }));
    await waitFor(() =>
      expect(within(saveBar()).getByRole("status")).toHaveTextContent("1 draft saved · 1 failed.")
    );
    expect(mocks.createEventAsAdmin).toHaveBeenCalledTimes(2);
    const results = screen.getByRole("region", { name: "Save results" });
    expect(
      within(results).getByRole("link", { name: "Open draft: First social (opens in a new tab)" })
    ).toHaveAttribute("href", "/admin/events?edit=event-1");
    expect(within(results).getAllByRole("link")).toHaveLength(1);
    expect(within(results).getByText("Save failed")).toBeInTheDocument();

    await user.click(within(results).getByRole("button", { name: "Review second.png" }));
    await user.dblClick(within(detail("second.png")).getByRole("button", { name: "Retry save" }));
    await waitFor(async () =>
      expect(await frame("second.png")).toHaveAccessibleName("second.png: Draft saved")
    );
    expect(mocks.createEventAsAdmin).toHaveBeenCalledTimes(3);
    expect(mocks.createEventAsAdmin.mock.calls[2][0]).toEqual(
      expect.objectContaining({ title: "Second social" })
    );
    expect(
      within(results).getByRole("link", { name: "Open draft: Second social (opens in a new tab)" })
    ).toHaveAttribute("href", "/admin/events?edit=event-2");
  });

  it("stops on a lost response and never resends that flyer until the person checks", async () => {
    const user = userEvent.setup();
    mocks.extractEventFromFlyer.mockImplementation(async (url: string) =>
      extracted(url.includes("first") ? "First social" : url.includes("second") ? "Second social" : "Third social")
    );
    mocks.createOrganizerEvent
      .mockResolvedValueOnce("event-1")
      .mockRejectedValueOnce(new UncertainWriteError())
      .mockResolvedValue("event-2");
    const page = renderPage("host");
    await user.upload(screen.getByLabelText("Flyer images"), [
      new File(["one"], "first.png", { type: "image/png" }),
      new File(["two"], "second.png", { type: "image/png" }),
      new File(["three"], "third.png", { type: "image/png" }),
    ]);
    await waitFor(() => expect(screen.getByLabelText("Flyer images")).toBeEnabled());
    for (let index = 0; index < 3; index += 1)
      await user.click(screen.getByRole("button", { name: "Confirm details against flyer" }));
    await acknowledgeResponsibilities(user);
    await user.click(within(saveBar()).getByRole("button", { name: "Publish 3 events" }));

    await waitFor(() =>
      expect(within(saveBar()).getByRole("status")).toHaveTextContent(
        "1 published · 1 not confirmed · saving stopped, 1 flyer not sent."
      )
    );
    expect(mocks.createOrganizerEvent).toHaveBeenCalledTimes(2);
    expect(await frame("second.png")).toHaveAccessibleName("second.png: Not confirmed");
    expect(await frame("third.png")).toHaveAccessibleName("third.png: Confirmed");
    const results = screen.getByRole("region", { name: "Save results" });
    expect(within(results).getAllByRole("link")).toHaveLength(1);
    expect(
      within(results).getByRole("link", { name: "View event: First social (opens in a new tab)" })
    ).toHaveAttribute("href", "/events/event-1");

    const review = detail("second.png");
    expect(within(review).getByRole("alert")).toHaveTextContent(/may have been saved/);
    expect(within(review).queryByRole("button", { name: "Retry save" })).not.toBeInTheDocument();
    expect(within(review).queryByRole("button", { name: "Skip this flyer" })).not.toBeInTheDocument();
    expect(within(review).getByRole("link", { name: "Check events list" })).toHaveAttribute(
      "href",
      "/host/events"
    );

    await user.click(within(review).getByRole("button", { name: "Not in the list: save again" }));
    await waitFor(async () =>
      expect(await frame("second.png")).toHaveAccessibleName("second.png: Published")
    );
    expect(mocks.createOrganizerEvent).toHaveBeenCalledTimes(3);
    expect(mocks.createOrganizerEvent.mock.calls[2][1]).toEqual(
      expect.objectContaining({ title: "Second social", publication_ack: expect.any(Object) })
    );

    page.unmount();
    expect(mocks.removeEventFlyer).toHaveBeenCalledWith("https://example.com/third.png");
    expect(mocks.removeEventFlyer).not.toHaveBeenCalledWith("https://example.com/second.png");
    expect(mocks.removeEventFlyer).not.toHaveBeenCalledWith("https://example.com/first.png");
  });

  async function uncertainSecondFlyer() {
    const user = userEvent.setup();
    mocks.createEventAsAdmin
      .mockResolvedValueOnce("event-1")
      .mockRejectedValueOnce(new UncertainWriteError());
    const page = renderPage("admin");
    await user.upload(screen.getByLabelText("Flyer images"), [
      new File(["one"], "first.png", { type: "image/png" }),
      new File(["two"], "second.png", { type: "image/png" }),
    ]);
    await waitFor(() => expect(screen.getByLabelText("Flyer images")).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Confirm details against flyer" }));
    await user.click(screen.getByRole("button", { name: "Confirm details against flyer" }));
    await user.click(within(saveBar()).getByRole("button", { name: "Save 2 as drafts" }));
    await waitFor(async () =>
      expect(await frame("second.png")).toHaveAccessibleName("second.png: Not confirmed")
    );
    return { user, page, review: detail("second.png") };
  }

  it("keeps the flyer when the uncertain event is found in the events list", async () => {
    const { user, page, review } = await uncertainSecondFlyer();

    await user.click(within(review).getByRole("button", { name: "It is in the list: keep flyer" }));
    expect(await frame("second.png")).toHaveAccessibleName("second.png: Found in list");
    expect(within(detail("second.png")).getByText(/flyer is kept with the event/)).toBeVisible();

    page.unmount();
    expect(mocks.removeEventFlyer).not.toHaveBeenCalledWith("https://example.com/second.png");
  });

  it("removes the retained flyer once no event was created", async () => {
    const { user, page, review } = await uncertainSecondFlyer();

    await user.click(
      within(review).getByRole("button", { name: "Not in the list: remove this flyer" })
    );
    await waitFor(() =>
      expect(mocks.removeEventFlyer).toHaveBeenCalledWith("https://example.com/second.png")
    );
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /^second\.png: / })).not.toBeInTheDocument()
    );

    page.unmount();
    expect(mocks.removeEventFlyer).toHaveBeenCalledTimes(1);
    expect(mocks.removeEventFlyer).not.toHaveBeenCalledWith("https://example.com/first.png");
  });

  it("cleans up the uncertain flyer when the retry fails for certain", async () => {
    const { user, page } = await uncertainSecondFlyer();
    mocks.createEventAsAdmin.mockRejectedValueOnce(new Error("Venue is required."));

    await user.click(
      within(detail("second.png")).getByRole("button", { name: "Not in the list: save again" })
    );
    await waitFor(async () =>
      expect(await frame("second.png")).toHaveAccessibleName("second.png: Save failed")
    );

    page.unmount();
    expect(mocks.removeEventFlyer).toHaveBeenCalledWith("https://example.com/second.png");
    expect(mocks.removeEventFlyer).not.toHaveBeenCalledWith("https://example.com/first.png");
  });

  it("counts flyers to review, confirmed, and needing attention", async () => {
    const user = userEvent.setup();
    mocks.extractEventFromFlyer.mockImplementation((url: string) =>
      url.includes("broken")
        ? Promise.reject(new Error("Analysis unavailable"))
        : Promise.resolve(extracted("First social"))
    );
    renderPage("admin");
    await user.upload(screen.getByLabelText("Flyer images"), [
      new File(["one"], "first.png", { type: "image/png" }),
      new File(["two"], "broken.png", { type: "image/png" }),
      new File(["three"], "third.jpg", { type: "image/jpeg" }),
    ]);
    const progress = screen.getByLabelText("Review progress");
    await waitFor(() => expect(progress).toHaveTextContent(/Attention\s*1/));
    expect(progress).toHaveTextContent(/To review\s*2/);
    expect(progress).toHaveTextContent(/Confirmed\s*0/);

    await user.click(screen.getByRole("button", { name: "Confirm details against flyer" }));
    expect(progress).toHaveTextContent(/Confirmed\s*1/);
    expect(within(saveBar()).getByRole("button", { name: "Publish 1 event" })).toBeEnabled();
  });

  it("opens the first ready flyer when the first upload fails analysis", async () => {
    const user = userEvent.setup();
    mocks.extractEventFromFlyer.mockImplementation((url: string) =>
      url.includes("first")
        ? Promise.reject(new Error("Analysis unavailable"))
        : Promise.resolve(extracted("Ready second event"))
    );
    renderPage("admin");

    await user.upload(screen.getByLabelText("Flyer images"), [
      new File(["bad"], "first-broken.png", { type: "image/png" }),
      new File(["good"], "second-ready.png", { type: "image/png" }),
    ]);

    expect(await screen.findByLabelText("Event Title *")).toHaveValue("Ready second event");
    expect(detail("second-ready.png")).toBeInTheDocument();
  });

  it("walks a mixed batch with focus on the next flyer and keeps each flyer's edits", async () => {
    const user = userEvent.setup();
    let brokenFails = true;
    mocks.extractEventFromFlyer.mockImplementation(async (url: string) => {
      if (url.includes("broken") && brokenFails) throw new Error("Analysis unavailable");
      return extracted(url.includes("first") ? "First social" : url.includes("broken") ? "Recovered social" : "Third social");
    });
    renderPage("admin");
    await user.upload(screen.getByLabelText("Flyer images"), [
      new File(["one"], "first.png", { type: "image/png" }),
      new File(["two"], "broken.png", { type: "image/png" }),
      new File(["three"], "third.jpg", { type: "image/jpeg" }),
    ]);
    await waitFor(() => expect(screen.getByLabelText("Flyer images")).toBeEnabled());
    const heading = (fileName: string) =>
      within(detail(fileName)).getAllByRole("heading", { level: 2 })[0];

    const title = screen.getByLabelText("Event Title *");
    await user.clear(title);
    await user.type(title, "First corrected");
    await user.click(screen.getByRole("button", { name: "Confirm details against flyer" }));

    // The failed flyer is next and stays recoverable.
    await waitFor(() => expect(heading("broken.png")).toHaveFocus());
    brokenFails = false;
    await user.click(screen.getByRole("button", { name: "Retry analysis" }));
    expect(await screen.findByLabelText("Event Title *")).toHaveValue("Recovered social");
    await user.click(screen.getByRole("button", { name: "Confirm details against flyer" }));

    await waitFor(() => expect(heading("third.jpg")).toHaveFocus());
    await user.click(screen.getByRole("button", { name: "Confirm details against flyer" }));
    const end = await screen.findByText(/All flyers are reviewed\. 3 flyers are confirmed/);
    await waitFor(() => expect(end).toHaveFocus());

    await user.click(await frame("first.png"));
    expect(screen.getByLabelText("Event Title *")).toHaveValue("First corrected");
    await waitFor(() => expect(heading("first.png")).toHaveFocus());
    await user.click(await frame("broken.png"));
    expect(screen.getByLabelText("Event Title *")).toHaveValue("Recovered social");

    await user.click(within(saveBar()).getByRole("button", { name: "Save 3 as drafts" }));
    await waitFor(() => expect(mocks.createEventAsAdmin).toHaveBeenCalledTimes(3));
    expect(mocks.createEventAsAdmin.mock.calls.map(([payload]) => payload.title)).toEqual([
      "First corrected",
      "Recovered social",
      "Third social",
    ]);
  });

  it("keeps validation errors readable when a rejected flyer has no preview", async () => {
    const user = userEvent.setup();
    renderPage("admin");
    const oversizedFile = new File(
      [new Uint8Array(5 * 1024 * 1024 + 1)],
      "oversized.png",
      { type: "image/png" }
    );

    await user.upload(screen.getByLabelText("Flyer images"), oversizedFile);
    await waitFor(async () =>
      expect(await frame("oversized.png")).toHaveAccessibleName("oversized.png: Invalid file")
    );
    expect(within(detail("oversized.png")).getByRole("alert")).toHaveTextContent(
      "Image must be 5 MB or smaller."
    );
    expect(mocks.uploadEventFlyer).not.toHaveBeenCalled();
  });

  it("keeps invalid picks readable while a valid phone JPEG is uploading", async () => {
    const pending = Promise.withResolvers<{ url: string; path: string }>();
    mocks.uploadEventFlyer.mockReturnValueOnce(pending.promise);
    const user = userEvent.setup({ applyAccept: false });
    renderPage("admin");
    const input = screen.getByLabelText("Flyer images");
    expect(input).toHaveAccessibleDescription(/one event per flyer/i);
    const big = new File(["x"], "large.png", { type: "image/png" });
    Object.defineProperty(big, "size", { value: 5 * 1024 * 1024 + 1 });
    await user.upload(input, [
      new File(["photo"], "phone.jpg", { type: "image/jpeg" }),
      big,
      new File(["heic"], "phone.heic", { type: "image/heic" }),
    ]);
    expect(await frame("large.png")).toHaveAccessibleName("large.png: Invalid file");
    expect(await frame("phone.heic")).toHaveAccessibleName("phone.heic: Invalid file");
    expect(screen.getByText("large.png: Image must be 5 MB or smaller.")).toBeVisible();
    expect(screen.getByText("phone.heic: Choose a JPEG, PNG, or WebP image.")).toBeVisible();
    expect(mocks.uploadEventFlyer).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      file: expect.objectContaining({ name: "phone.jpg" }),
    }));
    pending.resolve({ url: "https://example.com/phone.jpg", path: "phone.jpg" });
    expect(await screen.findByRole("button", { name: "phone.jpg: Needs review" })).toBeInTheDocument();
  });

  it("removes a flyer if its upload finishes after leaving the import page", async () => {
    const pending = Promise.withResolvers<{ url: string; path: string }>();
    mocks.uploadEventFlyer.mockReturnValueOnce(pending.promise);
    const user = userEvent.setup();
    const page = renderPage("admin");
    await user.upload(
      screen.getByLabelText("Flyer images"),
      new File(["one"], "first.png", { type: "image/png" })
    );
    await waitFor(() => expect(mocks.uploadEventFlyer).toHaveBeenCalledOnce());
    page.unmount();
    pending.resolve({ url: "https://example.com/first.png", path: "user-1/first.png" });
    await waitFor(() =>
      expect(mocks.removeEventFlyer).toHaveBeenCalledWith("https://example.com/first.png")
    );
    expect(mocks.extractEventFromFlyer).not.toHaveBeenCalled();
  });

  it("prevents host editors from uploading or publishing for an organizer", () => {
    mocks.useMyOrganizers.mockReturnValue({
      data: [
        {
          organizerId: "org-1",
          organizerName: "Dance Club",
          organizerStatus: "active",
          memberRole: "editor",
        },
      ],
      isLoading: false,
      error: null,
    });
    renderPage("host");
    expect(screen.getByText(/only active organizer owners and managers/i)).toBeInTheDocument();
    expect(screen.queryByLabelText("Flyer images")).not.toBeInTheDocument();
  });
});
