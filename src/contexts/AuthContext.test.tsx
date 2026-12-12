import { describe, expect, it, vi, beforeEach } from "vitest";
import { StrictMode, useState } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import type { Session, User } from "@supabase/supabase-js";
import { AuthProvider } from "./AuthContext";
import { useAuth } from "./useAuth";

vi.mock("../lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(),
      resend: vi.fn(),
      resetPasswordForEmail: vi.fn(),
    },
    rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
  },
  supabaseAuthStorageKey: "sb-salsa-test-auth-token",
}));

const analytics = vi.hoisted(() => ({
  identify: vi.fn(),
  reset: vi.fn(),
  firstTouch: null as null | Record<string, string>,
}));
vi.mock("../shared/analytics/posthog", () => ({
  posthog: { identify: analytics.identify, reset: analytics.reset },
}));
vi.mock("../shared/analytics/attribution", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../shared/analytics/attribution")>()),
  getFirstTouch: () => analytics.firstTouch,
}));

import { supabase, supabaseAuthStorageKey } from "../lib/supabase";

function makeUser(role: string): User {
  return {
    id: `user-${role}`,
    app_metadata: { role },
    user_metadata: {},
    aud: "authenticated",
    created_at: new Date().toISOString(),
  } as User;
}

function makeSession(user: User): Session {
  return {
    access_token: "token",
    refresh_token: "refresh",
    expires_in: 3600,
    token_type: "bearer",
    user,
  } as Session;
}

let capturedSignIn: { error: Error | null; user: User | null } | undefined;
let capturedSignUp: { error: Error | null; session: Session | null; user: User | null } | undefined;
let capturedSignOut: { error: Error | null } | undefined;

function SignInTrigger() {
  const { signInWithPassword, user, role } = useAuth();
  return (
    <div>
      <div data-testid="user-id">{user?.id ?? "none"}</div>
      <div data-testid="role">{role ?? "none"}</div>
      <button
        onClick={async () => {
          capturedSignIn = await signInWithPassword("user@example.com", "password123");
        }}
      >
        sign in
      </button>
    </div>
  );
}

function SignUpTrigger() {
  const { signUp, user, role } = useAuth();
  return (
    <div>
      <div data-testid="user-id">{user?.id ?? "none"}</div>
      <div data-testid="role">{role ?? "none"}</div>
      <button
        onClick={async () => {
          capturedSignUp = await signUp("new@example.com", "password123");
        }}
      >
        sign up
      </button>
    </div>
  );
}

function SignOutTrigger({ scope }: { scope: "local" | "others" | "global" }) {
  const { signOut, user, session } = useAuth();
  return (
    <div>
      <div data-testid="sign-out-user-id">{user?.id ?? "none"}</div>
      <div data-testid="sign-out-session">{session ? "present" : "none"}</div>
      <button
        onClick={async () => {
          capturedSignOut = await signOut(scope);
        }}
      >
        sign out
      </button>
    </div>
  );
}

function DeletedAccountTrigger() {
  const { clearDeletedAccount, user, session } = useAuth();
  return (
    <div>
      <div data-testid="deleted-user-id">{user?.id ?? "none"}</div>
      <div data-testid="deleted-session">{session ? "present" : "none"}</div>
      <button type="button" onClick={clearDeletedAccount}>
        clear deleted account
      </button>
    </div>
  );
}

function PasswordResetTrigger() {
  const { requestPasswordReset } = useAuth();
  const [result, setResult] = useState<{ error: Error | null } | undefined>();
  return (
    <div>
      <div data-testid="reset-error">
        {result ? (result.error ? result.error.message : "none") : "pending"}
      </div>
      <button
        onClick={async () => {
          setResult(await requestPasswordReset("user@example.com"));
        }}
      >
        request reset
      </button>
    </div>
  );
}

