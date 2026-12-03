import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { DeskColumn } from "./Desk";

it("uses the platform zone for an unzoned midnight and preserves a date-only listing", () => {
  render(<DeskColumn now={new Date("2026-12-04T05:00:00Z")} listings={[
    { id: "midnight", title: "Midnight social", date: "2026-12-04T05:00:00Z", state: "set", venue: null },
    { id: "date", title: "Date only", date: "2026-12-04", state: "set", venue: null },
  ]} />);
  const midnight = screen.getByText("Midnight social");
  expect(midnight.closest(".desk__division")).toHaveTextContent(/Tonight\s*Dec 3/);
  expect(midnight.closest("li")).toHaveTextContent(/12:00\sAM/);
  const date = screen.getByText("Date only");
  expect(date.closest(".desk__division")).toHaveTextContent("Dec 4");
  expect(date.closest("li")).toHaveTextContent("Time not set");
});
