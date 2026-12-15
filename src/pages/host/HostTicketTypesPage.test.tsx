import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import HostTicketTypesPage from "./HostTicketTypesPage";
import type { EventTicketType } from "../../features/tickets/model/ticketTypes";

const { useEventTicketTypes } = vi.hoisted(() => ({ useEventTicketTypes: vi.fn() }));

vi.mock("../../features/tickets/hooks/useEventTicketTypes", () => ({ useEventTicketTypes }));

const vipTicket: EventTicketType = {
  id: "ticket-1",
  eventId: "evt-1",
  name: "VIP Pass",
  description: "Front row",
  priceCents: 2500,
  currency: "USD",
  quantityLimit: 50,
  minPerOrder: 1,
  maxPerOrder: 4,
  salesStartAt: null,
  salesEndAt: null,
  visibility: "public",
  isActive: true,
  createdAt: "2026-12-15T00:00:00Z",
  updatedAt: "2026-12-15T00:00:00Z",
};

function mockHook(overrides: Record<string, unknown> = {}) {
  const state = {
    ticketTypes: [vipTicket],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    createTicketType: vi.fn().mockResolvedValue("new-id"),
    updateTicketType: vi.fn().mockResolvedValue("ticket-1"),
    setTicketTypeActive: vi.fn().mockResolvedValue("ticket-1"),
    isSaving: false,
    ...overrides,
  };
  vi.mocked(useEventTicketTypes).mockReturnValue(state);
  return state;
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/host/events/evt-1/tickets"]}>
      <Routes>
        <Route path="/host/events/:eventId/tickets" element={<HostTicketTypesPage />} />
        <Route path="/host/events/:eventId" element={<div>Event detail</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("HostTicketTypesPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows ticket types with price, capacity and status", () => {
    mockHook();
    renderPage();

    expect(screen.getByRole("heading", { name: "Ticket Types" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "VIP Pass" })).toBeInTheDocument();
    expect(screen.getByText("$25.00")).toBeInTheDocument();
    expect(screen.getByText(/Limit: 50/)).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
  });

  it("creates a free ticket type with valid input", async () => {
    const state = mockHook();
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: /Add ticket type/i }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Free Entry" } });
    fireEvent.change(screen.getByLabelText("Price"), { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: /Save ticket type/i }));

    await waitFor(() => expect(state.createTicketType).toHaveBeenCalledTimes(1));
    expect(state.createTicketType).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Free Entry",
        priceCents: 0,
        currency: "USD",
        quantityLimit: null,
        visibility: "public",
        isActive: true,
      })
    );
  });

  it("rejects invalid form input before calling the API", async () => {
    const state = mockHook();
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: /Add ticket type/i }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Bad Range" } });
    fireEvent.change(screen.getByLabelText("Minimum per order"), { target: { value: "5" } });
    fireEvent.change(screen.getByLabelText("Maximum per order"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: /Save ticket type/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/maximum per order/i);
    expect(state.createTicketType).not.toHaveBeenCalled();
  });

  it("edits and disables a ticket type", async () => {
    const state = mockHook();
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: /Edit VIP Pass/i }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "VIP Plus" } });
    fireEvent.click(screen.getByRole("button", { name: /Save ticket type/i }));

    await waitFor(() => expect(state.updateTicketType).toHaveBeenCalledTimes(1));
    expect(state.updateTicketType).toHaveBeenCalledWith(
      expect.objectContaining({
        ticketTypeId: "ticket-1",
        input: expect.objectContaining({ name: "VIP Plus", priceCents: 2500 }),
      })
    );

    fireEvent.click(screen.getByRole("button", { name: /Disable VIP Pass/i }));
    await waitFor(() => expect(state.setTicketTypeActive).toHaveBeenCalledTimes(1));
    expect(state.setTicketTypeActive).toHaveBeenCalledWith({
      ticketTypeId: "ticket-1",
      isActive: false,
    });
  });

  it("shows API errors and retries", () => {
    const state = mockHook({ error: "active owner or manager membership required" });
    renderPage();

    expect(screen.getByRole("alert")).toHaveTextContent(/owner or manager/i);
    fireEvent.click(screen.getByRole("button", { name: /Try again/i }));
    expect(state.refetch).toHaveBeenCalledTimes(1);
  });
});
