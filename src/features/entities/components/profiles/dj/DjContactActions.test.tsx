import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PublicEntityPage from "../../../../../pages/PublicEntityPage";

const rpc = vi.hoisted(() => vi.fn());
const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
const memberships = vi.hoisted(() => ({ data: undefined as { kind: string; id: string }[] | undefined }));
vi.mock("../../../../../lib/supabase", () => ({ supabase: { rpc, functions: { invoke: vi.fn() } } }));
vi.mock("../../../../metros/hooks/useMetros", () => ({
  useMetros: () => ({ metros: [{ slug: "new-york-city", name: "New York City" }], loading: false, error: null }),
}));
vi.mock("../../../../../contexts/useAuth", () => ({ useAuth: () => ({ user: auth.user, loading: false }) }));
vi.mock("../../../../workspaces/hooks/useMyEntityMemberships", () => ({
  useMyEntityMemberships: () => memberships,
  useMyEntityClaims: () => ({ data: [], isPending: false }),
  useEntityHasOwner: () => ({ data: true, isPending: false }),
}));

const dj = {
  kind: "dj" as const, id: "dj-1", name: "DJ Luz", slug: "dj-luz", description: null, image_url: null,
  city: "Bronx", state_region: "NY", country: "US", address: null, website: null, instagram: null,
};

type FollowState = { following: boolean; can_follow: boolean; muted: boolean };
let followState: FollowState;
let followers: { total: number; items: { kind: string; name: string; slug: string; image_url: string | null }[] };

