import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import EventJoinRequests from "./EventJoinRequests";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/supabase", () => ({ supabase: { rpc } }));

function renderDesk() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <EventJoinRequests kind="dj" listingId="dj-1" />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("EventJoinRequests", () => {
  it("accepts or declines a private invitation", async () => {
    rpc.mockImplementation((name: string) => {
      if (name === "my_event_credit_invites") {
        return Promise.resolve({
          data: [{
            event_id: "event-1",
            event_title: "Friday Social",
            event_date: "2026-12-04T23:00:00Z",
            role: "dj",
            listing_kind: "dj",
            listing_id: "dj-1",
            invited_at: "2026-12-01T12:00:00Z",
          }],
          error: null,
        });
      }
      if (name === "my_event_credit_requests") {
        return Promise.resolve({ data: [], error: null });
      }
      return Promise.resolve({ data: null, error: null });
    });

    renderDesk();
    await userEvent.click(await screen.findByRole("button", { name: "Accept" }));

    expect(rpc).toHaveBeenCalledWith("event_credit_accept_invite", {
      p_event_id: "event-1",
      p_listing_kind: "dj",
      p_listing_id: "dj-1",
    });
  });

  it("removes an approved credit and records consent for a later invite", async () => {
    rpc.mockImplementation((name: string) => {
      if (name === "my_event_credit_requests") {
        return Promise.resolve({
          data: [{
            id: "request-1",
            event_id: "event-1",
            event_title: "Friday Social",
            event_date: "2026-12-04T23:00:00Z",
            role: "dj",
            listing_kind: "dj",
            listing_id: "dj-1",
            status: "approved",
            created_at: "2026-12-01T12:00:00Z",
          }],
          error: null,
        });
      }
      if (name === "my_event_credit_invites") {
        return Promise.resolve({ data: [], error: null });
      }
      return Promise.resolve({ data: null, error: null });
    });

    renderDesk();
    await userEvent.click(await screen.findByRole("button", { name: "Remove credit" }));

    expect(rpc).toHaveBeenCalledWith("event_credit_remove_self", {
      p_event_id: "event-1",
      p_listing_kind: "dj",
      p_listing_id: "dj-1",
    });
  });

  it("reports an approved request whose credit was removed without offering another removal", async () => {
    rpc.mockImplementation((name: string) => {
      if (name === "my_event_credit_requests") {
        return Promise.resolve({
          data: [{
            id: "request-1",
            event_id: "event-1",
            event_title: "Friday Social",
            event_date: "2026-12-04T23:00:00Z",
            role: "dj",
            listing_kind: "dj",
            listing_id: "dj-1",
            status: "removed",
            created_at: "2026-12-01T12:00:00Z",
          }],
          error: null,
        });
      }
      if (name === "my_event_credit_invites") {
        return Promise.resolve({ data: [], error: null });
      }
      return Promise.resolve({ data: null, error: null });
    });

    renderDesk();

    expect(await screen.findByText("Removed from the lineup")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Remove credit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Withdraw" })).not.toBeInTheDocument();
  });
});
