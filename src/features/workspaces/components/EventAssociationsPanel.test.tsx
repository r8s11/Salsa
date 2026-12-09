import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EventAssociationsPanel from "./EventAssociationsPanel";

const acceptCreditInvite = vi.fn(async (..._args: unknown[]) => undefined);
const declineCreditInvite = vi.fn(async (..._args: unknown[]) => undefined);
const removeMyEventCredit = vi.fn(async (..._args: unknown[]) => undefined);
const fetchMyCreditInvites = vi.fn();
const fetchMyCreditRequests = vi.fn();

vi.mock("../../events/api/eventCreditsRepo", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../events/api/eventCreditsRepo")>();
  return {
    ...actual,
    acceptCreditInvite: (...args: Parameters<typeof actual.acceptCreditInvite>) => acceptCreditInvite(...args),
    declineCreditInvite: (...args: Parameters<typeof actual.declineCreditInvite>) => declineCreditInvite(...args),
    removeMyEventCredit: (...args: Parameters<typeof actual.removeMyEventCredit>) => removeMyEventCredit(...args),
    fetchMyCreditInvites: () => fetchMyCreditInvites(),
    fetchMyCreditRequests: () => fetchMyCreditRequests(),
  };
});

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <EventAssociationsPanel kind="instructor" listingId="i1" />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const invite = {
  event_id: "ev-9",
  event_title: "Saturday social",
  event_date: "2099-04-03T23:00:00+00:00",
  role: "instructor" as const,
  listing_kind: "instructor" as const,
  listing_id: "i1",
  invited_at: "2099-03-01T00:00:00+00:00",
};

const approved = {
  id: "r1",
  event_id: "ev-1",
  event_title: "Bachata night",
  event_date: "2099-03-20T23:00:00+00:00",
  role: "instructor" as const,
  listing_kind: "instructor" as const,
  listing_id: "i1",
  status: "approved" as const,
  created_at: "2099-02-01T00:00:00+00:00",
};

const pending = {
  id: "r2",
  event_id: "ev-2",
  event_title: "Sunday workshop",
  event_date: "2099-05-01T18:00:00+00:00",
  role: "instructor" as const,
  listing_kind: "instructor" as const,
  listing_id: "i1",
  status: "pending" as const,
  created_at: "2099-02-02T00:00:00+00:00",
};

beforeEach(() => {
  acceptCreditInvite.mockClear();
  declineCreditInvite.mockClear();
  removeMyEventCredit.mockClear();
  fetchMyCreditInvites.mockReset().mockResolvedValue([invite]);
  fetchMyCreditRequests.mockReset().mockResolvedValue([approved, pending]);
});

describe("EventAssociationsPanel", () => {
  it("shows current credits, invitations and pending requests with their state in words", async () => {
    show();
    expect(await screen.findByText(/Instructor · Bachata night/)).toBeInTheDocument();
    expect(screen.getByText("On the lineup")).toBeInTheDocument();
    expect(screen.getByText(/Instructor · Saturday social/)).toBeInTheDocument();
    expect(screen.getByText(/Waiting for the poster/)).toBeInTheDocument();
  });

  it("accepts a pending invitation through the existing consent function, once", async () => {
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Accept" }));
    await waitFor(() => expect(acceptCreditInvite).toHaveBeenCalledTimes(1));
    expect(acceptCreditInvite).toHaveBeenCalledWith("ev-9", { kind: "instructor", id: "i1" });
    expect(await screen.findByText(/Invitation accepted/)).toBeInTheDocument();
  });

  it("removes an approved credit through the existing remove function", async () => {
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Remove credit" }));
    await waitFor(() => expect(removeMyEventCredit).toHaveBeenCalledTimes(1));
    expect(removeMyEventCredit).toHaveBeenCalledWith("ev-1", { kind: "instructor", id: "i1" });
    expect(await screen.findByText(/credit was removed/)).toBeInTheDocument();
  });

  it("ignores invitations that belong to another listing", async () => {
    fetchMyCreditInvites.mockResolvedValue([{ ...invite, listing_id: "i2" }]);
    show();
    expect(await screen.findByText("No pending invitations.")).toBeInTheDocument();
  });
});
