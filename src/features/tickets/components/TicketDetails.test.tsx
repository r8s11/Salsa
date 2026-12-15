import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { TicketDetails } from "./TicketDetails";

const BASE = { eventTitle: "Salsa Night", date: "Fri, Dec 20 · 9 PM", venue: "The Hall" };

describe("TicketDetails", () => {
  it("shows the supplied event and ticket information", () => {
    render(<TicketDetails {...BASE} timeZone="America/New_York" attendeeName="Ana" ticketType="VIP" ticketReference="T-123" entryInstructions="Doors at 8" />);
    expect(screen.getByRole("heading", { name: "Salsa Night" })).toBeInTheDocument();
    expect(screen.getByText("Fri, Dec 20 · 9 PM (America/New_York)")).toBeInTheDocument();
    expect(screen.getByText("The Hall")).toBeInTheDocument();
    expect(screen.getByText("Ana")).toBeInTheDocument();
    expect(screen.getByText("VIP")).toBeInTheDocument();
    expect(screen.getByText("T-123")).toBeInTheDocument();
    expect(screen.getByText("Doors at 8")).toBeInTheDocument();
  });

  it("renders nothing beyond the permitted contract", () => {
    render(<TicketDetails {...BASE} />);
    expect(screen.queryByText("Attendee")).not.toBeInTheDocument();
    expect(screen.queryByText("Reference")).not.toBeInTheDocument();
    expect(screen.queryByText("Email")).not.toBeInTheDocument();
  });

  it("keeps optional data out of the compact layout", () => {
    render(<TicketDetails {...BASE} layout="compact" attendeeName="Ana" ticketReference="T-1" />);
    expect(screen.getByRole("region", { name: "Ticket details" })).toHaveAttribute("data-layout", "compact");
    expect(screen.queryByText("Ana")).not.toBeInTheDocument();
  });

  it("handles long names without losing them", () => {
    const long = "An Extremely Long Event Name That Keeps Going and Going for the Holiday Marathon Edition";
    render(<TicketDetails {...BASE} eventTitle={long} />);
    expect(screen.getByRole("heading", { name: long })).toHaveAttribute("title", long);
  });

  it("shows artwork only when supplied, with its alt", () => {
    const { rerender } = render(<TicketDetails {...BASE} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    rerender(<TicketDetails {...BASE} artworkUrl="/flyer.png" artworkAlt="Event flyer" />);
    expect(screen.getByRole("img", { name: "Event flyer" })).toHaveAttribute("src", "/flyer.png");
  });
});