describe("AuthContext sign-in state race", () => {
  beforeEach(() => {
    capturedSignIn = undefined;
    capturedSignUp = undefined;
    vi.mocked(supabase.auth.signInWithPassword).mockReset();
    vi.mocked(supabase.auth.signUp).mockReset();
    capturedSignOut = undefined;
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: null } } as never);
    vi.mocked(supabase.auth.signOut).mockReset();
  });

  it("resolves signInWithPassword with the fresh user and updates context state synchronously", async () => {
    const organizer = makeUser("organizer");
    const session = makeSession(organizer);
    vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
      data: { user: organizer, session },
      error: null,
    } as never);

    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <SignInTrigger />
        </AuthProvider>
      </QueryClientProvider>
    );

    await act(async () => {
      screen.getByText("sign in").click();
    });

    // The returned value must carry the fresh user without waiting for a
    // subsequent render/act cycle driven by onAuthStateChange.
    expect(capturedSignIn?.error).toBeNull();
    expect(capturedSignIn?.user?.id).toBe(organizer.id);

    // Context state (user/role) must already reflect the fresh session by
    // the time `act` flushes — no extra `waitFor` polling needed.
    expect(screen.getByTestId("user-id")).toHaveTextContent(organizer.id);
    expect(screen.getByTestId("role")).toHaveTextContent("organizer");
  });

  it("resolves signUp with a derived user from the returned session", async () => {
    const admin = makeUser("admin");
    const session = makeSession(admin);
    vi.mocked(supabase.auth.signUp).mockResolvedValue({
      data: { user: admin, session },
      error: null,
    } as never);

    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <SignUpTrigger />
        </AuthProvider>
      </QueryClientProvider>
    );

    await act(async () => {
      screen.getByText("sign up").click();
    });

    expect(capturedSignUp?.error).toBeNull();
    expect(capturedSignUp?.user?.id).toBe(admin.id);
    expect(capturedSignUp?.session).toBe(session);

    expect(screen.getByTestId("user-id")).toHaveTextContent(admin.id);
    expect(screen.getByTestId("role")).toHaveTextContent("admin");
  });

  it("resolves signUp with a null user when no session is created (email confirmation pending)", async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValue({
      data: { user: null, session: null },
      error: null,
    } as never);

    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <SignUpTrigger />
        </AuthProvider>
      </QueryClientProvider>
    );

    await act(async () => {
      screen.getByText("sign up").click();
    });

    expect(capturedSignUp?.error).toBeNull();
    expect(capturedSignUp?.session).toBeNull();
    expect(capturedSignUp?.user).toBeNull();
  });
});

describe("AuthContext scoped sign-out", () => {
  it("clears local auth and private query state only after a successful local sign-out", async () => {
    const organizer = makeUser("organizer");
    const session = makeSession(organizer);
    const queryClient = new QueryClient();
    queryClient.setQueryData(["private", organizer.id], { secret: "private event data" });
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session } } as never);
    vi.mocked(supabase.auth.signOut).mockResolvedValue({ error: null } as never);

    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SignOutTrigger scope="local" />
        </AuthProvider>
      </QueryClientProvider>
    );

    await waitFor(() =>
      expect(screen.getByTestId("sign-out-user-id")).toHaveTextContent(organizer.id)
    );

    await act(async () => {
      screen.getByText("sign out").click();
    });

    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(capturedSignOut?.error).toBeNull();
    expect(screen.getByTestId("sign-out-user-id")).toHaveTextContent("none");
    expect(screen.getByTestId("sign-out-session")).toHaveTextContent("none");
    expect(queryClient.getQueryData(["private", organizer.id])).toBeUndefined();
  });

  it("keeps current auth and private query state after successful other-session sign-out", async () => {
    const organizer = makeUser("organizer");
    const session = makeSession(organizer);
    const queryClient = new QueryClient();
    queryClient.setQueryData(["private", organizer.id], { secret: "private event data" });
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session } } as never);
    vi.mocked(supabase.auth.signOut).mockResolvedValue({ error: null } as never);

    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SignOutTrigger scope="others" />
        </AuthProvider>
      </QueryClientProvider>
    );

    await waitFor(() =>
      expect(screen.getByTestId("sign-out-user-id")).toHaveTextContent(organizer.id)
    );

    await act(async () => {
      screen.getByText("sign out").click();
    });

    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: "others" });
    expect(capturedSignOut?.error).toBeNull();
    expect(screen.getByTestId("sign-out-user-id")).toHaveTextContent(organizer.id);
    expect(screen.getByTestId("sign-out-session")).toHaveTextContent("present");
    expect(queryClient.getQueryData(["private", organizer.id])).toEqual({
      secret: "private event data",
    });
  });
});

