import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import GuestInquiryPage from "./GuestInquiryPage";
import { supabase } from "../../../lib/supabase";

vi.mock("../../../lib/supabase", () => ({ supabase: { functions: { invoke: vi.fn() } } }));
const invoke = vi.mocked(supabase.functions.invoke);
const TOKEN = "guest-session-token-that-must-never-render";

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/inquiries/inquiry-1"]}>
        <Routes><Route path="/inquiries/:inquiryId" element={<GuestInquiryPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
});

describe("GuestInquiryPage", () => {
  it("clears the stored session and offers a new link when the server refuses it", async () => {
    window.sessionStorage.setItem("salsasegura-inquiry-session:inquiry-1", TOKEN);
    invoke.mockResolvedValue({ data: { status: "invalid" }, error: null } as never);
    show();

    expect(await screen.findByRole("heading", { name: "This conversation isn’t available" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Send me a new link" })).toBeInTheDocument();
    await waitFor(() => expect(window.sessionStorage.getItem("salsasegura-inquiry-session:inquiry-1")).toBeNull());
    expect(invoke).toHaveBeenCalledWith("instructor-inquiry-guest", expect.objectContaining({ headers: { "x-inquiry-session": TOKEN } }));
    expect(document.body.innerHTML).not.toContain(TOKEN);
    expect(window.location.href).not.toContain(TOKEN);
  });

  it("asks for a new link without calling the server when no session is stored", () => {
    show();
    expect(screen.getByRole("heading", { name: "Send me a new link" })).toBeInTheDocument();
    expect(invoke).not.toHaveBeenCalled();
  });
});
