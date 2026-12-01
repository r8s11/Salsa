import { describe, expect, it, vi, beforeEach, type Mock } from "vitest";
import type { User } from "@supabase/supabase-js";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import ConfirmSignupPage from "./ConfirmSignupPage";
import { supabase } from "../../../lib/supabase";
import { useAuth } from "../../../contexts/useAuth";
import type { AuthContextValue } from "../../../contexts/authContextObject";
import { setAuthIntent } from "../../../lib/authIntent";
import { setAuthReturnDestination } from "../../../lib/authReturnDestination";
import { CONFIRM_LINK_STORAGE_KEY } from "../../../lib/authConfirmLink";

vi.mock("../../../lib/supabase", () => ({
  supabase: {
    auth: {
      verifyOtp: vi.fn(),
    },
  },
}));

vi.mock("../../../contexts/useAuth", () => ({
  useAuth: vi.fn(),
}));

function userWithRole(role: string | null): User {
  return { id: "u1", app_metadata: role ? { role } : {} } as unknown as User;
}

function verifiedAs(role: string | null) {
  vi.mocked(supabase.auth.verifyOtp).mockResolvedValue({
    data: { session: { user: userWithRole(role) }, user: userWithRole(role) },
    error: null,
  } as never);
}

const spentToken = {
  data: { session: null, user: null },
  error: { message: "Email link is invalid or has expired", name: "AuthApiError", status: 403 },
} as never;

function CurrentUrl() {
  const location = useLocation();
  return <span data-testid="url">{location.pathname + location.search + location.hash}</span>;
}

function renderPage(initialEntry: string, extraRoutes: { path: string; text: string }[] = []) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <CurrentUrl />
      <Routes>
        <Route path="/auth/confirm" element={<ConfirmSignupPage />} />
        <Route path="/signin" element={<div>Sign In Page</div>} />
        {extraRoutes.map(({ path, text }) => (
          <Route key={path} path={path} element={<div>{text}</div>} />
        ))}
      </Routes>
    </MemoryRouter>
  );
}

let resendConfirmation: Mock;

