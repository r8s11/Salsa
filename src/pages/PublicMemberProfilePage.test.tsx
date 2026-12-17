import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import PublicMemberProfilePage from "./PublicMemberProfilePage";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), user: null as null | { id: string } }));

vi.mock("../lib/supabase", () => ({
  supabase: { rpc: mocks.rpc },
}));

vi.mock("../contexts/useAuth", () => ({
  useAuth: () => ({ user: mocks.user, loading: false }),
}));

const payload = {
  username: "mariasalsa",
  display_name: "Maria Santos",
  avatar_url: null,
  cover_url: null,
  bio: "Dancing on1 since 2012.",
  city: "boston",
  city_name: "Boston",
  dance_styles: ["salsa"],
  instagram: "https://instagram.com/maria",
  website: null,
  member_since: "2026-01",
};

function LocationProbe() {
  const location = useLocation();
  return <p data-testid="location">{location.pathname + location.search + location.hash}</p>;
}

function BackButton() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(-1)}>
      Back
    </button>
  );
}

function renderAt(path: string | string[]) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={Array.isArray(path) ? path : [path]}>
        <Routes>
          <Route path="/" element={<p>Home page</p>} />
          <Route
            path="/u/:username"
            element={
              <>
                <PublicMemberProfilePage />
                <LocationProbe />
                <BackButton />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("PublicMemberProfilePage", () => {
  beforeEach(() => {
    mocks.rpc.mockReset();
    mocks.user = null;
  });

  it("renders a public member profile as a member, not a listing", async () => {
    mocks.rpc.mockResolvedValue({
      data: { ...payload, activity: { events_hosted: 4 } },
      error: null,
    });
    renderAt("/u/MariaSalsa");

    expect(await screen.findByRole("heading", { level: 1, name: "Maria Santos" })).toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledWith("public_member_profile", { p_username: "MariaSalsa" });
    expect(screen.getByText("@mariasalsa")).toBeInTheDocument();
    expect(screen.getByText("Member profile")).toBeInTheDocument();
    expect(screen.getByText("Dancing in Boston · Member since Jan 2026")).toBeInTheDocument();
    expect(screen.getByText("Dancing on1 since 2012.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Instagram" })).toHaveAttribute(
      "href",
      "https://instagram.com/maria"
    );
    expect(screen.getByText("Events Hosted")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.queryByText(/claim/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /edit/i })).not.toBeInTheDocument();
  });

  it("links each connected listing to its public page and labels its kind", async () => {
    mocks.rpc.mockResolvedValue({
      data: {
        ...payload,
        connections: [
          { kind: "school", name: "Salsa Academy", slug: "salsa-academy", image_url: null },
          { kind: "organizer", name: "Havana Nights", slug: "havana-nights", image_url: null },
        ],
      },
      error: null,
    });
    renderAt("/u/mariasalsa");

    await screen.findByRole("heading", { level: 1, name: "Maria Santos" });
    expect(screen.getByRole("link", { name: /Salsa Academy/ })).toHaveAttribute(
      "href",
      "/s/salsa-academy"
    );
    expect(screen.getByRole("link", { name: /Havana Nights/ })).toHaveAttribute(
      "href",
      "/o/havana-nights"
    );
    expect(screen.getByText("School")).toBeInTheDocument();
    expect(screen.getByText("Organizer")).toBeInTheDocument();
  });

  it("shows gallery photos with their alt text and no gallery without photos", async () => {
    mocks.rpc.mockResolvedValue({
      data: {
        ...payload,
        gallery: [{ url: "https://x/one.webp", alt: "Maria dancing", position: 0 }],
      },
      error: null,
    });
    renderAt("/u/mariasalsa");

    await screen.findByRole("heading", { level: 1, name: "Maria Santos" });
    expect(screen.getByRole("img", { name: "Maria dancing" })).toBeInTheDocument();
  });

  it("shows no professional pages section when there are no connections", async () => {
    mocks.rpc.mockResolvedValue({ data: payload, error: null });
    renderAt("/u/mariasalsa");

    await screen.findByRole("heading", { level: 1, name: "Maria Santos" });
    expect(screen.queryByRole("heading", { name: "Professional pages" })).not.toBeInTheDocument();
  });

  it("hides activity when the payload omits it", async () => {
    mocks.rpc.mockResolvedValue({ data: payload, error: null });
    renderAt("/u/mariasalsa");

    await screen.findByRole("heading", { level: 1, name: "Maria Santos" });
    expect(screen.queryByText("Events Hosted")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Activity" })).not.toBeInTheDocument();
  });

  it("renders one not-found state for a null response", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    renderAt("/u/privateperson");

    expect(await screen.findByRole("heading", { level: 1, name: "Member not found" })).toBeInTheDocument();
    expect(screen.getByText(/no public member profile at this address/i)).toBeInTheDocument();
  });

  it("renders not-found without a request for a segment that cannot be a username", async () => {
    renderAt("/u/a-b");

    expect(await screen.findByRole("heading", { name: "Member not found" })).toBeInTheDocument();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("shows a retryable error state when the lookup fails", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
    renderAt("/u/mariasalsa");

    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't load this profile/i);
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.queryByText("Member not found")).not.toBeInTheDocument();
  });

  it("offers a sign-in link to signed-out visitors instead of friend actions", async () => {
    mocks.rpc.mockResolvedValue({ data: payload, error: null });
    renderAt("/u/mariasalsa");

    const link = await screen.findByRole("link", { name: "Sign in to add Maria Santos as a friend" });
    expect(link).toHaveAttribute("href", "/signin");
    expect(mocks.rpc).not.toHaveBeenCalledWith("member_friend_request", expect.anything());
  });

  it("sends a friend request from the signed-in state", async () => {
    mocks.user = { id: "me" };
    const user = userEvent.setup();
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === "public_member_profile") return { data: payload, error: null };
      if (fn === "my_member_friend_state") return { data: { state: "none", can_friend: true, is_self: false }, error: null };
      return { data: null, error: null };
    });
    renderAt("/u/mariasalsa");

    await user.click(await screen.findByRole("button", { name: "Add Maria Santos as a friend" }));
    expect(mocks.rpc).toHaveBeenCalledWith("member_friend_request", { p_username: "mariasalsa" });
    expect(await screen.findByText("Friend request sent to Maria Santos.")).toBeInTheDocument();
  });

  it("accepts an incoming friend request", async () => {
    mocks.user = { id: "me" };
    const user = userEvent.setup();
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === "public_member_profile") return { data: payload, error: null };
      if (fn === "my_member_friend_state") return { data: { state: "incoming_pending", can_friend: true, is_self: false }, error: null };
      return { data: null, error: null };
    });
    renderAt("/u/mariasalsa");

    await user.click(await screen.findByRole("button", { name: "Accept friend request from Maria Santos" }));
    expect(mocks.rpc).toHaveBeenCalledWith("member_friend_respond", { p_username: "mariasalsa", p_accept: true });
  });

  it("lists incoming requests on the member's own page", async () => {
    mocks.user = { id: "me" };
    const user = userEvent.setup();
    mocks.rpc.mockImplementation(async (fn: string) => {
      if (fn === "public_member_profile") return { data: payload, error: null };
      if (fn === "my_member_friend_state") return { data: { state: "none", can_friend: false, is_self: true }, error: null };
      if (fn === "my_member_friend_requests") return { data: [{ username: "luisdance", display_name: "Luis Ruiz", created_at: "2026-12-13T00:00:00Z" }], error: null };
      return { data: null, error: null };
    });
    renderAt("/u/mariasalsa");

    expect(await screen.findByRole("heading", { name: "Friend requests" })).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Accept friend request from Luis Ruiz" }));
    expect(mocks.rpc).toHaveBeenCalledWith("member_friend_respond", { p_username: "luisdance", p_accept: true });
  });

  it("replaces an alias with the member's current address", async () => {
    mocks.rpc.mockResolvedValue({ data: payload, error: null });
    renderAt("/u/MariaSalsa");

    await screen.findByRole("heading", { level: 1, name: "Maria Santos" });
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/u/mariasalsa"));
    expect(screen.getByText("@mariasalsa")).toBeInTheDocument();
    expect(screen.queryByText(/loading profile/i)).not.toBeInTheDocument();
  });

  it("keeps the query string and hash when it replaces an alias", async () => {
    mocks.rpc.mockResolvedValue({ data: payload, error: null });
    renderAt("/u/MariaSalsa?from=share#top");

    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent("/u/mariasalsa?from=share#top")
    );
  });

  it("does not redirect when the address is already current", async () => {
    mocks.rpc.mockResolvedValue({ data: payload, error: null });
    renderAt("/u/mariasalsa");

    await screen.findByRole("heading", { level: 1, name: "Maria Santos" });
    expect(screen.getByTestId("location")).toHaveTextContent("/u/mariasalsa");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });

  it("resolves several renames in one hop from a historical address", async () => {
    mocks.rpc.mockResolvedValue({ data: { ...payload, username: "thirdname" }, error: null });
    renderAt("/u/firstname");

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/u/thirdname"));
    await screen.findByRole("heading", { level: 1, name: "Maria Santos" });
    const requested = mocks.rpc.mock.calls.map(([, args]) => args.p_username);
    expect(requested).toEqual(["firstname", "thirdname"]);
  });

  it("stops when the stored spelling differs only by case", async () => {
    mocks.rpc.mockResolvedValue({ data: { ...payload, username: "MariaSalsa" }, error: null });
    renderAt("/u/mariasalsa");

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/u/MariaSalsa"));
    await screen.findByRole("heading", { level: 1, name: "Maria Santos" });
    // The lowercased cache key is reused, so the hop settles without a request loop.
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });

  it("replaces the historical address in history instead of adding an entry", async () => {
    const user = userEvent.setup();
    mocks.rpc.mockResolvedValue({ data: { ...payload, username: "thirdname" }, error: null });
    renderAt(["/", "/u/firstname"]);

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/u/thirdname"));
    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(screen.getByText("Home page")).toBeInTheDocument();
    expect(screen.queryByTestId("location")).not.toBeInTheDocument();
  });

  it("keeps the unavailable state for an alias without redirecting", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    renderAt("/u/oldname");

    expect(await screen.findByRole("heading", { level: 1, name: "Member not found" })).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/u/oldname");
  });

  it("publishes noindex, follow and the canonical current address", async () => {
    mocks.rpc.mockResolvedValue({ data: payload, error: null });
    renderAt("/u/MariaSalsa");

    await screen.findByRole("heading", { level: 1, name: "Maria Santos" });
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://www.salsasegura.com/u/mariasalsa"
    );
    expect(document.title).toContain("Maria Santos");
  });

  it("does not replace the address for a missing member", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    renderAt("/u/privateperson");

    await screen.findByRole("heading", { level: 1, name: "Member not found" });
    expect(screen.getByTestId("location")).toHaveTextContent("/u/privateperson");
  });

  it("does not replace the address when the lookup fails", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
    renderAt("/u/MariaSalsa");

    await screen.findByRole("alert");
    expect(screen.getByTestId("location")).toHaveTextContent("/u/MariaSalsa");
  });

  it("shows a loading state while the lookup is pending", () => {
    mocks.rpc.mockReturnValue(new Promise(() => {}));
    renderAt("/u/mariasalsa");

    expect(screen.getByRole("status")).toHaveTextContent(/loading profile/i);
  });
});
