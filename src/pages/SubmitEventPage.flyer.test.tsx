import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import * as submissionsRepo from "../features/admin/api/submissionsRepo";
import { MemoryRouter } from "react-router-dom";
import { CityProvider } from "../contexts/CityContext";
import SubmitEventPage from "./SubmitEventPage";

const mockAuth = vi.hoisted(() => ({
  user: { id: "test-user-id", email: "test@example.com" } as {
    id: string;
    email: string;
  } | null,
}));
const mockSubmissionAccess = vi.hoisted(() => ({ useSubmissionAccess: vi.fn() }));
const mockEventFlyers = vi.hoisted(() => ({
  uploadEventFlyer: vi.fn(),
  removeEventFlyer: vi.fn(),
}));
const mockExtractionClient = vi.hoisted(() => ({ extractEventFromFlyer: vi.fn() }));
const mockEntityReview = vi.hoisted(() => ({
  reconcileEntities: vi.fn(),
  searchEntityMatches: vi.fn(),
}));

vi.mock("../features/entity-matching/entityReviewClient", () => mockEntityReview);
const { memberPublishEvent } = vi.hoisted(() => ({ memberPublishEvent: vi.fn() }));
vi.mock("../features/events/api/eventsRepo", () => ({ memberPublishEvent }));
vi.mock("../features/submit-event/hooks/useExistingNights", () => ({ useExistingNights: () => ({ status: "idle" }) }));
vi.mock("../features/metros/hooks/useMetros", () => import("../test/mockMetros"));
vi.mock("../features/workspaces/hooks/useDanceStyleOptions", () => ({ useDanceStyleOptions: () => ({ data: undefined }) }));

vi.mock("../contexts/useAuth", () => ({ useAuth: () => ({ user: mockAuth.user }) }));
vi.mock("../features/account/hooks/useOwnProfile", () => ({
  useOwnProfile: () => ({ profile: null, isLoading: false, error: null, refetch: vi.fn() }),
}));
vi.mock("../features/submit-event/hooks/useSubmissionAccess", () => ({
  useSubmissionAccess: mockSubmissionAccess.useSubmissionAccess,
}));
vi.mock("../features/admin/api/submissionsRepo", () => ({
  createSubmission: vi.fn(),
  publishOwnSubmission: vi.fn(async () => ({ published: false, reason: "disabled" })),
}));
vi.mock("../features/submit-event/hooks/useAutoPublishEligibility", () => ({
  useAutoPublishEligibility: () => ({ willPublish: false, blockReason: "disabled" }),
}));
// Mocked so the normal test suite can never reach the Edge Function/Resend.
vi.mock("../features/submit-event/api/submissionNotification", () => ({
  notifySubmissionReceived: vi.fn(),
}));
vi.mock("../features/events/api/eventFlyers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../features/events/api/eventFlyers")>()),
  uploadEventFlyer: mockEventFlyers.uploadEventFlyer,
  removeEventFlyer: mockEventFlyers.removeEventFlyer,
  validateEventFlyer: (file: File) =>
    ["image/jpeg", "image/png", "image/webp"].includes(file.type)
      ? null
      : "Choose a JPEG, PNG, or WebP image.",
}));
vi.mock("../features/flyer-extraction/client", () => ({
  extractEventFromFlyer: mockExtractionClient.extractEventFromFlyer,
}));

const FLYER_URL =
  "https://project.supabase.co/storage/v1/object/public/event-flyers/test-user-id/submission-abc/havana.png";

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/submit"]}>
      <CityProvider>
        <SubmitEventPage />
      </CityProvider>
    </MemoryRouter>
  );

