import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import EventLineup from "./EventLineup";

const { mockLineup } = vi.hoisted(() => ({ mockLineup: vi.fn() }));
vi.mock("../hooks/useEventLineup", () => ({ useEventLineup: mockLineup }));

describe("EventLineup", () => {
  it("shows each credit by role, links claimed listings and leaves names plain, never claiming acceptance", () => {
    mockLineup.mockReturnValue({
      data: [
        { role: "dj", name: "DJ Consent", kind: "dj", slug: "dj-consent", accepted: false },
        { role: "musician", name: "Maria Live", kind: null, slug: null, accepted: false },
      ],
    });
    render(<EventLineup eventId="event-1" />, { wrapper: MemoryRouter });

    expect(screen.getByRole("heading", { name: "Lineup" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "DJ DJ Consent" })).toHaveAttribute(
      "href",
      "/dj/dj-consent"
    );
    expect(screen.getByText("Maria Live").closest("a")).toBeNull();
    expect(screen.getByText("Musician")).toBeInTheDocument();
    expect(screen.queryByText(/accepted|confirmed/i)).not.toBeInTheDocument();
  });

  it("renders nothing when the event has no credits", () => {
    mockLineup.mockReturnValue({ data: [] });
    const { container } = render(<EventLineup eventId="event-1" />, { wrapper: MemoryRouter });
    expect(container).toBeEmptyDOMElement();
  });
});
