import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { InstructorSchoolOffers } from "./InstructorSchoolOffers";
import type { InstructorSchoolOffer } from "../../../model/schoolOffers";

const offers: InstructorSchoolOffer[] = [
  {
    id: "class-1",
    kind: "class",
    title: "Salsa On2",
    school: { name: "Ritmo Academy", slug: "ritmo-academy" },
    weekday: 2,
    start_time: "18:30",
    duration_minutes: 60,
    price_cents: 2500,
  },
  {
    id: "private-1",
    kind: "private",
    title: "Private lesson",
    school: { name: "Ritmo Academy", slug: "ritmo-academy" },
    duration_minutes: 45,
    price_cents: null,
  },
];

const show = (items: InstructorSchoolOffer[] | null) => render(
  <MemoryRouter><InstructorSchoolOffers offers={items} /></MemoryRouter>,
);

it("attributes each offer to the school that owns it, with a link", () => {
  show(offers);
  expect(screen.getByRole("heading", { name: "Classes at partner schools" })).toBeInTheDocument();
  expect(screen.getByText("Salsa On2")).toBeInTheDocument();
  expect(screen.getByText("Private lesson")).toBeInTheDocument();
  expect(screen.getAllByText(/Offered by/)).toHaveLength(2);
  expect(screen.getAllByRole("link", { name: "Ritmo Academy" })[0]).toHaveAttribute("href", "/s/ritmo-academy");
  expect(screen.getByText(/Tuesday 6:30 PM · 60 min/)).toBeInTheDocument();
  // A school that publishes no price is not shown as free.
  expect(screen.getByText(/Price at the school/)).toBeInTheDocument();
  expect(screen.getByText(/The school runs these classes and sets their prices/)).toBeInTheDocument();
});

it("renders nothing when the school lists no offer", () => {
  const { container } = show([]);
  expect(container).toBeEmptyDOMElement();
  expect(show(null).container).toBeEmptyDOMElement();
});