describe("SubmitEventPage flyer (Phase 1)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    // jsdom does not implement Element.scrollIntoView; stub so the extract-and-focus
    // flow (which focuses the form) does not crash the test.
    Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => {});
    mockAuth.user = { id: "test-user-id", email: "test@example.com" };
    mockSubmissionAccess.useSubmissionAccess.mockReturnValue({
      isLoading: false,
      canSubmit: true,
      error: null,
    });
    mockEventFlyers.uploadEventFlyer.mockResolvedValue({
      path: "test-user-id/submission-abc/havana.png",
      url: FLYER_URL,
    });
    mockEventFlyers.removeEventFlyer.mockResolvedValue(undefined);
    mockEntityReview.reconcileEntities.mockResolvedValue({
      venue: null,
      organizer: null,
      instructors: [],
      school: null,
    });
  });

  it("leads with the flyer section and flows straight into the event form", () => {
    renderPage();
    expect(screen.getByRole("heading", { name: /Start with the flyer/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Add flyer/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Continue manually/i })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Event Title \*/i)).toBeInTheDocument();
  });

  it("does not force flyer upload — manual entry remains available", () => {
    renderPage();
    // The canonical form is present without a flyer chosen.
    expect(screen.getByLabelText(/Event Title \*/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Publish event/i })).toBeInTheDocument();
  });

  it("reveals Extract Event Details only after the flyer is PERSISTED, not merely selected", async () => {
    const user = userEvent.setup();
    let resolveUpload!: (value: { path: string; url: string }) => void;
    mockEventFlyers.uploadEventFlyer.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveUpload = resolve;
      })
    );
    renderPage();

    expect(
      screen.queryByRole("button", { name: /Extract Event Details/i })
    ).not.toBeInTheDocument();

    await user.upload(
      screen.getByLabelText("Event flyer"),
      new File(["png"], "havana-friday.png", { type: "image/png" })
    );

    // While the upload is in flight, the flyer is NOT ready yet.
    expect(
      screen.queryByRole("button", { name: /Extract Event Details/i })
    ).not.toBeInTheDocument();
    expect(screen.getByText("Uploading…")).toBeInTheDocument();

    await act(async () => {
      resolveUpload({ path: "test-user-id/submission-abc/havana.png", url: FLYER_URL });
    });

    expect(
      await screen.findByRole("button", { name: /Extract Event Details/i })
    ).toBeInTheDocument();
  });

  const uploadFlyerAndExtract = async (user: UserEvent) => {
    renderPage();
    await user.upload(
      screen.getByLabelText("Event flyer"),
      new File(["png"], "havana-friday.png", { type: "image/png" })
    );
    await screen.findByRole("button", { name: /Extract Event Details/i });
    await user.click(screen.getByRole("button", { name: /Extract Event Details/i }));
  };

  it("fills the form from the extraction and reports what was filled", async () => {
    const user = userEvent.setup();
    mockExtractionClient.extractEventFromFlyer.mockResolvedValue({
      title: "Havana Friday Social",
      date: "2026-09-18",
      start_time: "21:00",
      end_time: null,
      venue_name: "Havana Club",
      address: null,
      city: "Brooklyn",
      dance_styles: ["Salsa"],
      event_type: "Social",
      price: "$20",
      organizer_name: null,
      instagram: null,
      website: null,
      details: [],
    });

    await uploadFlyerAndExtract(user);

    expect(mockExtractionClient.extractEventFromFlyer).toHaveBeenCalledWith(FLYER_URL);
    expect(screen.getByLabelText(/Event Title \*/i)).toHaveValue("Havana Friday Social");
    expect(screen.getByLabelText(/Date \*/i)).toHaveValue("2026-09-18");
    expect(screen.getByRole("combobox", { name: /City/i })).toHaveValue("new-york-city");
    expect(await screen.findByText(/Filled .* from your flyer/i)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("leaves unmappable fields alone and says what it could not determine", async () => {
    const user = userEvent.setup();
    mockExtractionClient.extractEventFromFlyer.mockResolvedValue({
      title: "Warehouse Party",
      date: null,
      start_time: null,
      end_time: null,
      venue_name: null,
      address: null,
      city: "Cambridgeport",
      dance_styles: [],
      event_type: null,
      price: "Suggested donation",
      organizer_name: null,
      instagram: null,
      website: null,
      details: [],
    });

    await uploadFlyerAndExtract(user);

    expect(screen.getByLabelText(/Event Title \*/i)).toHaveValue("Warehouse Party");
    expect(screen.getByRole("combobox", { name: /City/i })).toHaveValue("boston");
    expect(await screen.findByText(/Couldn't determine: city, price/i)).toBeInTheDocument();
  });

  it("shows the extraction failure without touching the form", async () => {
    const user = userEvent.setup();
    mockExtractionClient.extractEventFromFlyer.mockRejectedValue(
      new Error("We couldn't read this flyer. Please try again.")
    );

    await uploadFlyerAndExtract(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(/We couldn't read this flyer/i);
    expect(screen.getByLabelText(/Event Title \*/i)).toHaveValue("");
  });

  it("publishes the uploaded flyer URL with a member's event — one upload only", async () => {
    const user = userEvent.setup();
    memberPublishEvent.mockResolvedValueOnce("event-1");

    renderPage();

    await user.upload(
      screen.getByLabelText("Event flyer"),
      new File(["png"], "havana-friday.png", { type: "image/png" })
    );
    await screen.findByRole("button", { name: /Extract Event Details/i });

    fireEvent.change(screen.getByLabelText(/Event Title \*/i), {
      target: { value: "Havana Friday" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Social/i }));
    fireEvent.change(screen.getByLabelText(/Date \*/i), {
      target: { value: "2026-09-04" },
    });

    const checklist = screen.getByRole("group", { name: "Before you publish" });
    within(checklist)
      .getAllByRole("checkbox")
      .forEach((box) => fireEvent.click(box));
    fireEvent.click(screen.getByRole("button", { name: /Publish event/i }));

    await waitFor(() => {
      expect(memberPublishEvent).toHaveBeenCalledTimes(1);
    });

    expect(memberPublishEvent.mock.calls[0][1]).toMatchObject({
      image_url: FLYER_URL,
      image_urls: [FLYER_URL],
    });
    expect(mockEventFlyers.uploadEventFlyer).toHaveBeenCalledTimes(1);
    expect(submissionsRepo.createSubmission).not.toHaveBeenCalled();
    expect(await screen.findByText(/Event Published!/i)).toBeInTheDocument();
  });

  it("shows an upload failure with a Try Again affordance and never claims ready", async () => {
    const user = userEvent.setup();
    mockEventFlyers.uploadEventFlyer.mockRejectedValueOnce(new Error("storage down"));
    renderPage();

    await user.upload(
      screen.getByLabelText("Event flyer"),
      new File(["png"], "havana-friday.png", { type: "image/png" })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(/storage down/i);
    expect(screen.getByText(/Upload failed/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Extract Event Details/i })
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Retry flyer 1/i }));
    expect(
      await screen.findByRole("button", { name: /Extract Event Details/i })
    ).toBeInTheDocument();
  });

  it("lets anonymous visitors upload a flyer and gates AI extraction behind sign-in", async () => {
    const user = userEvent.setup();
    const file = new File(["png"], "guest-flyer.png", { type: "image/png" });
    mockAuth.user = null;
    renderPage();

    await user.upload(screen.getByLabelText("Event flyer"), file);

    expect(mockEventFlyers.uploadEventFlyer).toHaveBeenCalledWith({
      file,
      ownerId: "anonymous",
      eventId: expect.stringMatching(/^submission-/),
    });
    expect(await screen.findByText("Extract details with AI")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Extract Event Details/i })).not.toBeInTheDocument();

    const signIn = screen.getByRole("link", {
      name: /Sign in to automatically extract event details from your flyer/i,
    });
    expect(signIn).toHaveAttribute("href", "/signin");
    expect(signIn).toHaveAttribute("target", "_blank");
    expect(signIn).toHaveAttribute("rel", "noreferrer");
    expect(mockExtractionClient.extractEventFromFlyer).not.toHaveBeenCalled();
  });
});
