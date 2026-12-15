import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import * as submissionsRepo from "../features/admin/api/submissionsRepo";
import SubmitEventPage from "./SubmitEventPage";
import { CityProvider } from "../contexts/CityContext";
const { useSubmissionAccess } = vi.hoisted(() => ({ useSubmissionAccess: vi.fn() }));
const { useAuth } = vi.hoisted(() => ({ useAuth: vi.fn() }));
const { useOwnProfile } = vi.hoisted(() => ({ useOwnProfile: vi.fn() }));
const { useAutoPublishEligibility } = vi.hoisted(() => ({ useAutoPublishEligibility: vi.fn() }));
const { memberPublishEvent } = vi.hoisted(() => ({ memberPublishEvent: vi.fn() }));
const entities = vi.hoisted(() => ({ fetchEntityDetail: vi.fn() }));

vi.mock("../features/events/api/eventsRepo", () => ({ memberPublishEvent }));
vi.mock("../features/entities/api/entitiesRepo", () => ({ fetchEntityDetail: entities.fetchEntityDetail }));
vi.mock("../features/submit-event/hooks/useExistingNights", () => ({ useExistingNights: () => ({ status: "idle" }) }));
vi.mock("../features/metros/hooks/useMetros", () => import("../test/mockMetros"));
vi.mock("../features/workspaces/hooks/useDanceStyleOptions", () => ({ useDanceStyleOptions: () => ({ data: undefined }) }));

vi.mock("../features/admin/api/submissionsRepo", () => ({
  createSubmission: vi.fn(),
  publishOwnSubmission: vi.fn(async () => ({ published: false, reason: "disabled" })),
}));
vi.mock("../features/submit-event/hooks/useAutoPublishEligibility", () => ({ useAutoPublishEligibility }));

// The submit path fires the transactional emails fire-and-forget. Mocked so
// the normal test suite can never reach the Edge Function or Resend.
vi.mock("../features/submit-event/api/submissionNotification", () => ({
  notifySubmissionReceived: vi.fn(),
  notifySubmissionPublished: vi.fn(),
}));

vi.mock("../features/submit-event/hooks/useSubmissionAccess", () => ({ useSubmissionAccess }));

vi.mock("../contexts/useAuth", () => ({ useAuth }));
vi.mock("../features/account/hooks/useOwnProfile", () => ({ useOwnProfile }));

const renderSubmitEventPage = (initialEntry = "/submit") =>
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <CityProvider>
        <SubmitEventPage />
      </CityProvider>
    </MemoryRouter>
  );

const chooseEventType = (name: "Social" | "Class" | "Workshop" | "Live Music" | "Concert") =>
  fireEvent.click(screen.getByRole("button", { name }));

// A signed-in member publishes a single event ("Publish event"); guests and
// reviewed posts still see "Submit Event".
const submitButton = () => screen.getByRole("button", { name: /Publish event|Submit Event/i });
const tickResponsibilities = () => {
  const checklist = screen.getByRole("group", { name: "Before you publish" });
  within(checklist)
    .getAllByRole("checkbox")
    .forEach((box) => fireEvent.click(box));
};

