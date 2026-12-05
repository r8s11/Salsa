import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { InquirySummary } from "../model";

const fetchMyInquiries = vi.fn<() => Promise<InquirySummary[]>>();
const fetchAssignedInquiries = vi.fn<() => Promise<InquirySummary[]>>();
vi.mock("../api/inquiryRepo", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api/inquiryRepo")>()),
  fetchMyInquiries: () => fetchMyInquiries(),
  fetchAssignedInquiries: () => fetchAssignedInquiries(),
}));
vi.mock("../../../lib/supabase", () => ({ supabase: {} }));

const { default: MyInquiriesPage } = await import("./MyInquiriesPage");

const assigned = {
  id: "q9", status: "responded", requester_name: "Dana Dancer",
  instructor: { id: "i1", name: "Mara Rivera", slug: "mara" },
  service: "private_lesson", offer_id: null, style: null, level: null, participants: 1,
  preferred_date: null, preferred_time: null, time_zone: null, format: "virtual", location: null, budget_note: null,
  viewed_at: null, first_response_at: null, closed_at: null,
  created_at: "2026-12-02T15:00:00Z", updated_at: "2026-12-02T16:00:00Z", message_count: 2, assigned_at: "2026-12-03T10:00:00Z",
} as InquirySummary;

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><MyInquiriesPage /></MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("MyInquiriesPage", () => {
  beforeEach(() => {
    fetchMyInquiries.mockResolvedValue([]);
  });

  it("shows no Assigned to me section to a member with no assignments", async () => {
    fetchAssignedInquiries.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText(/You haven’t sent an instructor inquiry yet/)).toBeInTheDocument();
    await Promise.resolve();
    expect(screen.queryByRole("heading", { name: "Assigned to me" })).toBeNull();
  });

  it("lists assigned conversations with a link to the delegate thread", async () => {
    fetchAssignedInquiries.mockResolvedValue([assigned]);
    renderPage();
    expect(await screen.findByRole("heading", { name: "Assigned to me" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Dana Dancer/ })).toHaveAttribute("href", "/account/assigned-inquiries/q9");
    expect(screen.getByText("For Mara Rivera")).toBeInTheDocument();
  });
});