/** The visitor's live relationship; dj_follow / dj_unfollow / mute RPCs update it like the database would. */
function mockRpc() {
  rpc.mockImplementation((name: string) => {
    switch (name) {
      case "public_entity_detail":
        return Promise.resolve({ data: { entity: dj, upcoming: [], past: [], related: [], dj_profile: { specialties: [], social_links: {}, music_links: [], top_friends: [], booking_open: true } }, error: null });
      case "public_dj_performances":
        return Promise.resolve({ data: { scope: "upcoming", total: 0, limit: 8, offset: 0, items: [] }, error: null });
      case "public_dj_followers":
        return Promise.resolve({ data: followers, error: null });
      case "my_dj_follow_state":
        return Promise.resolve({ data: followState, error: null });
      case "my_entity_memberships":
        return Promise.resolve({ data: memberships.data ?? [], error: null });
      case "entity_has_owner":
        return Promise.resolve({ data: true, error: null });
      case "dj_follow":
        followState = { ...followState, following: true };
        return Promise.resolve({ data: null, error: null });
      case "dj_unfollow":
        followState = { ...followState, following: false };
        return Promise.resolve({ data: null, error: null });
      case "member_mute_dj":
        followState = { ...followState, muted: true };
        return Promise.resolve({ data: null, error: null });
      case "member_unmute_dj":
        followState = { ...followState, muted: false };
        return Promise.resolve({ data: null, error: null });
      default:
        return Promise.resolve({ data: null, error: null });
    }
  });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/dj/dj-luz"]}>
        <Routes><Route path="/dj/:slug" element={<PublicEntityPage kind="dj" />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function contactPanel() {
  return (await screen.findByRole("heading", { name: "Contacting DJ Luz" })).closest("section")!;
}

beforeEach(() => {
  rpc.mockReset();
  auth.user = null;
  memberships.data = undefined;
  followState = { following: false, can_follow: false, muted: false };
  followers = { total: 0, items: [] };
  mockRpc();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DJ contact panel action sets", () => {
  it("anon: sign in to follow, share and book; no follow state request, no block", async () => {
    const contact = await (renderPage(), contactPanel());
    expect(within(contact).getByRole("link", { name: "Sign in to follow" })).toHaveAttribute("href", "/signin");
    expect(within(contact).getByRole("button", { name: "Share profile" })).toBeInTheDocument();
    expect(within(contact).getByRole("link", { name: "Book This DJ" })).toHaveAttribute("href", "#dj-book");
    expect(within(contact).queryByRole("button", { name: /^Follow/ })).toBeNull();
    expect(within(contact).queryByRole("button", { name: "Block" })).toBeNull();
    expect(within(contact).queryByRole("button", { name: "Report profile" })).toBeNull();
    expect(rpc.mock.calls.some(([name]) => name === "my_dj_follow_state")).toBe(false);
  });

  it("member: follow toggles to Following and back; block toggles to Unblock", async () => {
    auth.user = { id: "member-1" };
    followState = { following: false, can_follow: true, muted: false };
    renderPage();
    const contact = await contactPanel();
    const follow = await within(contact).findByRole("button", { name: "Follow" });
    fireEvent.click(follow);
    await waitFor(() => expect(within(contact).getByRole("button", { name: "Following" })).toHaveAttribute("aria-pressed", "true"));
    expect(rpc).toHaveBeenCalledWith("dj_follow", { p_dj_id: "dj-1" });
    fireEvent.click(within(contact).getByRole("button", { name: "Following" }));
    await waitFor(() => expect(within(contact).getByRole("button", { name: "Follow" })).toHaveAttribute("aria-pressed", "false"));
    expect(rpc).toHaveBeenCalledWith("dj_unfollow", { p_dj_id: "dj-1" });

    fireEvent.click(within(contact).getByRole("button", { name: "Block" }));
    await waitFor(() => expect(within(contact).getByRole("button", { name: "Unblock" })).toHaveAttribute("aria-pressed", "true"));
    expect(rpc).toHaveBeenCalledWith("member_mute_dj", { p_dj_id: "dj-1" });
    fireEvent.click(within(contact).getByRole("button", { name: "Unblock" }));
    await waitFor(() => expect(within(contact).getByRole("button", { name: "Block" })).toBeInTheDocument());
    expect(rpc).toHaveBeenCalledWith("member_unmute_dj", { p_dj_id: "dj-1" });
    expect(within(contact).queryByRole("link", { name: "Sign in to follow" })).toBeNull();
  });

  it("owner: share and book only, no follow, block or sign-in prompt", async () => {
    auth.user = { id: "owner-1" };
    memberships.data = [{ kind: "dj", id: "dj-1" }];
    followState = { following: false, can_follow: false, muted: false };
    renderPage();
    const contact = await contactPanel();
    await waitFor(() => expect(rpc.mock.calls.some(([name]) => name === "my_dj_follow_state")).toBe(true));
    expect(within(contact).getByRole("button", { name: "Share profile" })).toBeInTheDocument();
    expect(within(contact).queryByRole("button", { name: /^Follow/ })).toBeNull();
    expect(within(contact).queryByRole("button", { name: "Block" })).toBeNull();
    expect(within(contact).queryByRole("link", { name: "Sign in to follow" })).toBeNull();
  });

  it("blocked member: same controls as signed out for interactive actions, without revealing the block", async () => {
    auth.user = { id: "blocked-1" };
    followState = { following: false, can_follow: false, muted: false };
    renderPage();
    const contact = await contactPanel();
    await waitFor(() => expect(rpc.mock.calls.some(([name]) => name === "my_dj_follow_state")).toBe(true));
    expect(within(contact).getByRole("button", { name: "Share profile" })).toBeInTheDocument();
    expect(within(contact).queryByRole("button", { name: /^Follow/ })).toBeNull();
    expect(within(contact).queryByRole("button", { name: "Block" })).toBeNull();
    expect(within(contact).queryByRole("link", { name: "Sign in to follow" })).toBeNull();
    expect(screen.queryByText(/blocked/i)).toBeNull();
  });

  it("share uses Web Share when available and falls back to copy", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, share, clipboard: { writeText } });
    renderPage();
    const contact = await contactPanel();
    fireEvent.click(within(contact).getByRole("button", { name: "Share profile" }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(share.mock.calls[0][0].url).toContain("/dj/dj-luz");
    expect(writeText).not.toHaveBeenCalled();

    share.mockRejectedValueOnce(new Error("no share sheet"));
    fireEvent.click(within(contact).getByRole("button", { name: "Share profile" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(await within(contact).findByText("Link copied")).toBeInTheDocument();
  });
});

describe("DJ followers panel", () => {
  it("counts every follower but names only public ones, linking to member profiles", async () => {
    followers = {
      total: 2,
      items: [{ kind: "member", name: "Marisol P", slug: "marisol", image_url: null }],
    };
    renderPage();
    const panel = (await screen.findByRole("heading", { name: /Followers\s*·\s*2/ })).closest("section")!;
    expect(within(panel).getByRole("link", { name: /Marisol P/ })).toHaveAttribute("href", "/u/marisol");
    expect(within(panel).getAllByRole("link")).toHaveLength(1);
  });

  it("shows an empty state with the zero count", async () => {
    renderPage();
    const panel = (await screen.findByRole("heading", { name: /Followers\s*·\s*0/ })).closest("section")!;
    expect(within(panel).getByText("No followers yet.")).toBeInTheDocument();
  });
});
