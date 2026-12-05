import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { InquiryThread } from "./InquiryThread";
import { InquiryHandledBy } from "./InquiryHandledBy";
import type { InquiryThread as Thread } from "../api/inquiryApi";
import { INQUIRY_STATUSES, MOVE_LABELS, providerMoves, type InquirySide } from "../model";

const base: Thread = {
  id: "inquiry-1", status: "responded",
  instructor: { id: "instructor-1", name: "Inquiry Fixture", slug: "inquiry-fixture" },
  requester_name: "Dana Dancer", service: "private_lesson", offer_id: null,
  style: null, level: "beginner", participants: 2,
  preferred_date: null, preferred_time: null, time_zone: null,
  format: "virtual", location: null, budget_note: null,
  viewed_at: null, first_response_at: null, closed_at: null,
  created_at: "2026-12-02T15:00:00Z", updated_at: "2026-12-02T16:00:00Z", message_count: 2,
  messages: [
    { seq: 1, side: "requester", role: "requester", author: "Dana Dancer", mine: false, body: "First, from the student", created_at: "2026-12-02T15:00:00Z" },
    { seq: 2, side: "provider", role: "instructor", author: "Inquiry Fixture", mine: true, body: "Second, the reply", created_at: "2026-12-02T16:00:00Z" },
  ],
  events: [],
};

function show(status: string, side: InquirySide) {
  const props = side === "provider"
    ? { onStatus: vi.fn(async () => undefined) }
    : { onCancel: vi.fn(async () => undefined) };
  return render(
    <MemoryRouter>
      <InquiryThread thread={{ ...base, status }} side={side} onReply={vi.fn(async () => undefined)} {...props} />
    </MemoryRouter>,
  );
}

describe("InquiryThread", () => {
  it("lists messages in the order they were sent", () => {
    const { container } = show("responded", "provider");
    const items = within(container.querySelector<HTMLElement>("ol.inq-messages")!).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining("First, from the student"),
      expect.stringContaining("Second, the reply"),
    ]);
    expect(within(items[1]).getByText("You")).toBeInTheDocument();
  });

  it.each(["declined", "completed", "cancelled"])("closes the conversation when %s", (status) => {
    show(status, "requester");
    expect(screen.queryByLabelText("Your message")).toBeNull();
    expect(screen.getByText(/This conversation is closed/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel inquiry" })).toBeNull();
  });

  it.each(INQUIRY_STATUSES)("offers the provider only the moves the transition table allows from %s", (status) => {
    show(status, "provider");
    const allowed = providerMoves(status).map((move) => MOVE_LABELS[move]);
    for (const label of Object.values(MOVE_LABELS)) {
      if (allowed.includes(label)) expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
      else expect(screen.queryByRole("button", { name: label })).toBeNull();
    }
  });

  it("never describes acceptance as a confirmed time or a reservation", () => {
    const { container } = show("accepted", "requester");
    expect(screen.getByText("The instructor is willing to proceed. No time is confirmed and nothing is reserved.")).toBeInTheDocument();
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/\bbooked\b|\bscheduled\b|confirmed time|(?<!nothing is |not )reserved/i);
  });

  it("keeps the accept explanation next to the Accept control", () => {
    show("responded", "provider");
    const accept = screen.getByRole("button", { name: "Mark accepted" });
    expect(document.getElementById(accept.getAttribute("aria-describedby")!)).toHaveTextContent("No time is confirmed and nothing is reserved.");
  });

  it.each(["responded", "accepted"])("gives a delegate reply, accept and decline only (from %s)", (status) => {
    render(
      <MemoryRouter>
        <InquiryThread thread={{ ...base, status }} side="provider" providerRole="delegate" onReply={vi.fn(async () => undefined)} onStatus={vi.fn(async () => undefined)} />
      </MemoryRouter>,
    );
    expect(screen.getByLabelText("Your message")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: MOVE_LABELS.completed })).toBeNull();
    expect(screen.queryByRole("button", { name: MOVE_LABELS.cancelled })).toBeNull();
    if (status === "responded") {
      expect(screen.getByRole("button", { name: MOVE_LABELS.accepted })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: MOVE_LABELS.declined })).toBeInTheDocument();
    }
    expect(screen.queryByRole("heading", { name: "Handled by" })).toBeNull();
  });

  it("shows the owner which delegate replied and who handles the conversation", () => {
    const thread: Thread = {
      ...base,
      messages: [...base.messages, { seq: 3, side: "provider", role: "delegate", author: "Inquiry Fixture", replied_by: "dana_helper", mine: false, body: "Team reply", created_at: "2026-12-02T17:00:00Z" }],
      assignee: { username: "dana_helper", assigned_at: "2026-12-02T16:30:00Z" },
      assignment_history: [{ delegate: "dana_helper", assigned_by: "owner", assigned_at: "2026-12-02T16:30:00Z", ended_at: null, ended_by: null, ended_reason: null }],
    };
    render(
      <MemoryRouter>
        <InquiryThread thread={thread} side="provider" onReply={vi.fn(async () => undefined)} onStatus={vi.fn(async () => undefined)} />
        <InquiryHandledBy thread={thread} onAssign={vi.fn(async () => undefined)} onRevoke={vi.fn(async () => undefined)} />
      </MemoryRouter>,
    );
    const team = screen.getByText("Team reply").closest("li")!;
    expect(within(team).getByText("Replied by @dana_helper")).toBeInTheDocument();
    const panel = screen.getByRole("heading", { name: "Handled by" }).closest("section")!;
    expect(within(panel).getByText("@dana_helper")).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: "Reassign…" })).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: "Revoke…" })).toBeInTheDocument();
    expect(within(panel).getByRole("listitem")).toHaveTextContent(/@dana_helper assigned by @owner.*Current\./);
  });
});