describe("AuthContext deleted-account cleanup", () => {
  it("clears local identity and private queries even if post-deletion local sign-out fails", async () => {
    const organizer = makeUser("organizer");
    const session = makeSession(organizer);
    const queryClient = new QueryClient();
    queryClient.setQueryData(["private", organizer.id], { secret: "private event data" });
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session } } as never);
    vi.mocked(supabase.auth.signOut).mockResolvedValue({
      error: new Error("Auth user no longer exists"),
    } as never);

    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <DeletedAccountTrigger />
        </AuthProvider>
      </QueryClientProvider>
    );
    localStorage.setItem(supabaseAuthStorageKey, JSON.stringify(session));
    localStorage.setItem(`${supabaseAuthStorageKey}-user`, JSON.stringify({ user: organizer }));

    await waitFor(() =>
      expect(screen.getByTestId("deleted-user-id")).toHaveTextContent(organizer.id)
    );

    await act(async () => {
      screen.getByText("clear deleted account").click();
    });

    expect(screen.getByTestId("deleted-user-id")).toHaveTextContent("none");
    expect(screen.getByTestId("deleted-session")).toHaveTextContent("none");
    expect(queryClient.getQueryData(["private", organizer.id])).toBeUndefined();
    expect(localStorage.getItem(supabaseAuthStorageKey)).toBeNull();
    expect(localStorage.getItem(`${supabaseAuthStorageKey}-user`)).toBeNull();
  });
});

describe("AuthContext password recovery", () => {
  it("sends a recovery email to the app's own callback route", async () => {
    vi.mocked(supabase.auth.resetPasswordForEmail).mockResolvedValue({
      data: {},
      error: null,
    } as never);

    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <PasswordResetTrigger />
        </AuthProvider>
      </QueryClientProvider>
    );

    await act(async () => {
      screen.getByText("request reset").click();
    });

    expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith("user@example.com", {
      redirectTo: `${window.location.origin}/auth/callback`,
    });
    expect(screen.getByTestId("reset-error")).toHaveTextContent("none");
  });

  it("surfaces an error from resetPasswordForEmail without throwing", async () => {
    vi.mocked(supabase.auth.resetPasswordForEmail).mockResolvedValue({
      data: null,
      error: new Error("Too many requests"),
    } as never);

    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <PasswordResetTrigger />
        </AuthProvider>
      </QueryClientProvider>
    );

    await act(async () => {
      screen.getByText("request reset").click();
    });

    expect(screen.getByTestId("reset-error")).toHaveTextContent("Too many requests");
  });
});

