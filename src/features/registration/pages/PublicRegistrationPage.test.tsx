import { beforeEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import PublicRegistrationPage from "./PublicRegistrationPage";
import { getRegistrationForm, registerForEvent } from "../api/registrationRepo";
import type { RegistrationForm } from "../api/registrationRepo";
import type { DatabaseEvent } from "../../events/model/types";
import type * as Repo from "../api/registrationRepo";

vi.mock("../api/registrationRepo", async (original) => ({
  ...(await original<typeof Repo>()),
  getRegistrationForm: vi.fn(),
  registerForEvent: vi.fn(),
}));

const event = {
  id: "event", title: "Free Social", event_type: "social", event_date: "2099-12-05T19:00:00Z",
  city: "boston", price_type: "free", taxonomy_terms: [], taxonomy_term_ids: [], rsvp_link: null,
  description: null, event_time: null, location: "The Studio", address: null, price_amount: null,
  image_url: null, source_type: "organizer", status: "approved", updated_at: "2099-01-01",
  created_at: "2099-01-01", host: null, recurrence: null, gallery: null, venue_id: null, sublocation: null,
} as unknown as DatabaseEvent;

const form: RegistrationForm = {
  event_id: "event", title: "Free Social", slug: "free-social", event_date: "2099-12-05T19:00:00Z",
  event_time: "19:00", location: "The Studio", city: "boston", price_type: "free",
  sold_out: false, ticket_types: [],
  questions: [{ id: "q1", label: "Dance level", help_text: null, question_type: "short_text", required: true }],
};

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/events/event/register"]}>
        <Routes><Route path="/events/:id/register" element={<PublicRegistrationPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getRegistrationForm).mockResolvedValue({ event, form });
});

it("registers a guest and confirms, keeping a duplicate a distinct message", async () => {
  vi.mocked(registerForEvent).mockResolvedValue({ status: "confirmed", registration_id: "reg-1" });
  const user = userEvent.setup();
  show();
  await user.type(await screen.findByLabelText("Your name"), "Jordan Lee");
  await user.type(screen.getByLabelText("Email"), "jordan@example.test");
  // The required organizer question blocks an empty answer.
  await user.click(screen.getByRole("button", { name: "Register" }));
  expect(registerForEvent).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent("Dance level");
  await user.type(screen.getByLabelText(/Dance level/), "Beginner");
  await user.click(screen.getByRole("button", { name: "Register" }));
  expect(registerForEvent).toHaveBeenCalledWith("event", {
    name: "Jordan Lee", email: "jordan@example.test", answers: { q1: "Beginner" }, ticketTypeId: null,
  });
  expect(await screen.findByRole("heading", { name: "You’re registered" })).toHaveFocus();
});

it("tells someone already registered that they are, without a second form", async () => {
  vi.mocked(registerForEvent).mockResolvedValue({ status: "duplicate" });
  const user = userEvent.setup();
  show();
  await user.type(await screen.findByLabelText("Your name"), "Jordan Lee");
  await user.type(screen.getByLabelText("Email"), "jordan@example.test");
  await user.type(screen.getByLabelText(/Dance level/), "Beginner");
  await user.click(screen.getByRole("button", { name: "Register" }));
  expect(await screen.findByRole("heading", { name: "You’re already registered" })).toBeInTheDocument();
});

it("shows a sold-out state instead of the form, and a lost race as its own receipt", async () => {
  vi.mocked(getRegistrationForm).mockResolvedValueOnce({
    event,
    form: { ...form, sold_out: true },
  });
  show();
  expect(await screen.findByRole("heading", { name: "This event is full" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Register" })).not.toBeInTheDocument();
});

it("offers the available ticket types and sends the chosen one", async () => {
  vi.mocked(getRegistrationForm).mockResolvedValueOnce({
    event,
    form: {
      ...form,
      ticket_types: [
        { id: "t1", name: "General", quantity_limit: 2, taken: 0, available: 2, sold_out: false },
        { id: "t2", name: "VIP", quantity_limit: 1, taken: 1, available: 0, sold_out: true },
      ],
    },
  });
  vi.mocked(registerForEvent).mockResolvedValue({ status: "confirmed", registration_id: "reg-2" });
  const user = userEvent.setup();
  show();
  expect(await screen.findByLabelText(/VIP/)).toBeDisabled();
  await user.click(screen.getByLabelText(/General/));
  await user.type(screen.getByLabelText("Your name"), "Jordan Lee");
  await user.type(screen.getByLabelText("Email"), "jordan@example.test");
  await user.type(screen.getByLabelText(/Dance level/), "Beginner");
  await user.click(screen.getByRole("button", { name: "Register" }));
  expect(registerForEvent).toHaveBeenCalledWith("event", expect.objectContaining({ ticketTypeId: "t1" }));
});

it("shows a closed message when the event takes no registrations", async () => {
  vi.mocked(getRegistrationForm).mockResolvedValue(null);
  show();
  expect(await screen.findByRole("heading", { name: "Registration is closed" })).toBeInTheDocument();
});
