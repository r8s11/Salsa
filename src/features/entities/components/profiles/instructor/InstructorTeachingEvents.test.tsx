import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { InstructorTeachingEvents } from "./InstructorTeachingEvents";
import type { EducationalEvent } from "../../../model/educational";

function event(overrides: Partial<EducationalEvent> = {}): EducationalEvent {
  return {
    id: "e1",
    title: "On2 fundamentals",
    slug: "on2-fundamentals",
    event_date: "2099-03-06T23:30:00+00:00",
    time_zone: "America/New_York",
    educational_format: "recurring_class",
    recurrence: "weekly",
    recurrence_end_date: null,
    status: "approved",
    cancelled: false,
    price_state: "unknown",
    price_amount: null,
    currency: "USD",
    school: { id: "s1", name: "Bahia Studio", slug: "bahia-studio" },
    venue: null,
    credits: [],
    occurrences: [
      { date: "2099-03-06", cancelled: false },
      { date: "2099-03-13", cancelled: false },
      { date: "2099-03-20", cancelled: false },
    ],
    ...overrides,
  };
}

function show(events: EducationalEvent[] | null) {
  return render(
    <MemoryRouter>
      <InstructorTeachingEvents events={events} />
    </MemoryRouter>
  );
}

describe("InstructorTeachingEvents", () => {
  it("lists a weekly class once with its next dates, not one row per clone", () => {
    show([event()]);
    const upcoming = screen.getByRole("heading", { name: "Upcoming classes & workshops" }).closest("section")!;
    expect(upcoming.querySelectorAll("li")).toHaveLength(1);
    expect(upcoming).toHaveTextContent("Mar 6, Mar 13, Mar 20");
    expect(upcoming).toHaveTextContent("Recurring class");
  });

  it("never lists a cancelled date as upcoming and marks it as cancelled", () => {
    show([
      event({
        occurrences: [
          { date: "2099-03-06", cancelled: false },
          { date: "2099-03-13", cancelled: true },
        ],
      }),
    ]);
    const upcoming = screen.getByRole("heading", { name: "Upcoming classes & workshops" }).closest("section")!;
    expect(upcoming).not.toHaveTextContent("Mar 13");
    const past = screen.getByRole("heading", { name: "Past teaching" }).closest("section")!;
    expect(past).toHaveTextContent("Cancelled");
    expect(past).toHaveTextContent("Mar 13");
  });

  it("renders no upcoming heading when every future date was cancelled", () => {
    show([event({ occurrences: [{ date: "2099-03-13", cancelled: true }] })]);
    expect(screen.queryByRole("heading", { name: "Upcoming classes & workshops" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Past teaching" })).toBeInTheDocument();
  });

  it("says Price not listed rather than Free when the price is unknown", () => {
    show([event()]);
    expect(screen.getByText(/Price not listed/)).toBeInTheDocument();
    expect(screen.queryByText(/Free/)).not.toBeInTheDocument();
  });

  it("names the host as a host, not an affiliation, and shows the amount when set", () => {
    show([event({ price_state: "amount", price_amount: 25 })]);
    expect(screen.getByText(/Hosted by Bahia Studio/)).toBeInTheDocument();
    expect(screen.getByText(/\$25/)).toBeInTheDocument();
  });

  it("keeps an unclassified event without inventing a format", () => {
    show([event({ educational_format: null, price_state: "free" })]);
    expect(screen.getByText("On2 fundamentals")).toBeInTheDocument();
    expect(screen.queryByText(/Recurring class|Workshop/)).not.toBeInTheDocument();
    expect(screen.getByText(/Free/)).toBeInTheDocument();
  });

  it("renders no heading for an empty list, and drops the section when a credit is withdrawn", () => {
    const first = show([event()]);
    expect(screen.getByRole("heading", { name: "Upcoming classes & workshops" })).toBeInTheDocument();
    first.rerender(
      <MemoryRouter>
        <InstructorTeachingEvents events={[]} />
      </MemoryRouter>
    );
    expect(screen.queryByRole("heading", { name: "Upcoming classes & workshops" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Past teaching" })).not.toBeInTheDocument();
  });
});