describe("SubmitEventPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    entities.fetchEntityDetail.mockResolvedValue(null);
    vi.mocked(useOwnProfile).mockReturnValue({
      profile: null,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    vi.mocked(useAutoPublishEligibility).mockReturnValue({ willPublish: false, blockReason: "disabled" });
    vi.mocked(useSubmissionAccess).mockReturnValue({
      isLoading: false,
      canSubmit: true,
      error: null,
    });
    vi.mocked(useAuth).mockReturnValue({
      user: { id: "test-user-id", email: "test@example.com" },
      session: null,
      loading: false,
      isAdmin: false,
      isOrganizer: false,
      signInWithPassword: vi.fn(),
      resendConfirmation: vi.fn(),
      requestPasswordReset: vi.fn(),
      updateEmail: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(),
    });
  });
  it("prefills a venue workspace context without granting organizer access", async () => {
    entities.fetchEntityDetail.mockResolvedValue({
      entity: {
        kind: "venue",
        id: "venue-1",
        name: "Havana Club",
        slug: "havana-club",
        description: null,
        image_url: null,
        city: "boston",
        address: "5 Main St",
        metro_slug: "boston",
        state_region: "MA",
      },
      upcoming: [],
      past: [],
      related: [],
    });
    renderSubmitEventPage("/submit?venue=havana-club");

    expect(await screen.findByDisplayValue("Havana Club")).toBeInTheDocument();
    expect(screen.getByLabelText("Address")).toHaveValue("5 Main St");
    expect(screen.getByLabelText("City *")).toHaveValue("boston");
    expect(screen.queryByText("Admin event create")).not.toBeInTheDocument();
  });
  it("leads with the flyer upload and shows the form underneath it, with no entry gate", () => {
    renderSubmitEventPage();

    const flyer = screen.getByRole("region", { name: /Start with the flyer/i });
    const form = document.querySelector("form.submit-form") as HTMLElement;

    expect(flyer).toBeInTheDocument();
    expect(form).toBeInTheDocument();
    expect(flyer.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("group", { name: /How would you like to start/i })).toBeNull();
  });

  it("offers flyer upload to a guest before the AI sign-in prompt is relevant", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      session: null,
      loading: false,
      isAdmin: false,
      isOrganizer: false,
      signInWithPassword: vi.fn(),
      resendConfirmation: vi.fn(),
      requestPasswordReset: vi.fn(),
      updateEmail: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(),
    });

    renderSubmitEventPage();

    expect(screen.getByLabelText("Event flyer")).toBeInTheDocument();
  });

  it("renders the event submission form with noValidate and a required legend", () => {
    renderSubmitEventPage();

    expect(screen.getByRole("heading", { name: /Submit an Event/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Event Title \*/i)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /Event type/i })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /City/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Date \*/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Venue Name/i)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /Price/i })).toBeInTheDocument();
    expect(screen.getByText(/Submitting as/i)).toBeInTheDocument();
    expect(document.querySelector("form.submit-form")).toHaveAttribute("noValidate", "");
    expect(screen.getByText("* Required")).toBeInTheDocument();
  });

  it("replaces the form with a closed-state message when registered submissions are disabled", () => {
    vi.mocked(useSubmissionAccess).mockReturnValue({
      isLoading: false,
      canSubmit: false,
      error: null,
    });

    renderSubmitEventPage();

    expect(screen.getByText("Event submissions are currently closed.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Submit Event/i })).not.toBeInTheDocument();
  });

  it("publishes a member's event and displays the published card with view and edit links", async () => {
    memberPublishEvent.mockResolvedValueOnce("11111111-2222-4333-8444-555555555555");

    renderSubmitEventPage();

    fireEvent.change(screen.getByLabelText(/Event Title \*/i), {
      target: { value: "Saturday Bachata Night" },
    });
    chooseEventType("Social");
    fireEvent.change(screen.getByLabelText(/Date \*/i), {
      target: { value: "2026-08-15" },
    });

    tickResponsibilities();
    fireEvent.click(submitButton());

    await waitFor(() => expect(memberPublishEvent).toHaveBeenCalledTimes(1));
    expect(memberPublishEvent).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        title: "Saturday Bachata Night",
        event_type: "social",
        event_date: "2026-08-15T04:00:00Z",
        city: "boston",
      })
    );
    expect(submissionsRepo.createSubmission).not.toHaveBeenCalled();

    expect(await screen.findByText(/Event Published!/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View your event/i })).toHaveAttribute(
      "href",
      "/events/11111111-2222-4333-8444-555555555555"
    );
    expect(screen.getByRole("link", { name: /Edit your event/i })).toHaveAttribute(
      "href",
      "/profile/edit/11111111-2222-4333-8444-555555555555"
    );
  });

  it("tells a signed-in member their single event goes live and asks for the checklist first", async () => {
    renderSubmitEventPage();
    expect(screen.getByText(/goes live on the calendar as soon as you publish it/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Event Title \*/i), {
      target: { value: "Saturday Bachata Night" },
    });
    chooseEventType("Social");
    fireEvent.change(screen.getByLabelText(/Date \*/i), { target: { value: "2026-08-15" } });
    fireEvent.click(submitButton());

    expect(
      await screen.findByText(/Complete all three responsibility acknowledgements before publishing/i)
    ).toBeInTheDocument();
    expect(memberPublishEvent).not.toHaveBeenCalled();
  });

  it("explains why a repeating member event still went to review", async () => {
    vi.mocked(useAutoPublishEligibility).mockReturnValue({ willPublish: true, blockReason: null });
    vi.mocked(submissionsRepo.createSubmission).mockResolvedValueOnce("submission-id");
    vi.mocked(submissionsRepo.publishOwnSubmission).mockResolvedValueOnce({
      published: false,
      reason: "daily_limit",
    });

    renderSubmitEventPage();
    fireEvent.change(screen.getByLabelText(/Event Title \*/i), {
      target: { value: "Saturday Bachata Night" },
    });
    chooseEventType("Social");
    fireEvent.change(screen.getByLabelText(/Date \*/i), { target: { value: "2026-08-15" } });
    // Repeating events stay on the reviewed submission path.
    fireEvent.click(screen.getByLabelText("Repeats weekly"));
    fireEvent.click(submitButton());

    expect(await screen.findByText(/Event Submitted!/i)).toBeInTheDocument();
    expect(screen.getByText(/reached today's limit/i)).toBeInTheDocument();
    expect(memberPublishEvent).not.toHaveBeenCalled();
  });

  it("submits every selected type and keeps the first as the primary", async () => {
    memberPublishEvent.mockResolvedValueOnce("event-1");

    renderSubmitEventPage();

    fireEvent.change(screen.getByLabelText(/Event Title \*/i), {
      target: { value: "Rumba Concert Night" },
    });
    chooseEventType("Concert");
    chooseEventType("Live Music");
    fireEvent.change(screen.getByLabelText(/Date \*/i), { target: { value: "2026-08-15" } });

    expect(screen.getByRole("button", { name: "Concert" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Live Music" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    tickResponsibilities();
    fireEvent.click(submitButton());

    await waitFor(() => expect(memberPublishEvent).toHaveBeenCalledTimes(1));
    expect(memberPublishEvent).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        event_type: "concert",
        event_types: ["concert", "live_music"],
      })
    );
  });

  it("asks for a type again once every selected type is removed", async () => {
    renderSubmitEventPage();

    fireEvent.change(screen.getByLabelText(/Event Title \*/i), { target: { value: "No type" } });
    chooseEventType("Class");
    chooseEventType("Class");
    fireEvent.change(screen.getByLabelText(/Date \*/i), { target: { value: "2026-08-15" } });
    fireEvent.click(submitButton());

    expect(await screen.findAllByText("Choose an event type.")).not.toHaveLength(0);
    expect(memberPublishEvent).not.toHaveBeenCalled();
  });

  it("persists a supplied start time as its New York instant", async () => {
    memberPublishEvent.mockResolvedValueOnce("event-1");

    renderSubmitEventPage();

    fireEvent.change(screen.getByLabelText(/Event Title \*/i), {
      target: { value: "Boston Summer Social" },
    });
    chooseEventType("Social");
    fireEvent.change(screen.getByLabelText(/Date \*/i), {
      target: { value: "2026-08-17" },
    });
    fireEvent.change(screen.getByLabelText(/Start Time/i), {
      target: { value: "20:00" },
    });

    tickResponsibilities();
    fireEvent.click(submitButton());

    await waitFor(() => {
      expect(memberPublishEvent).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          event_date: "2026-08-18T00:00:00Z",
          event_time: "20:00",
        })
      );
    });
  });

  // ── Field-level validation + error summary (P2-4) ──

  it("reports every missing required field at once on an empty submit, including event type and city", async () => {
    renderSubmitEventPage();

    fireEvent.click(submitButton());

    const summary = await screen.findByText("Please fix the following:");
    const summaryContainer = summary.closest("#submit-error-summary") as HTMLElement;
    expect(summaryContainer).toBeInTheDocument();
    expect(summaryContainer).toHaveTextContent(/enter an event title/i);
    expect(summaryContainer).toHaveTextContent(/choose an event type/i);
    expect(summaryContainer).toHaveTextContent(/choose an event date/i);
    expect(submissionsRepo.createSubmission).not.toHaveBeenCalled();

    const titleInput = screen.getByLabelText(/Event Title \*/i);
    expect(titleInput).toHaveAttribute("aria-invalid", "true");
    expect(titleInput).toHaveAttribute("aria-describedby", "event-title-error");
    expect(document.getElementById("event-title-error")).toHaveTextContent(/enter an event title/i);

    const eventTypeGroup = screen.getByRole("group", { name: /Event type/i });
    expect(eventTypeGroup).toHaveAttribute("aria-invalid", "true");

    const link = within(summaryContainer).getByRole("link", { name: /enter an event title/i });
    expect(link).toHaveAttribute("href", "#event-title");
  });

  it("focuses and re-focuses the error summary on each failed validation submit", async () => {
    renderSubmitEventPage();

    fireEvent.click(submitButton());
    const summary = (await screen.findByText("Please fix the following:")).closest(
      "#submit-error-summary"
    ) as HTMLElement;
    await waitFor(() => expect(summary).toHaveFocus());

    // Fix nothing, submit again — same errors, but the summary must refocus.
    (summary as HTMLElement).blur();
    fireEvent.click(submitButton());
    await waitFor(() => expect(summary).toHaveFocus());
  });

  it("clears a field's error and aria-invalid as soon as its value changes", async () => {
    renderSubmitEventPage();

    fireEvent.click(submitButton());
    await screen.findByText("Please fix the following:");

    const titleInput = screen.getByLabelText(/Event Title \*/i);
    expect(titleInput).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(titleInput, { target: { value: "Now filled in" } });

    expect(titleInput).toHaveAttribute("aria-invalid", "false");
    expect(document.getElementById("event-title-error")).not.toBeInTheDocument();
  });

  it("shows safe, actionable copy (never raw provider text) on a rejected submit, and focuses the summary", async () => {
    memberPublishEvent.mockRejectedValueOnce(
      new Error("duplicate key value violates unique constraint")
    );

    renderSubmitEventPage();

    fireEvent.change(screen.getByLabelText(/Event Title \*/i), {
      target: { value: "Salsa in the Park" },
    });
    chooseEventType("Social");
    fireEvent.change(screen.getByLabelText(/Date \*/i), {
      target: { value: "2026-08-20" },
    });

    tickResponsibilities();
    fireEvent.click(submitButton());

    await waitFor(() =>
      expect(document.getElementById("submit-error-summary")).toBeInTheDocument()
    );
    const summary = document.getElementById("submit-error-summary") as HTMLElement;
    expect(summary).toHaveTextContent(/We couldn't submit your event\. Please try again\./i);
    expect(summary).not.toHaveTextContent(/duplicate key|constraint/i);
    await waitFor(() => expect(summary).toHaveFocus());

    // Values survive the failed submit.
    expect((screen.getByLabelText(/Event Title \*/i) as HTMLInputElement).value).toBe(
      "Salsa in the Park"
    );
  });

  it("keeps submit disabled while a submission is in flight", async () => {
    let resolveSubmit!: (id: string) => void;
    memberPublishEvent.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSubmit = resolve;
      })
    );

    renderSubmitEventPage();

    fireEvent.change(screen.getByLabelText(/Event Title \*/i), {
      target: { value: "Pending Event" },
    });
    chooseEventType("Social");
    fireEvent.change(screen.getByLabelText(/Date \*/i), { target: { value: "2026-08-20" } });

    tickResponsibilities();
    const button = submitButton();
    fireEvent.click(button);

    await waitFor(() => expect(button).toBeDisabled());
    resolveSubmit("event-1");
    await screen.findByText(/Event Published!/i);
  });

  it("allows resetting the form from success card to submit another event", async () => {
    memberPublishEvent.mockResolvedValueOnce("event-1");

    renderSubmitEventPage();

    fireEvent.change(screen.getByLabelText(/Event Title \*/i), {
      target: { value: "Mambo Workshop" },
    });
    chooseEventType("Workshop");
    fireEvent.change(screen.getByLabelText(/Date \*/i), {
      target: { value: "2026-08-25" },
    });

    tickResponsibilities();
    fireEvent.click(submitButton());

    const resetButton = await screen.findByRole("button", {
      name: /Submit Another Event/i,
    });
    fireEvent.click(resetButton);

    expect(screen.getByRole("heading", { name: /Submit an Event/i })).toBeInTheDocument();
    expect((screen.getByLabelText(/Event Title \*/i) as HTMLInputElement).value).toBe("");
  });

  it("shows the Host workspace heading and that a single event publishes straight away for an organizer", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { id: "host-1", email: "host@example.com" },
      session: null,
      loading: false,
      isAdmin: false,
      isOrganizer: true,
      signInWithPassword: vi.fn(),
      resendConfirmation: vi.fn(),
      requestPasswordReset: vi.fn(),
      updateEmail: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(),
    });

    renderSubmitEventPage();

    expect(screen.getByText("Host · Create Event")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Create a new event" })).toBeInTheDocument();
    expect(
      screen.getByText(/goes live on the calendar as soon as you publish it/i)
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Publish event" })).toBeInTheDocument();
  });

  it("keeps the public submission heading and button label for a signed-out visitor", () => {
    vi.mocked(useAuth).mockReturnValue({ ...vi.mocked(useAuth)(), user: null });
    renderSubmitEventPage();

    expect(screen.queryByText("Host · Create Event")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Submit an Event" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit Event" })).toBeInTheDocument();
  });

  it("preserves entered form data after a failed organizer submission", async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { id: "host-1", email: "host@example.com" },
      session: null,
      loading: false,
      isAdmin: false,
      isOrganizer: true,
      signInWithPassword: vi.fn(),
      resendConfirmation: vi.fn(),
      requestPasswordReset: vi.fn(),
      updateEmail: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(),
    });
    memberPublishEvent.mockRejectedValueOnce(new Error("Network error"));

    renderSubmitEventPage();

    fireEvent.change(screen.getByLabelText(/Event Title \*/i), {
      target: { value: "Havana Nights Social" },
    });
    chooseEventType("Social");
    fireEvent.change(screen.getByLabelText(/Date \*/i), { target: { value: "2026-09-01" } });

    tickResponsibilities();
    fireEvent.click(screen.getByRole("button", { name: "Publish event" }));

    // "Network error" reads as a network-shaped failure to `publicErrorMessage`
    // (the audit's own regex for "the request never reached the service"), so
    // it collapses to the safe connection copy rather than being echoed raw.
    expect(
      await screen.findByText(
        /We couldn't reach the server\. Check your connection and try again\./i
      )
    ).toBeInTheDocument();
    expect((screen.getByLabelText(/Event Title \*/i) as HTMLInputElement).value).toBe(
      "Havana Nights Social"
    );
  });

  it("warns before an unload while the organizer has unsaved input", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { id: "host-1", email: "host@example.com" },
      session: null,
      loading: false,
      isAdmin: false,
      isOrganizer: true,
      signInWithPassword: vi.fn(),
      resendConfirmation: vi.fn(),
      requestPasswordReset: vi.fn(),
      updateEmail: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(),
    });

    renderSubmitEventPage();
    fireEvent.change(screen.getByLabelText(/Event Title \*/i), {
      target: { value: "Havana Nights Social" },
    });

    const event = new Event("beforeunload", { cancelable: true });
    const preventDefault = vi.spyOn(event, "preventDefault");
    window.dispatchEvent(event);

    expect(preventDefault).toHaveBeenCalled();
  });

  it("does not warn before an unload when the organizer form is untouched", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { id: "host-1", email: "host@example.com" },
      session: null,
      loading: false,
      isAdmin: false,
      isOrganizer: true,
      signInWithPassword: vi.fn(),
      resendConfirmation: vi.fn(),
      requestPasswordReset: vi.fn(),
      updateEmail: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(),
    });

    renderSubmitEventPage();

    const event = new Event("beforeunload", { cancelable: true });
    const preventDefault = vi.spyOn(event, "preventDefault");
    window.dispatchEvent(event);

    expect(preventDefault).not.toHaveBeenCalled();
  });
});
