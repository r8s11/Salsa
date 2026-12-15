import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { TicketCard } from "./TicketCard";

const BASE = { eventTitle: "Salsa Night", date: "Fri, Dec 20 · 9 PM", venue: "The Hall", status: "confirmed", qrValue: "opaque-1", ticketReference: "T-9" };

describe("TicketCard", () => {
  it("shows details, status, QR and delivery together", () => {
    render(<TicketCard {...BASE} delivery="sent" deliveryDestination="ana@example.com" onDownload={vi.fn()} />);
    expect(screen.getByRole("article", { name: "Ticket for Salsa Night" })).toBeInTheDocument();
    expect(screen.getByText("Confirmed")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Ticket QR code" })).toBeInTheDocument();
    expect(screen.getByText("Email sent")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download ticket" })).toBeInTheDocument();
  });

  it("keeps status, QR and delivery as distinct statements", () => {
    render(<TicketCard {...BASE} status="cancelled" delivery="failed" />);
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(screen.getByText("Email could not be sent yet")).toBeInTheDocument();
    expect(screen.getAllByRole("status").length).toBeGreaterThanOrEqual(2);
  });

  it("hides the QR when the ticket is not usable", () => {
    render(<TicketCard {...BASE} status="cancelled" />);
    expect(screen.queryByRole("img", { name: "Ticket QR code" })).not.toBeInTheDocument();
  });

  it("omits delivery and download when the parent supplies none", () => {
    render(<TicketCard {...BASE} />);
    expect(screen.queryByText(/Email/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("supports a compact layout", () => {
    render(<TicketCard {...BASE} layout="compact" attendeeName="Ana" />);
    expect(screen.getByRole("article")).toHaveAttribute("data-layout", "compact");
    expect(screen.queryByText("Ana")).not.toBeInTheDocument();
  });

  it("passes a download state through", () => {
    render(<TicketCard {...BASE} onDownload={vi.fn()} downloadState="loading" />);
    expect(screen.getByRole("button", { name: "Preparing your ticket…" })).toBeDisabled();
  });
});
