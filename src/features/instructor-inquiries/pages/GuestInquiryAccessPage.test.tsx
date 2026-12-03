import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import GuestInquiryAccessPage from "./GuestInquiryAccessPage";
import { supabase } from "../../../lib/supabase";

vi.mock("../../../lib/supabase", () => ({
  supabase: { functions: { invoke: vi.fn() } },
}));

const invoke = vi.mocked(supabase.functions.invoke);
const exchangeResponse = {
  data: {
    status: "ok",
    inquiry_id: "inquiry-1",
    instructor_id: "instructor-1",
    instructor_slug: "roosevelt-segura",
    instructor_name: "Roosevelt Segura",
  },
  error: null,
};

function show(path = "/inquiries/open#t=link-token") {
  window.history.replaceState({}, "", path);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/inquiries/open" element={<GuestInquiryAccessPage />} />
        <Route path="/inquiries/:inquiryId" element={<p>Thread page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  document.head.querySelectorAll('meta[name="referrer"]').forEach((element) => element.remove());
});

describe("GuestInquiryAccessPage", () => {
  it("does not exchange on load, removes the fragment, and stores the session only after Continue", async () => {
    invoke.mockResolvedValue(exchangeResponse);
    show();

    expect(screen.getByRole("button", { name: "Continue" })).toBeInTheDocument();
    expect(invoke).not.toHaveBeenCalled();
    expect(window.location.hash).toBe("");
    expect(document.querySelector('meta[name="referrer"]')).toHaveAttribute(
      "content",
      "no-referrer"
    );

    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Thread page")).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledTimes(1);
    const [functionName, options] = invoke.mock.calls[0];
    expect(functionName).toBe("instructor-inquiry-guest");
    expect(options?.body).toEqual({ action: "exchange", link_token: "link-token" });
    const headers = options?.headers as Record<string, string> | undefined;
    const sessionToken = headers?.["x-inquiry-session"];
    expect(sessionToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(window.sessionStorage.getItem("salsasegura-inquiry-session:inquiry-1")).toBe(
      sessionToken
    );
    expect(JSON.stringify(exchangeResponse)).not.toContain(sessionToken);
  });

  it("shows the replacement form after an invalid exchange and always gives the same confirmation", async () => {
    invoke.mockResolvedValueOnce({ data: { status: "invalid" }, error: null });
    show();

    await userEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(await screen.findByRole("heading", { name: "Send me a new link" })).toBeInTheDocument();
    expect(window.sessionStorage.getItem("salsasegura-inquiry-session:inquiry-1")).toBeNull();

    invoke.mockResolvedValueOnce({ data: { status: "ok" }, error: null });
    await userEvent.type(screen.getByLabelText("Email address"), "guest@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Email me a new link" }));

    expect(await screen.findByRole("heading", { name: "Check your email" })).toHaveFocus();
    expect(screen.getByText(/If that address has an open inquiry/)).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledTimes(2);
    expect(invoke.mock.calls[1][1]?.body).toEqual({
      action: "replace",
      email: "guest@example.com",
    });
  });

  it("does not store a session when the exchange fails", async () => {
    invoke.mockResolvedValue({ data: { status: "invalid" }, error: null });
    show();

    await userEvent.click(screen.getByRole("button", { name: "Continue" }));

    await screen.findByRole("heading", { name: "Send me a new link" });
    expect(window.sessionStorage.length).toBe(0);
  });

  it("shows the replacement form when the link is missing", async () => {
    show("/inquiries/open");

    expect(invoke).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Send me a new link" })).toBeInTheDocument();
    expect(window.location.hash).toBe("");
  });
  it("removes a later fragment and waits for Continue before exchanging it", () => {
    show("/inquiries/open");
    act(() => {
      window.history.replaceState({}, "", "/inquiries/open#t=second-token");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(window.location.hash).toBe("");
    expect(invoke).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /continue/i })).toBeInTheDocument();
  });
});