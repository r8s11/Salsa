import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { createSubmission } from "../features/admin/api/submissionsRepo";
import { CityProvider } from "../contexts/CityContext";
vi.mock("../features/metros/hooks/useMetros", () => import("../test/mockMetros"));
vi.mock("../features/workspaces/hooks/useDanceStyleOptions", () => ({ useDanceStyleOptions: () => ({ data: undefined }) }));
import type { AuthContextValue } from "../contexts/authContextObject";
import SubmitEventPage from "./SubmitEventPage";

const { useAuth, useSubmissionAccess, useOwnProfile } = vi.hoisted(() => ({
  useAuth: vi.fn(),
  useSubmissionAccess: vi.fn(),
  useOwnProfile: vi.fn(),
}));

vi.mock("../contexts/useAuth", () => ({ useAuth }));
vi.mock("../features/account/hooks/useOwnProfile", () => ({ useOwnProfile }));
vi.mock("../features/submit-event/hooks/useSubmissionAccess", () => ({ useSubmissionAccess }));

vi.mock("../features/admin/api/submissionsRepo", () => ({
  createSubmission: vi.fn(),
  publishOwnSubmission: vi.fn(async () => ({ published: false, reason: "disabled" })),
}));
vi.mock("../features/submit-event/hooks/useAutoPublishEligibility", () => ({
  useAutoPublishEligibility: () => ({ willPublish: false, blockReason: "disabled" }),
}));
vi.mock("../features/submit-event/api/submissionNotification", () => ({
  notifySubmissionReceived: vi.fn(),
}));
vi.mock("../features/events/api/eventsRepo", () => ({}));
vi.mock("../features/submit-event/hooks/useExistingNights", () => ({ useExistingNights: () => ({ status: "idle" }) }));

function authValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    session: null,
    loading: false,
    role: null,
    isAdmin: false,
    isModerator: false,
    isOrganizer: false,
    signInWithPassword: vi.fn(),
    resendConfirmation: vi.fn(),
    requestPasswordReset: vi.fn(),
    updateEmail: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
    clearDeletedAccount: vi.fn(),
    ...overrides,
  } as AuthContextValue;
}

function renderSubmission() {
  render(
    <MemoryRouter initialEntries={["/submit"]}>
      <CityProvider>
        <SubmitEventPage />
      </CityProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useOwnProfile).mockReturnValue({
    profile: null,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  });
  vi.mocked(useSubmissionAccess).mockReturnValue({
    isLoading: false,
    canSubmit: true,
    error: null,
  });
  vi.mocked(useAuth).mockReturnValue(authValue());
});

describe("SubmitEventPage anonymous access contract", () => {
  it("renders the public page instead of redirecting while auth is still loading", () => {
    vi.mocked(useAuth).mockReturnValue(authValue({ loading: true }));

    renderSubmission();

    expect(screen.getByRole("heading", { name: "Submit an Event" })).toBeInTheDocument();
    // Not gated behind auth: the submission form itself is reachable.
    expect(document.querySelector("form.submit-form")).toBeInTheDocument();
  });

  it("renders required name and email inputs for a confirmed anonymous visitor", () => {
    renderSubmission();

    expect(screen.getAllByText("Your info")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Contact info" })).toHaveAttribute(
      "href",
      "#event-form-submitter"
    );
    expect(screen.getByLabelText(/Your name/i)).toBeRequired();
    expect(screen.getByLabelText(/^Email$/i)).toBeRequired();
    expect(screen.queryByText(/Submitting as/i)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Help with signing in" })).toHaveAttribute("href", "/help/dancers#create-an-account-or-sign-in");
    expect(screen.getByRole("link", { name: "Help with event submissions" })).toHaveAttribute("href", "/help/dancers#suggest-an-event");
  });
});

it("explains closed submissions without offering an unavailable form", () => {
  vi.mocked(useSubmissionAccess).mockReturnValue({ isLoading: false, canSubmit: false, error: null });
  renderSubmission();
  expect(screen.getByText("Event submissions are closed right now.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Help with event submissions" })).toHaveAttribute("href", "/help/dancers#suggest-an-event");
  expect(screen.queryByRole("button", { name: "Submit Event" })).not.toBeInTheDocument();
});

describe("SubmitEventPage authenticated access contract", () => {
  // Admin is intentionally absent: an Admin is redirected to the canonical
  // direct-create route instead of rendering the moderated flow. That
  // behavior is covered in SubmitEventPage.routing.test.tsx.
  it.each([
    ["regular user", "user", false, false],
    ["host", "organizer", true, false],
    ["moderator", "moderator", false, true],
  ] as const)("allows a %s to render /submit", (_label, role, isOrganizer, isModerator) => {
    vi.mocked(useAuth).mockReturnValue(
      authValue({
        user: { id: `user-${role}`, app_metadata: { role } } as unknown as User,
        role: role === "user" ? null : role,
        isOrganizer,
        isModerator,
        isAdmin: false,
      })
    );

    renderSubmission();

    expect(
      screen.getByRole("heading", { name: /Submit an Event|Create a new event/i })
    ).toBeInTheDocument();
  });

  it("shows trusted authenticated identity instead of editable contact fields", () => {
    vi.mocked(useAuth).mockReturnValue(
      authValue({
        user: {
          id: "user-authenticated",
          email: "member@example.com",
        } as unknown as User,
        role: null,
      })
    );
    vi.mocked(useOwnProfile).mockReturnValue({
      profile: { display_name: "Maria Santos", username: "mariasalsa" } as never,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    renderSubmission();
    expect(screen.getAllByText("Your info")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Contact info" })).toHaveAttribute(
      "href",
      "#event-form-submitter"
    );
    expect(screen.getByRole("heading", { name: "Your info" })).toBeInTheDocument();

    expect(screen.getByText(/Submitting as/i)).toHaveTextContent("Maria Santos");
    expect(screen.queryByLabelText(/Your name/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Email$/i)).not.toBeInTheDocument();
  });
});

describe("SubmitEventPage address autocomplete", () => {
  it("submits the selected address and resolved metro", async () => {
    vi.mocked(createSubmission).mockResolvedValueOnce("submission-id");
    renderSubmission();

    fireEvent.change(screen.getByLabelText(/Event Title \*/i), {
      target: { value: "Miami Salsa Social" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Social" }));
    fireEvent.change(screen.getByLabelText(/Date \*/i), {
      target: { value: "2026-12-20" },
    });
    fireEvent.change(screen.getByLabelText("Your name"), {
      target: { value: "Maria Santos" },
    });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "maria@example.com" },
    });

    const address = screen.getByRole("combobox", { name: "Address" });
    fireEvent.change(address, { target: { value: "Miami" } });
    fireEvent.click(screen.getByRole("option", { name: "Miami, FL" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit Event" }));

    await waitFor(() =>
      expect(createSubmission).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Miami Salsa Social",
          city: "miami",
          address: "Miami, FL, US",
        }),
        undefined
      )
    );
  });
});
