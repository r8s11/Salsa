import type { ReactNode } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ArtistEventEditorPage from "./ArtistEventEditorPage";
import * as api from "../api";
vi.mock("../../../contexts/useAuth", () => ({ useAuth: () => ({ user: { id: "owner" } }) }));
vi.mock("../../../contexts/useCity", () => ({ useCity: () => ({ city: "boston" }) }));
vi.mock("../../metros/hooks/useMetros", () => import("../../../test/mockMetros"));
vi.mock("../../workspaces/components/WorkspaceFrame", () => ({ default: ({ children }: { children: () => ReactNode }) => children() }));
vi.mock("../api", async (original) => ({ ...await original<typeof api>(), listArtistEvents: vi.fn(), getArtistEvent: vi.fn(), createArtistEvent: vi.fn(), updateArtistEvent: vi.fn(), publishArtistEvent: vi.fn() }));
const saved: apiArtistEvent = { id: "event", artist_id: "artist", title: "Category workshop", event_type: "social", event_types: ["social", "workshop"], event_date: "2099-12-05T19:00:00Z", city: "boston", price_type: "free", rsvp_enabled: true, rsvp_closed: false, rsvp_limit: 12, status: "draft", location: "Preserved hall", taxonomy_terms: [], taxonomy_term_ids: [], dance_styles: ["salsa"], description: null, event_time: null, address: null, price_amount: null, rsvp_link: null, image_url: null, source_type: "artist", updated_at: "2099-01-01", created_at: "2099-01-01", host: null, recurrence: null, gallery: null, venue_id: null, sublocation: null };
beforeEach(() => { vi.clearAllMocks(); vi.mocked(api.listArtistEvents).mockResolvedValue([]); vi.mocked(api.getArtistEvent).mockResolvedValue(saved); vi.mocked(api.createArtistEvent).mockResolvedValue("event"); vi.mocked(api.updateArtistEvent).mockResolvedValue(); });
import type { ArtistEvent as apiArtistEvent } from "../model";
it("U2 category collection includes secondary Workshop and reloads saved settings", async () => {
  const user = userEvent.setup();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/host/instructors/artist/events/new"]}><Routes><Route path="/host/instructors/:id/events/new" element={<ArtistEventEditorPage />} /><Route path="/host/instructors/:id/events/:eventId" element={<ArtistEventEditorPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  const collection = await screen.findByLabelText("Collect RSVPs on Salsa Segura");
  expect(collection).not.toBeChecked();
  expect(screen.queryByLabelText("Repeats weekly")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Social" }));
  await user.click(collection); expect(collection).toBeChecked();
  await user.click(collection); expect(collection).not.toBeChecked();
  await user.click(screen.getByRole("button", { name: "Workshop" }));
  expect(collection).toBeChecked(); expect(collection).toBeDisabled();
  await user.type(screen.getByLabelText("Event Title *"), "Category workshop");
  await user.type(screen.getByLabelText("Date *"), "2099-12-05");
  await user.click(screen.getByRole("button", { name: "Free" }));
  await user.type(screen.getByLabelText("Main-list signup limit (optional)"), "12");
  await user.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() => expect(api.createArtistEvent).toHaveBeenCalledWith("artist", expect.objectContaining({ rsvp_enabled: true, rsvp_limit: 12, event_types: ["social", "workshop"] }), false));
  expect(vi.mocked(api.createArtistEvent).mock.calls[0][1]).not.toHaveProperty("recurrence");
  await screen.findByRole("heading", { name: "Edit artist event" });
  expect(screen.getByLabelText("Main-list signup limit (optional)")).toHaveValue(12);
  expect(screen.getByLabelText("Collect RSVPs on Salsa Segura")).toBeChecked();
  await user.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() => expect(api.updateArtistEvent).toHaveBeenCalledWith("event", expect.objectContaining({ location: "Preserved hall", dance_styles: ["salsa"], rsvp_limit: 12 })));
});
it("names the first unmet publish requirement, keeps the draft, then publishes", async () => {
  const user = userEvent.setup();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/host/instructors/artist/events/new"]}><Routes><Route path="/host/instructors/:id/events/new" element={<ArtistEventEditorPage />} /><Route path="/host/instructors/:id/events/:eventId" element={<ArtistEventEditorPage />} /></Routes></MemoryRouter></QueryClientProvider>);
  await user.click(await screen.findByRole("button", { name: "Workshop" }));
  await user.type(screen.getByLabelText("Event Title *"), "Partnerworkshop");
  await user.type(screen.getByLabelText("Date *"), "2099-12-05");
  expect(screen.getByText("Publish requirements")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Publish event" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Choose Free or Paid for website-managed RSVPs.");
  expect(api.createArtistEvent).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Event Title *")).toHaveValue("Partnerworkshop");
  await user.click(screen.getByRole("button", { name: "Free" }));
  for (const key of ["admission_payments", "signup_counts", "guest_notices"]) {
    await user.click(document.getElementById(`event-responsibility-${key}`) as HTMLInputElement);
  }
  await user.click(screen.getByRole("button", { name: "Publish event" }));
  await waitFor(() => expect(api.createArtistEvent).toHaveBeenCalledWith("artist", expect.objectContaining({ rsvp_enabled: true, price_type: "free" }), true));
});
function renderSaved() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/host/instructors/artist/events/event"]}><Routes><Route path="/host/instructors/:id/events/:eventId" element={<ArtistEventEditorPage />} /></Routes></MemoryRouter></QueryClientProvider>);
}
async function publishSaved(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole("heading", { name: "Edit artist event" });
  for (const key of ["admission_payments", "signup_counts", "guest_notices"]) {
    await user.click(document.getElementById(`event-responsibility-${key}`) as HTMLInputElement);
  }
  await user.click(screen.getByRole("button", { name: "Publish event" }));
}
it("says a saved draft stays private and offers no public link", async () => {
  const user = userEvent.setup();
  renderSaved();
  await user.click(await screen.findByRole("button", { name: "Save draft" }));
  expect(await screen.findByText("Draft saved. It stays private until you publish.")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "View public event" })).not.toBeInTheDocument();
});
it("calls the event published only once the server returns it as public", async () => {
  const user = userEvent.setup();
  vi.mocked(api.getArtistEvent).mockResolvedValueOnce(saved).mockResolvedValue({ ...saved, status: "approved" });
  vi.mocked(api.publishArtistEvent).mockResolvedValue();
  renderSaved();
  await publishSaved(user);
  expect(await screen.findByText("Event published. It is live on SalsaSegura.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "View public event" })).toHaveAttribute("href", "/events/event");
});
it("keeps the public link back when publishing is not confirmed", async () => {
  const user = userEvent.setup();
  vi.mocked(api.publishArtistEvent).mockResolvedValue();
  renderSaved();
  await publishSaved(user);
  expect(await screen.findByText(/couldn’t confirm the event is public yet/)).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "View public event" })).not.toBeInTheDocument();
});
it("keeps the saved draft when publishing fails after the save", async () => {
  const user = userEvent.setup();
  vi.mocked(api.publishArtistEvent).mockRejectedValue(new Error("Publishing is paused."));
  renderSaved();
  await publishSaved(user);
  expect(await screen.findByRole("alert")).toHaveTextContent("Your changes are saved and the event is still a private draft. Publishing failed: Publishing is paused.");
  expect(screen.getByText("Draft saved. It stays private until you publish.")).toBeInTheDocument();
  expect(api.updateArtistEvent).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("link", { name: "View public event" })).not.toBeInTheDocument();
});
