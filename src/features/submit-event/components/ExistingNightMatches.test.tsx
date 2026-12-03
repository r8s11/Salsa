import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DatabaseEvent } from "../../events/model/types";
import ExistingNightMatches from "./ExistingNightMatches";

const fetchApprovedEventsBetween = vi.fn();
vi.mock("../../events/api/eventsRepo", () => ({
  fetchApprovedEventsBetween: (...args: unknown[]) => fetchApprovedEventsBetween(...args),
}));

const draft = {
  title: "Noche Caliente",
  city: "new-york-city",
  event_date: "2026-07-18",
  location: "",
  venue_id: "",
};

const night = {
  id: "11111111-1111-4111-8111-111111111111",
  slug: "noche-caliente",
  title: "Noche Caliente",
  event_date: "2026-07-19T00:00:00Z",
  location: "Copacabana",
  venue_id: null,
  status: "approved",
  city: "new-york-city",
} as DatabaseEvent;

function renderMatches(props: Partial<Parameters<typeof ExistingNightMatches>[0]> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ExistingNightMatches draft={draft} signedIn {...props} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("ExistingNightMatches", () => {
  beforeEach(() => fetchApprovedEventsBetween.mockReset());

  it("offers the existing night with its time and venue, then lets the poster continue", async () => {
    fetchApprovedEventsBetween.mockResolvedValue([night]);
    renderMatches({ requestHref: (event) => `/host/djs/d1/requests?event=${event.id}` });

    expect(await screen.findByText("Noche Caliente")).toBeInTheDocument();
    expect(screen.getByText("8:00 PM · Copacabana")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open and request a role" })).toHaveAttribute(
      "href",
      `/host/djs/d1/requests?event=${night.id}`
    );

    await userEvent.click(screen.getByRole("button", { name: "This is a different event" }));
    expect(screen.getByRole("status")).toHaveTextContent("Posting as a separate event.");
  });

  it("lists only likely lookalikes on a busy day and still lets the poster continue", async () => {
    const rooms = Array.from({ length: 8 }, (_, i) => ({
      ...night,
      id: `22222222-2222-4222-8222-22222222222${i}`,
      slug: `noche-room-${i}`,
      title: `Noche Caliente Room ${i}`,
      location: `Room ${i}`,
      event_date: `2026-07-19T00:${String(i * 5).padStart(2, "0")}:00Z`,
    })) as DatabaseEvent[];
    const unrelated = { ...night, id: "33333333-3333-4333-8333-333333333333", title: "Bachata Social Night", location: "Elsewhere" } as DatabaseEvent;
    const pending = { ...night, id: "44444444-4444-4444-8444-444444444444", status: "pending" } as DatabaseEvent;
    fetchApprovedEventsBetween.mockResolvedValue([unrelated, pending, ...rooms]);
    renderMatches();

    expect(await screen.findAllByRole("link", { name: "Open and request a role" })).toHaveLength(5);
    expect(screen.queryByText("Bachata Social Night")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "This is a different event" }));
    expect(screen.getByRole("status")).toHaveTextContent("Posting as a separate event.");
    expect(screen.queryAllByRole("link", { name: "Open and request a role" })).toHaveLength(0);
  });

  it("reports a failed lookup instead of an empty result", async () => {
    fetchApprovedEventsBetween.mockRejectedValueOnce(new Error("network"));
    renderMatches();

    expect(await screen.findByRole("alert")).toHaveTextContent("couldn't check the calendar");
    expect(screen.queryByText(/No public night/)).not.toBeInTheDocument();

    fetchApprovedEventsBetween.mockResolvedValueOnce([]);
    await userEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(await screen.findByText(/No public night on this date matches/)).toBeInTheDocument();
  });

  it("does not look anything up before a date and title or venue exist", () => {
    renderMatches({ draft: { ...draft, title: "", event_date: "" } });
    expect(fetchApprovedEventsBetween).not.toHaveBeenCalled();
  });
});