describe("AuthContext first-touch attribution", () => {
  const touch = {
    utm_source: "instagram",
    utm_medium: "organic_social",
    landing_path: "/submit",
    captured_at: "2026-05-01T12:00:00.000Z",
  };

  beforeEach(() => {
    analytics.identify.mockClear();
    analytics.firstTouch = null;
    vi.mocked(supabase.rpc).mockClear();
    vi.mocked(supabase.auth.signUp).mockReset();
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: null } } as never);
  });

  function renderSignUp() {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <SignUpTrigger />
        </AuthProvider>
      </QueryClientProvider>
    );
  }

  it("stores the tab's first touch in signup metadata so email confirmation keeps it", async () => {
    analytics.firstTouch = touch;
    vi.mocked(supabase.auth.signUp).mockResolvedValue({ data: { user: null, session: null }, error: null } as never);
    renderSignUp();
    await act(async () => {
      screen.getByText("sign up").click();
    });
    expect(supabase.auth.signUp).toHaveBeenCalledWith(
      expect.objectContaining({ options: expect.objectContaining({ data: { first_touch: touch } }) })
    );
  });

  it("omits signup metadata on a direct visit", async () => {
    vi.mocked(supabase.auth.signUp).mockResolvedValue({ data: { user: null, session: null }, error: null } as never);
    renderSignUp();
    await act(async () => {
      screen.getByText("sign up").click();
    });
    expect(vi.mocked(supabase.auth.signUp).mock.calls[0][0].options).not.toHaveProperty("data");
  });

  it("records the first touch on the profile and as set-once person properties", async () => {
    analytics.firstTouch = touch;
    const user = makeUser("user");
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: makeSession(user) } } as never);
    renderSignUp();
    await waitFor(() => expect(analytics.identify).toHaveBeenCalled());
    expect(analytics.identify).toHaveBeenCalledWith(
      user.id,
      expect.any(Object),
      expect.objectContaining({ first_utm_source: "instagram", first_landing_path: "/submit" })
    );
    expect(supabase.rpc).toHaveBeenCalledWith("record_profile_first_touch", { p_first_touch: touch });
  });

  it("falls back to the first touch saved in signup metadata after email confirmation", async () => {
    const user = { ...makeUser("user"), user_metadata: { first_touch: touch } } as User;
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: makeSession(user) } } as never);
    renderSignUp();
    await waitFor(() => expect(supabase.rpc).toHaveBeenCalled());
    expect(supabase.rpc).toHaveBeenCalledWith("record_profile_first_touch", { p_first_touch: touch });
  });

  it("does not call the profile RPC without a first touch", async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: makeSession(makeUser("user")) } } as never);
    renderSignUp();
    await waitFor(() => expect(analytics.identify).toHaveBeenCalled());
    expect(supabase.rpc).not.toHaveBeenCalled();
  });
});

it("ignores a late session from a disposed startup effect", async () => {
  const current = makeSession(makeUser("current"));
  let finish!: () => void;
  vi.mocked(supabase.auth.getSession)
    .mockImplementationOnce(() => new Promise((resolve) => {
      finish = () => resolve({ data: { session: makeSession(makeUser("old")) }, error: null });
    }))
    .mockResolvedValueOnce({ data: { session: current }, error: null });
  render(
    <StrictMode>
      <QueryClientProvider client={new QueryClient()}><AuthProvider><SignInTrigger /></AuthProvider></QueryClientProvider>
    </StrictMode>,
  );
  await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent(current.user.id));
  await act(async () => finish());
  expect(screen.getByTestId("user-id")).toHaveTextContent(current.user.id);
});

it("finishes loading signed out when session restoration rejects", async () => {
  vi.mocked(supabase.auth.getSession).mockRejectedValueOnce(new Error("Storage unavailable"));
  function Status() {
    const { loading, user } = useAuth();
    return <span>{loading ? "Loading" : user?.id ?? "Signed out"}</span>;
  }
  render(<QueryClientProvider client={new QueryClient()}><AuthProvider><Status /></AuthProvider></QueryClientProvider>);
  expect(await screen.findByText("Signed out")).toBeInTheDocument();
});

describe("private cache across authentication changes", () => {
  it("clears actor-independent workspace data on direct account switch and clears scene data on sign-out", async () => {
    const first = makeSession(makeUser("first"));
    const second = makeSession(makeUser("second"));
    let onChange: (event: "SIGNED_IN" | "SIGNED_OUT", session: Session | null) => void = () => {};
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: first } } as never);
    vi.mocked(supabase.auth.onAuthStateChange).mockImplementationOnce((callback) => {
      onChange = callback;
      return { data: { subscription: { unsubscribe: vi.fn() } } } as never;
    });
    const client = new QueryClient();
    const workspaceKey = ["entity-workspace", "school", "one"];
    function OpenWorkspace() {
      const { user } = useAuth();
      const query = useQuery({ queryKey: workspaceKey, queryFn: async () => ({ privateNote: "" }), enabled: false });
      return <p>{user?.id}: {query.data?.privateNote}</p>;
    }
    render(<QueryClientProvider client={client}><AuthProvider><SignInTrigger /><OpenWorkspace /></AuthProvider></QueryClientProvider>);
    await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent(first.user.id));
 
    client.setQueryData(["scene", first.user.id, "thread", "nyc", "one"], { title: "Private" });
    client.setQueryData(workspaceKey, { privateNote: "First account" });
    await screen.findByText(/First account/);
    act(() => onChange("SIGNED_IN", second));
    expect(client.getQueriesData({ queryKey: ["scene"] })).toEqual([]);
    expect(client.getQueryData(workspaceKey)).toBeUndefined();
    expect(screen.queryByText(/First account/)).not.toBeInTheDocument();

    client.setQueryData(["scene", second.user.id, "thread", "nyc", "one"], { title: "Other private" });
    act(() => onChange("SIGNED_OUT", null));
    expect(client.getQueriesData({ queryKey: ["scene"] })).toEqual([]);
    expect(screen.getByTestId("user-id")).toHaveTextContent("none");
  });
});