describe("ConfirmSignupPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    vi.mocked(supabase.auth.verifyOtp).mockResolvedValue(spentToken);
    resendConfirmation = vi.fn().mockResolvedValue({ error: null });
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      session: null,
      loading: false,
      role: null,
      isAdmin: false,
      isModerator: false,
      isOrganizer: false,
      signInWithPassword: vi.fn(),
      resendConfirmation,
      requestPasswordReset: vi.fn(),
      updateEmail: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(),
      clearDeletedAccount: vi.fn(),
    } as unknown as AuthContextValue);
  });

  it("never calls verifyOtp on load, so a scanner's GET cannot consume the token", async () => {
    renderPage("/auth/confirm#token_hash=abc123&type=signup");
    expect(await screen.findByRole("button", { name: "Confirm email" })).toBeInTheDocument();
    expect(supabase.auth.verifyOtp).not.toHaveBeenCalled();
  });

  it("removes the token from the address bar while keeping the link usable", async () => {
    const user = userEvent.setup();
    verifiedAs(null);
    renderPage("/auth/confirm?token_hash=abc123&type=signup&next=%2Fcalendar", [
      { path: "/calendar", text: "Calendar Page" },
    ]);
    await waitFor(() => expect(screen.getByTestId("url")).toHaveTextContent(/^\/auth\/confirm$/));

    await user.click(screen.getByRole("button", { name: "Confirm email" }));
    expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({ token_hash: "abc123", type: "signup" });
    await user.click(await screen.findByRole("link", { name: "Continue" }));
    expect(await screen.findByText("Calendar Page")).toBeInTheDocument();
  });

  it("uses the link that index.html moved into session storage", async () => {
    const user = userEvent.setup();
    verifiedAs(null);
    window.sessionStorage.setItem(
      CONFIRM_LINK_STORAGE_KEY,
      JSON.stringify({ token_hash: "stored-hash", type: "signup", next: null })
    );
    renderPage("/auth/confirm");

    await user.click(await screen.findByRole("button", { name: "Confirm email" }));
    expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({
      token_hash: "stored-hash",
      type: "signup",
    });
    expect(await screen.findByRole("heading", { name: "Email confirmed" })).toBeInTheDocument();
    expect(window.sessionStorage.getItem(CONFIRM_LINK_STORAGE_KEY)).toBeNull();
  });

  it("sends one verification request when Confirm email is clicked repeatedly", async () => {
    const user = userEvent.setup();
    const pending = Promise.withResolvers<unknown>();
    vi.mocked(supabase.auth.verifyOtp).mockReturnValue(pending.promise as never);
    renderPage("/auth/confirm#token_hash=abc123&type=signup");
    const button = await screen.findByRole("button", { name: "Confirm email" });

    await user.dblClick(button);
    await user.click(button);
    expect(screen.getByRole("button", { name: "Confirming…" })).toBeDisabled();
    pending.resolve({ data: { session: { user: userWithRole(null) } }, error: null });

    expect(await screen.findByRole("heading", { name: "Email confirmed" })).toBeInTheDocument();
    expect(supabase.auth.verifyOtp).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["missing token", "/auth/confirm#type=signup"],
    ["another action type", "/auth/confirm#token_hash=abc123&type=recovery"],
  ])("rejects a link with %s without a confirm button", async (_case, url) => {
    renderPage(url);
    expect(
      await screen.findByRole("heading", { name: "Invalid confirmation link" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm email" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue to sign in" })).toHaveAttribute(
      "href",
      "/signin"
    );
    expect(supabase.auth.verifyOtp).not.toHaveBeenCalled();
  });

  it.each([
    ["an organizer", "organizer", "/host", "Host Page"],
    ["an admin", "admin", "/admin", "Admin Page"],
    ["a dancer", null, "/profile", "Profile Page"],
  ])("continues %s to their home after confirming", async (_who, role, path, text) => {
    const user = userEvent.setup();
    verifiedAs(role);
    renderPage("/auth/confirm#token_hash=abc123&type=signup", [{ path, text }]);
    await user.click(await screen.findByRole("button", { name: "Confirm email" }));
    await user.click(await screen.findByRole("link", { name: "Continue" }));
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it("ignores an unapproved next destination", async () => {
    const user = userEvent.setup();
    verifiedAs(null);
    renderPage("/auth/confirm#token_hash=abc123&type=signup&next=%2F%5Cevil.example", [
      { path: "/profile", text: "Profile Page" },
    ]);
    await user.click(await screen.findByRole("button", { name: "Confirm email" }));
    expect(await screen.findByRole("link", { name: "Continue" })).toHaveAttribute(
      "href",
      "/profile"
    );
  });

  it("prefers a stored auth-return destination over next and the role default", async () => {
    const user = userEvent.setup();
    setAuthReturnDestination("/founders/accept");
    verifiedAs(null);
    renderPage("/auth/confirm#token_hash=abc123&type=signup&next=%2Fabout");
    await user.click(await screen.findByRole("button", { name: "Confirm email" }));
    expect(await screen.findByRole("link", { name: "Continue" })).toHaveAttribute(
      "href",
      "/founders/accept"
    );
  });

  it("sends a confirmed user without a session to sign in", async () => {
    const user = userEvent.setup();
    vi.mocked(supabase.auth.verifyOtp).mockResolvedValue({
      data: { session: null, user: userWithRole(null) },
      error: null,
    } as never);
    renderPage("/auth/confirm#token_hash=abc123&type=signup");
    await user.click(await screen.findByRole("button", { name: "Confirm email" }));
    expect(await screen.findByRole("link", { name: "Continue to sign in" })).toHaveAttribute(
      "href",
      "/signin"
    );
  });

  it("shows recovery options for an expired or already-used link", async () => {
    const user = userEvent.setup();
    setAuthIntent("signup", "person@example.com");
    renderPage("/auth/confirm#token_hash=abc123&type=signup");
    await user.click(await screen.findByRole("button", { name: "Confirm email" }));

    expect(
      await screen.findByRole("heading", { name: "We couldn't confirm your email" })
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/already been used/i);
    expect(screen.getByLabelText("Email")).toHaveValue("person@example.com");
    expect(screen.getByRole("link", { name: "Continue to sign in" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Resend confirmation email" }));
    expect(resendConfirmation).toHaveBeenCalledWith("person@example.com");
    expect(await screen.findByRole("status")).toHaveTextContent(/a new link is on its way/i);
  });

  it("lets someone on another device request a new link by typing their email", async () => {
    const user = userEvent.setup();
    renderPage("/auth/confirm#type=signup");
    await user.click(await screen.findByRole("button", { name: "Resend confirmation email" }));
    expect(screen.getByLabelText("Email")).toHaveFocus();
    expect(resendConfirmation).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Email"), "  new@example.com ");
    await user.click(screen.getByRole("button", { name: "Resend confirmation email" }));
    expect(resendConfirmation).toHaveBeenCalledWith("new@example.com");
  });

  it("gives the same answer for a confirmed or unknown address", async () => {
    const user = userEvent.setup();
    resendConfirmation.mockResolvedValue({
      error: Object.assign(new Error("Email already confirmed"), { status: 400 }),
    });
    renderPage("/auth/confirm#type=signup");
    await user.type(await screen.findByLabelText("Email"), "done@example.com");
    await user.click(screen.getByRole("button", { name: "Resend confirmation email" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/a new link is on its way/i);
  });

  it("reports a rate-limited resend so the person can retry later", async () => {
    const user = userEvent.setup();
    resendConfirmation.mockResolvedValue({
      error: Object.assign(new Error("Too many requests"), { status: 429 }),
    });
    renderPage("/auth/confirm#type=signup");
    await user.type(await screen.findByLabelText("Email"), "busy@example.com");
    await user.click(screen.getByRole("button", { name: "Resend confirmation email" }));
    expect(await screen.findByText(/try again in a few minutes/i)).toBeInTheDocument();
  });

  it("never shows the token in the page", async () => {
    renderPage("/auth/confirm#token_hash=super-secret-token-value&type=signup");
    await screen.findByRole("button", { name: "Confirm email" });
    expect(document.body).not.toHaveTextContent("super-secret-token-value");
  });
});
