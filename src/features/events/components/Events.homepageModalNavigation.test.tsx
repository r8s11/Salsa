import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { ScheduleXEvent } from "../../../types/events";
import Events from "./Events";
import { CityProvider } from "../../../contexts/CityContext";

// Deliberately does NOT mock EventModal — this test exercises the real
// component to prove the homepage → EventModal → "Full details" → event
// detail route contract holds end to end (P2 Phase 2: EventModal must never
// special-case its origin; the homepage is not allowed a different Full
// Details behavior than any other caller).
vi.mock("../hooks/useEvent", () => ({
  useEvents: () => ({ events, loading: false, error: null }),
}));
vi.mock("../../../contexts/useAuth", () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock("../../account/hooks/useOwnProfile", () => ({
  useOwnProfile: () => ({ profile: null, isLoading: false, error: null }),
}));
vi.mock("../hooks/useEventLineup", () => ({ useEventLineup: () => ({ data: [] }) }));
vi.mock("../../metros/hooks/useMetros", () => import("../../../test/mockMetros"));
// The real EventModal records view/rsvp_click demand touches; keep them out
// of the live Supabase while this test exercises navigation only.
vi.mock("../api/eventsRepo", () => ({
  recordEventTouch: vi.fn(),
}));

const events: ScheduleXEvent[] = [
  {
    id: "homepage-event",
    title: "Homepage Social",
    start: "2099-01-02 20:00",
    end: "2099-01-02 23:00",
    calendarId: "social",
  },
];

function LocationProbe() {
  return <output data-testid="location">{useLocation().pathname}</output>;
}

describe("Events homepage → EventModal Full Details navigation", () => {
  it("renders Full details as a real link to /events/:id and navigates there on click", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/"]}>
        <CityProvider>
          <LocationProbe />
          <Routes>
            <Route path="/" element={<Events />} />
            <Route path="/events/:id" element={<p>Event detail page</p>} />
          </Routes>
        </CityProvider>
      </MemoryRouter>
    );

    await user.click(screen.getByRole("button", { name: /Homepage Social/i }));

    const detailsLink = screen.getByRole("link", { name: "View full details" });
    expect(detailsLink).toHaveAttribute("href", "/events/homepage-event");

    await user.click(detailsLink);

    expect(screen.getByTestId("location")).toHaveTextContent("/events/homepage-event");
    expect(screen.getByText("Event detail page")).toBeInTheDocument();
    // The modal itself is gone — navigation, not a same-page close.
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