it("drops reviewer data on a role change, but not on a same-role token refresh", async () => {
  const reviewer = makeUser("moderator");
  const initial = makeSession(reviewer);
  const demoted = makeSession({ ...reviewer, app_metadata: {} });
  let onChange: (event: "TOKEN_REFRESHED", session: Session) => void = () => {};
  vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: initial } } as never);
  vi.mocked(supabase.auth.onAuthStateChange).mockImplementationOnce((callback) => {
    onChange = callback;
    return { data: { subscription: { unsubscribe: vi.fn() } } } as never;
  });
  const client = new QueryClient();
  render(<QueryClientProvider client={client}><AuthProvider><SignInTrigger /></AuthProvider></QueryClientProvider>);
  await waitFor(() => expect(screen.getByTestId("role")).toHaveTextContent("moderator"));
  const key = ["submissions", "all"];
  client.setQueryData(key, ["reviewer-only"]);
  act(() => onChange("TOKEN_REFRESHED", { ...initial, access_token: "refreshed" }));
  expect(client.getQueryData(key)).toEqual(["reviewer-only"]);

  act(() => onChange("TOKEN_REFRESHED", demoted));
  expect(screen.getByTestId("role")).toHaveTextContent("none");
  expect(client.getQueryData(key)).toBeUndefined();
});

it("does not repopulate the scene cache when an old-account request finishes after sign-out", async () => {
  const first = makeSession(makeUser("pending"));
  let onChange: (event: "SIGNED_OUT", session: null) => void = () => {};
  let resolveRequest: (value: string) => void = () => {};
  vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: first } } as never);
  vi.mocked(supabase.auth.onAuthStateChange).mockImplementationOnce((callback) => {
    onChange = callback;
    return { data: { subscription: { unsubscribe: vi.fn() } } } as never;
  });
  const client = new QueryClient();
  render(<QueryClientProvider client={client}><AuthProvider><SignInTrigger /></AuthProvider></QueryClientProvider>);
  await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent(first.user.id));
  const pending = client.fetchQuery({
    queryKey: ["scene", first.user.id, "thread", "nyc", "one"],
    queryFn: () => new Promise<string>((resolve) => { resolveRequest = resolve; }),
    retry: false,
  });
  const rejected = expect(pending).rejects.toBeDefined();
  act(() => onChange("SIGNED_OUT", null));
  resolveRequest("Private");
  await rejected;
  expect(client.getQueriesData({ queryKey: ["scene"] })).toEqual([]);
});

it("clears protected query state when a session is revoked externally", async () => {
  const organizer = makeUser("organizer");
  const session = makeSession(organizer);
  let onChange: (event: "SIGNED_IN" | "SIGNED_OUT", session: Session | null) => void =
    () => {};
  vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session } } as never);
  vi.mocked(supabase.auth.onAuthStateChange).mockImplementationOnce((callback) => {
    onChange = callback;
    return { data: { subscription: { unsubscribe: vi.fn() } } } as never;
  });
  const client = new QueryClient();
  client.setQueryData(["private", organizer.id], { secret: "protected event data" });
  client.setQueryData(["public", "events"], ["public"]);
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <SignInTrigger />
      </AuthProvider>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(screen.getByTestId("user-id")).toHaveTextContent(organizer.id));

  act(() => onChange("SIGNED_OUT", null));

  expect(client.getQueryData(["private", organizer.id])).toBeUndefined();
  expect(screen.getByTestId("user-id")).toHaveTextContent("none");
});
