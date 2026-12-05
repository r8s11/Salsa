import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { InquirySelectionRefusedError } from "../api/inquiryRepo";
import type { useInquiryPages } from "../hooks/useInquiryPages";
import type { InquirySummary } from "../model";
import { InquiryBulkActions } from "./InquiryBulkActions";
import { REVOKE_WARNING } from "./InquiryDelegationDialog";

const row = (id: string, requester_name: string, assignee: string | null = null): InquirySummary => ({
  id, status: "new", requester_name,
  instructor: { id: "instructor-1", name: "Inquiry Fixture", slug: "inquiry-fixture" },
  service: "private_lesson", offer_id: null, style: null, level: null, participants: 1,
  preferred_date: null, preferred_time: null, time_zone: null, format: "virtual", location: null, budget_note: null,
  viewed_at: null, first_response_at: null, closed_at: null,
  created_at: "2026-12-02T15:00:00Z", updated_at: "2026-12-02T16:00:00Z", message_count: 1,
  assignee: assignee ? { username: assignee, assigned_at: "2026-12-02T16:30:00Z" } : null,
});

const rows = [row("q1", "Ana"), row("q2", "Ben", "helper"), row("q3", "Cy")];

function pagesOf(items: InquirySummary[]) {
  return {
    isPending: false, isError: false, isSuccess: true, error: null,
    data: { pages: [items], pageParams: [undefined] },
    hasNextPage: false, isFetchingNextPage: false,
    fetchNextPage: vi.fn(), refetch: vi.fn(),
  } as unknown as ReturnType<typeof useInquiryPages>;
}

function setup(overrides: Partial<Parameters<typeof InquiryBulkActions>[0]> = {}) {
  const props = {
    pages: pagesOf(rows),
    hrefFor: (inquiry: InquirySummary) => `/host/instructors/i/inquiries/${inquiry.id}`,
    empty: "None",
    onAssign: vi.fn(async () => ({ assigned: 2, replaced: 0, unchanged: 0 })),
    onRevoke: vi.fn(async () => 1),
    ...overrides,
  };
  render(<MemoryRouter><InquiryBulkActions {...props} /></MemoryRouter>);
  return { props, user: userEvent.setup() };
}

describe("InquiryBulkActions", () => {
  it("labels every row checkbox by its requester, uniquely", () => {
    setup();
    const labels = ["Ana", "Ben", "Cy"].map((name) => screen.getByRole("checkbox", { name: `Select conversation from ${name}` }));
    expect(new Set(labels).size).toBe(3);
    expect(screen.getByText("Handled by @helper", { exact: false })).toBeInTheDocument();
    expect(screen.getAllByText(/Unassigned/)).toHaveLength(2);
  });

  it("announces the selection count and selects all loaded rows", async () => {
    const { user } = setup();
    const count = screen.getByRole("status");
    expect(count).toHaveTextContent("None selected");
    await user.click(screen.getByRole("checkbox", { name: "Select conversation from Ana" }));
    await user.click(screen.getByRole("checkbox", { name: "Select conversation from Cy" }));
    expect(count).toHaveTextContent("2 selected");
    await user.click(screen.getByRole("checkbox", { name: "Select all 3 conversations shown" }));
    expect(count).toHaveTextContent("3 selected");
  });

  it("sends exactly the selected rows and the typed username", async () => {
    const { user, props } = setup();
    await user.click(screen.getByRole("checkbox", { name: "Select conversation from Ana" }));
    await user.click(screen.getByRole("checkbox", { name: "Select conversation from Ben" }));
    await user.click(screen.getByRole("button", { name: "Assign…" }));
    await user.type(screen.getByLabelText("Member’s username"), "@helper");
    await user.click(screen.getByRole("button", { name: "Assign" }));
    expect(props.onAssign).toHaveBeenCalledWith(["q1", "q2"], "@helper");
    expect(await screen.findByText("Assigned 2 conversations to @helper.")).toBeInTheDocument();
  });

  it("keeps the selection and says nothing changed when the server refuses the assignment", async () => {
    const { user } = setup({ onAssign: vi.fn(async () => { throw new InquirySelectionRefusedError(); }) });
    await user.click(screen.getByRole("checkbox", { name: "Select conversation from Ana" }));
    await user.click(screen.getByRole("checkbox", { name: "Select conversation from Cy" }));
    await user.click(screen.getByRole("button", { name: "Assign…" }));
    await user.type(screen.getByLabelText("Member’s username"), "helper");
    await user.click(screen.getByRole("button", { name: "Assign" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Nothing was changed. One or more selected conversations can’t be changed.");
    expect(screen.getByRole("checkbox", { name: "Select conversation from Ana" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Select conversation from Cy" })).toBeChecked();
    expect(screen.getByRole("status")).toHaveTextContent("2 selected");
    expect(screen.getAllByText(/Unassigned/)).toHaveLength(2);
  });

  it("keeps the dialog open with the server's reason for an unknown username", async () => {
    const { user } = setup({ onAssign: vi.fn(async () => { throw new Error("No member has that username"); }) });
    await user.click(screen.getByRole("checkbox", { name: "Select conversation from Ana" }));
    await user.click(screen.getByRole("button", { name: "Assign…" }));
    await user.type(screen.getByLabelText("Member’s username"), "nobody");
    await user.click(screen.getByRole("button", { name: "Assign" }));
    const dialog = screen.getByRole("dialog");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("No member has that username");
  });

  it("warns that revocation cannot recall what the delegate has seen", async () => {
    const { user, props } = setup();
    await user.click(screen.getByRole("checkbox", { name: "Select conversation from Ben" }));
    await user.click(screen.getByRole("button", { name: "Revoke…" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(REVOKE_WARNING);
    await user.click(within(dialog).getByRole("button", { name: "Revoke access" }));
    expect(props.onRevoke).toHaveBeenCalledWith(["q2"]);
  });
});
