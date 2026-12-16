import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ProfileEditPage from "./ProfileEditPage";

const mocks = vi.hoisted(() => ({
  auth: {
    user: { id: "user-1", email: "[EMAIL]" } as { id: string; email: string } | null,
  },
  profile: {
    profile: null as unknown,
    isLoading: false,
    error: null as string | null,
    refetch: vi.fn(),
  },
  update: {
    update: vi.fn(),
    isSaving: false,
    error: null as string | null,
  },
}));

vi.mock("../../contexts/useAuth", () => ({
  useAuth: () => mocks.auth,
}));
vi.mock("../../features/metros/hooks/useMetros", () => import("../../test/mockMetros"));

vi.mock("../../features/account/hooks/useOwnProfile", () => ({
  useOwnProfile: () => mocks.profile,
}));

vi.mock("../../features/account/hooks/useUpdateOwnProfile", () => ({
  useUpdateOwnProfile: () => mocks.update,
}));

function renderPage(initialPath = "/profile/edit") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/profile/edit" element={<ProfileEditPage />} />
          <Route path="/profile" element={<p>Profile destination</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

// Mirrors the real composition: MainLayout owns the single <main> landmark
// and the page renders into its <Outlet />.
function renderComposed(initialPath = "/profile/edit") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <main className="page-content">
          <Routes>
            <Route path="/profile/edit" element={<ProfileEditPage />} />
            <Route path="/profile" element={<p>Profile destination</p>} />
          </Routes>
        </main>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

function baseProfile(overrides: Record<string, unknown> = {}) {
  return {
    id: "user-1",
    display_name: "Maria Santos",
    username: "mariasalsa",
    avatar_url: null,
    status: "active",
    status_reason: null,
    created_at: "2026-01-15T00:00:00Z",
    bio: null,
    city: null,
    dance_styles: [],
    instagram: null,
    website: null,
    cover_url: null,
    public_profile: true,
    stats_public: true,
    notification_prefs: {},
    onboarding_completed_at: "2026-01-15T00:00:00Z",
    ...overrides,
  };
}

describe("ProfileEditPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.user = { id: "user-1", email: "[EMAIL]" };
    mocks.profile.profile = null;
    mocks.profile.isLoading = false;
    mocks.profile.error = null;
    mocks.profile.refetch.mockReset();
    mocks.update.update.mockReset();
    mocks.update.update.mockResolvedValue({});
    mocks.update.isSaving = false;
    mocks.update.error = null;
  });

  it("preserves unsaved profile fields when only username identity changes", async () => {
    const user = userEvent.setup();
    mocks.profile.profile = baseProfile({ username_version: 1 });
    const view = renderPage();
    const display = screen.getByLabelText(/display name/i);
    await user.clear(display);
    await user.type(display, "Unsaved name");
    mocks.profile.profile = baseProfile({ username: "newname", username_version: 2 });
    view.rerender(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={["/profile/edit"]}>
          <Routes><Route path="/profile/edit" element={<ProfileEditPage />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(display).toHaveValue("Unsaved name");
    expect(screen.getByLabelText(/^username$/i)).toHaveValue("newname");
    expect(screen.getByLabelText(/^username$/i)).toBeEnabled();
  });

  it("renders a single h1 and the lede, with no eyebrow label above it", () => {
    mocks.profile.profile = baseProfile();
    renderPage();

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.queryByText("PROFILE SETTINGS")).not.toBeInTheDocument();
    expect(screen.getByText(/update how you appear across salsasegura/i)).toBeInTheDocument();
  });

  it("links back to the public profile", () => {
    mocks.profile.profile = baseProfile();
    renderPage();

    const back = screen.getByRole("link", { name: /back to my profile/i });
    expect(back).toHaveAttribute("href", "/profile");
  });

  it("prefills the existing profile values and disables Save until changed", async () => {
    mocks.profile.profile = baseProfile();
    renderPage();

    const displayName = await screen.findByLabelText(/display name/i);
    const save = screen.getByRole("button", { name: "Save Changes" });

    expect((displayName as HTMLInputElement).value).toBe("Maria Santos");
    expect(save).toBeDisabled();
  });

  it("shows the public address under the username field", async () => {
    mocks.profile.profile = baseProfile();
    renderPage();

    expect(
      await screen.findByText((_, element) => {
        if (!element || element.tagName !== "P") return false;
        return (element.textContent ?? "").includes("salsasegura.com/u/mariasalsa");
      })
    ).toBeInTheDocument();
    expect(screen.queryByText(/later update/i)).not.toBeInTheDocument();
  });

  it("enables the username editor when the profile carries a username version", async () => {
    mocks.profile.profile = baseProfile({ username_version: 1 });
    renderPage();

    const username = (await screen.findByLabelText(/^username$/i)) as HTMLInputElement;
    const save = screen.getByRole("button", { name: "Save username" });

    expect(username).toBeEnabled();
    expect(username.value).toBe("mariasalsa");
    expect(save).toBeDisabled();
    expect(screen.queryByText(/cannot change its username right now/i)).not.toBeInTheDocument();
  });

  it("keeps the username editable when there is no username version", async () => {
    mocks.profile.profile = baseProfile();
    renderPage();

    const username = (await screen.findByLabelText(/^username$/i)) as HTMLInputElement;
    const save = screen.getByRole("button", { name: "Save username" });

    expect(username).not.toHaveAttribute("disabled");
    expect(username.value).toBe("mariasalsa");
    // Save button starts disabled until a username is entered and validated
    expect(save).toHaveAttribute("disabled");
  });
  it("links the public profile address when the profile is public", async () => {
    mocks.profile.profile = baseProfile();
    renderPage();

    const link = await screen.findByRole("link", { name: "salsasegura.com/u/mariasalsa" });
    expect(link).toHaveAttribute("href", "/u/mariasalsa");
  });

  it("says the profile is private and shows no address when it is not public", async () => {
    mocks.profile.profile = baseProfile({ public_profile: false });
    renderPage();

    const help = (await screen.findByLabelText(/^username$/i)).getAttribute("aria-describedby") ?? "";
    const hint = help
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent ?? "")
      .join(" ");
    expect(hint).toMatch(/your profile is private/i);
    expect(hint).not.toMatch(/salsasegura\.com\/u\//);
    expect(screen.queryByRole("link", { name: /salsasegura\.com\/u\// })).not.toBeInTheDocument();
  });

  it("shows create-address prompt when no username is set", async () => {
    mocks.profile.profile = baseProfile({ username: null });
    renderPage();

    const help = (await screen.findByLabelText(/^username$/i)).getAttribute("aria-describedby") ?? "";
    const hint = help
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent ?? "")
      .join(" ");

    expect(hint).toMatch(/choose a username to create your public profile address/i);
    expect(hint).not.toMatch(/salsasegura\.com\/u\//);
    expect(screen.queryByRole("link", { name: /salsasegura\.com\/u\// })).not.toBeInTheDocument();
  });

  it("renders the initials avatar fallback when no avatar_url is set", async () => {
    mocks.profile.profile = baseProfile({ display_name: "Maria Santos", avatar_url: null });
    renderPage();

    const heading = await screen.findByRole("heading", { name: "PHOTOS" });
    const section = heading.closest("section") as HTMLElement;
    expect(within(section).getByText("MS")).toBeInTheDocument();
  });

  it("renders the avatar image when avatar_url is set", async () => {
    mocks.profile.profile = baseProfile({ avatar_url: "https://cdn.test/maria.png" });
    renderPage();

    const heading = await screen.findByRole("heading", { name: "PHOTOS" });
    const section = heading.closest("section") as HTMLElement;
    const img = within(section).getByRole("presentation", { hidden: true }) as HTMLImageElement;
    expect(img.getAttribute("src")).toBe("https://cdn.test/maria.png");
    expect(img.getAttribute("alt")).toBe("");
  });

  it("saves the bio, city, dance styles, and links the redesign added", async () => {
    mocks.profile.profile = baseProfile();
    mocks.update.update.mockResolvedValue(baseProfile());
    const user = userEvent.setup();
    renderPage();

    await user.type(await screen.findByLabelText("Bio"), "On2 every Thursday.");
    await user.selectOptions(screen.getByLabelText("City"), "boston");
    await user.click(screen.getByRole("button", { name: "Bachata" }));
    await user.type(screen.getByLabelText("Instagram"), "https://instagram.com/maria");
    await user.type(screen.getByLabelText("Website"), "https://maria.example");

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => expect(mocks.update.update).toHaveBeenCalled());
    const [patch] = mocks.update.update.mock.calls[0];
    expect(patch).toMatchObject({
      bio: "On2 every Thursday.",
      city: "boston",
      dance_styles: ["bachata"],
      instagram: "https://instagram.com/maria",
      website: "https://maria.example",
    });
  });

  it("blocks Save for a non-http link in a social field", async () => {
    mocks.profile.profile = baseProfile();
    const user = userEvent.setup();
    renderPage();

    await user.type(await screen.findByLabelText("Website"), "javascript:alert(1)");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /use a full link starting with https/i
    );
    expect(screen.getByRole("button", { name: "Save Changes" })).toBeDisabled();
  });

  it("offers opt-in digest and DJ owner emails and discloses their unavailable delivery", async () => {
    mocks.profile.profile = baseProfile();
    renderPage();
    const section = await screen.findByRole("region", { name: "NOTIFICATIONS" });
    const switches = within(section).getAllByRole("switch");
    expect(switches.map((s) => s.getAttribute("aria-label"))).toEqual([
      "Weekly digest of what's on",
      "New followers on a DJ page I own",
      "New comments on a DJ page I own",
      "Announcements from instructors I follow",
      "New workshops from instructors I follow",
      "Availability changes from instructors I follow",
      "Studio and school affiliation updates",
      "Reminders about my confirmed lessons",
    ]);
    for (const s of switches) expect(s).toHaveAttribute("aria-checked", "false");
    expect(within(section).getByText(/one-click unsubscribe link/)).toBeInTheDocument();
  });

  it("saves the notification and privacy toggles the owner flipped", async () => {
    mocks.profile.profile = baseProfile({ notification_prefs: { new_events_in_city: true } });
    mocks.update.update.mockResolvedValue(baseProfile());
    const user = userEvent.setup();
    renderPage();

    const activity = await screen.findByRole("switch", { name: "Show my activity numbers on my profile" });
    activity.focus();
    await user.keyboard(" ");
    const digest = screen.getByRole("switch", { name: "Weekly digest of what's on" });
    digest.focus();
    await user.keyboard("{Enter}");
    expect(activity).toHaveAttribute("aria-checked", "false");
    expect(digest).toHaveAttribute("aria-checked", "true");

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => expect(mocks.update.update).toHaveBeenCalled());
    const [patch] = mocks.update.update.mock.calls[0];
    expect(patch.stats_public).toBe(false);
    expect(patch.notification_prefs).toEqual({ new_events_in_city: true, weekly_digest: true });
  });

  it("saves each DJ email toggle as its own key and leaves the others untouched", async () => {
    mocks.profile.profile = baseProfile({ notification_prefs: { weekly_digest: true, email_dj_comments: true } });
    mocks.update.update.mockResolvedValue(baseProfile());
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole("switch", { name: "New followers on a DJ page I own" }));
    await user.click(screen.getByRole("switch", { name: "New comments on a DJ page I own" }));
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => expect(mocks.update.update).toHaveBeenCalled());
    const [patch] = mocks.update.update.mock.calls[0];
    expect(patch.notification_prefs).toEqual({
      weekly_digest: true,
      email_dj_followers: true,
      email_dj_comments: false,
    });
  });

  it("saves profile fields without overwriting untouched consent or protected identity", async () => {
    mocks.profile.profile = baseProfile({ notification_prefs: { weekly_digest: true } });
    mocks.update.update.mockResolvedValue(baseProfile());
    const user = userEvent.setup();
    renderPage();

    const displayName = await screen.findByLabelText(/display name/i);
    await user.clear(displayName);
    await user.type(displayName, "  Maria Lucia  ");

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => expect(mocks.update.update).toHaveBeenCalled());
    const [patch] = mocks.update.update.mock.calls[0];
    expect(patch).toMatchObject({
      display_name: "Maria Lucia",
    });
    expect(patch).not.toHaveProperty("username");
    expect(patch).not.toHaveProperty("role");
    expect(patch).not.toHaveProperty("status");
    // A stale editor must not undo a later email-link unsubscribe on a name save.
    expect(patch).not.toHaveProperty("notification_prefs");
  });

  it("allows typing in the username field when not locked", async () => {
    mocks.profile.profile = baseProfile();
    const user = userEvent.setup();
    renderPage();

    const username = await screen.findByLabelText(/username/i);
    await user.clear(username);
    await user.type(username, "newname");

    expect((username as HTMLInputElement).value).toBe("newname");
  });

  it("surfaces a success notice after a real save and shows the updated value", async () => {
    mocks.profile.profile = baseProfile();
    mocks.update.update.mockResolvedValue(baseProfile({ display_name: "Maria L." }));
    const user = userEvent.setup();
    renderPage();

    const displayName = await screen.findByLabelText(/display name/i);
    await user.clear(displayName);
    await user.type(displayName, "Maria L.");

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(await screen.findByText(/your profile is up to date/i)).toBeInTheDocument();
  });

  it("shows a clean page error without leaking the raw Supabase message", async () => {
    mocks.profile.profile = baseProfile();
    mocks.update.update.mockRejectedValue(
      new Error("duplicate key value violates unique constraint")
    );
    mocks.update.error = "duplicate key value violates unique constraint";
    const user = userEvent.setup();
    renderPage();

    const displayName = await screen.findByLabelText(/display name/i);
    await user.clear(displayName);
    await user.type(displayName, "Maria L.");

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(
      await screen.findByText(/we couldn't save your changes\. please try again\./i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/duplicate key value/i)).not.toBeInTheDocument();
  });

  it("preserves the typed values when a save fails", async () => {
    mocks.profile.profile = baseProfile();
    mocks.update.update.mockRejectedValue(new Error("RLS denied"));
    mocks.update.error = "RLS denied";
    const user = userEvent.setup();
    renderPage();

    const displayName = await screen.findByLabelText(/display name/i);
    await user.clear(displayName);
    await user.type(displayName, "  Maria Lucia  ");

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await screen.findByText(/we couldn't save your changes/i);
    // The component trims only on submit; the input still reflects
    // what the user typed so they can retry without re-typing.
    expect((displayName as HTMLInputElement).value).toBe("  Maria Lucia  ");
  });

  it("disables Save when the display name is blank", async () => {
    mocks.profile.profile = baseProfile();
    const user = userEvent.setup();
    renderPage();

    const displayName = await screen.findByLabelText(/display name/i);
    await user.clear(displayName);

    expect(screen.getByRole("button", { name: "Save Changes" })).toBeDisabled();
  });

  it("routes Cancel back to /profile without invoking the update hook", async () => {
    mocks.profile.profile = baseProfile();
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole("button", { name: "Cancel" }));

    expect(screen.getByText("Profile destination")).toBeInTheDocument();
    expect(mocks.update.update).not.toHaveBeenCalled();
  });

  it("renders a loading skeleton while the profile is pending", () => {
    mocks.profile.profile = null;
    mocks.profile.isLoading = true;
    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent(/loading your profile/i);
    expect(screen.queryByRole("button", { name: "Save Changes" })).not.toBeInTheDocument();
  });

  it("renders an error card with a Try Again retry affordance", async () => {
    mocks.profile.profile = null;
    mocks.profile.error = "Network unavailable";
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent(/we couldn't load your profile/i);

    await user.click(screen.getByRole("button", { name: "Try Again" }));
    expect(mocks.profile.refetch).toHaveBeenCalledOnce();
  });

  function photoSection() {
    const heading = screen.getByRole("heading", { name: "PHOTOS" });
    return heading.closest("section") as HTMLElement;
  }

  it("shows the avatar preview only for a URL already on the profile, never from typed input", () => {
    mocks.profile.profile = baseProfile({ avatar_url: "https://cdn.test/ok.png" });
    renderPage();

    const img = photoSection().querySelector("img") as HTMLImageElement;
    expect(img).not.toBeNull();
    expect(img.getAttribute("src")).toBe("https://cdn.test/ok.png");
    expect(img.getAttribute("referrerpolicy")).toBe("no-referrer");
  });

  it("falls back to initials when a syntactically valid preview image fails to load", async () => {
    mocks.profile.profile = baseProfile({ avatar_url: "https://cdn.test/gone.png" });
    renderPage();

    const img = (await screen.findByRole("presentation", { hidden: true })) as HTMLImageElement;
    fireEvent.error(img);

    const section = photoSection();
    expect(section.querySelector("img")).toBeNull();
    expect(within(section).getByText("MS")).toBeInTheDocument();
  });

  it("has no Photo URL text field — avatar changes only through upload", async () => {
    mocks.profile.profile = baseProfile();
    renderPage();

    await screen.findByRole("heading", { name: "PHOTOS" });
    expect(screen.queryByLabelText("Photo URL")).not.toBeInTheDocument();
    // No URL field: the photo changes only through the upload control.
    expect(screen.getByRole("button", { name: "Choose photo" })).toBeInTheDocument();
    expect(screen.getByLabelText("Profile photo")).toHaveAttribute("type", "file");
  });

  // ---- Phase 6 correction: accessibility claims must be true ----

  it("contributes no main landmark of its own, leaving MainLayout's as the only one", () => {
    mocks.profile.profile = baseProfile();
    renderComposed();

    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("associates the username hint text with the username input", async () => {
    mocks.profile.profile = baseProfile();
    renderPage();

    const username = (await screen.findByLabelText(/^username$/i)) as HTMLInputElement;
    const describedBy = username.getAttribute("aria-describedby") ?? "";
    expect(describedBy).toBeTruthy();
    const help = describedBy
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent ?? "")
      .join(" ");
    expect(help).toMatch(/3–24 letters, numbers, or underscores/i);
  });

  it("has no Cover Photo URL text field — cover changes only through upload", async () => {
    mocks.profile.profile = baseProfile();
    renderPage();

    await screen.findByRole("heading", { name: "PHOTOS" });
    expect(screen.queryByLabelText("Cover Photo URL")).not.toBeInTheDocument();
    // No URL field: the cover changes only through the upload control.
    expect(screen.getByRole("button", { name: "Choose cover photo" })).toBeInTheDocument();
    expect(screen.getByLabelText("Cover photo")).toHaveAttribute("type", "file");
  });

  it("marks a blank required display name as invalid", async () => {
    mocks.profile.profile = baseProfile();
    const user = userEvent.setup();
    renderPage();

    const displayName = (await screen.findByLabelText(/display name/i)) as HTMLInputElement;
    expect(displayName.getAttribute("aria-invalid")).toBeNull();

    await user.clear(displayName);

    expect(displayName.getAttribute("aria-invalid")).toBe("true");
    const describedBy = displayName.getAttribute("aria-describedby");
    expect(document.getElementById(describedBy as string)?.textContent).toMatch(/required/i);
  });
});
